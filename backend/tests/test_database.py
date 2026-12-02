"""Automated database, Alembic migration, and history API tests against isolated PostgreSQL."""

import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import uuid

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from app.core.config import EXPECTED_THRESHOLD, Settings
from app.db.models import PredictionRecord
from app.main import create_app


BACKEND_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BACKEND_DIR / "models"
SHAP_DIR = BACKEND_DIR / "artifacts" / "shap"

LOW_RISK_BORROWER = {
    "credit_usage": 0.12,
    "age": 48,
    "late_30_59_count": 0,
    "debt_burden": 0.22,
    "monthly_income": 6500.0,
    "active_credit_accounts": 7,
    "late_90_plus_count": 0,
    "property_loans": 1,
    "late_60_89_count": 0,
    "dependents": 1,
}

HIGH_RISK_BORROWER = {
    "credit_usage": 1.35,
    "age": 29,
    "late_30_59_count": 3,
    "debt_burden": 2.40,
    "monthly_income": 2100.0,
    "active_credit_accounts": 4,
    "late_90_plus_count": 2,
    "property_loans": 0,
    "late_60_89_count": 1,
    "dependents": 2,
}


def _find_pg_binary(name: str) -> str:
    on_path = shutil.which(name)
    if on_path:
        return on_path
    mac_pg18 = Path("/Library/PostgreSQL/18/bin") / name
    if mac_pg18.is_file():
        return str(mac_pg18)
    raise RuntimeError(f"PostgreSQL binary '{name}' not found on PATH or /Library/PostgreSQL/18/bin.")


def _reserve_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def _make_alembic_config(database_url: str) -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    cfg.set_main_option("sqlalchemy.url", database_url)
    return cfg


@pytest.fixture(scope="module")
def isolated_postgres_url(tmp_path_factory: pytest.TempPathFactory):
    """Provide an isolated PostgreSQL database URL with migrations applied."""
    env_test_url = os.getenv("TEST_DATABASE_URL")
    if env_test_url:
        alembic_cfg = _make_alembic_config(env_test_url)
        command.upgrade(alembic_cfg, "head")
        yield env_test_url
        return

    initdb_bin = _find_pg_binary("initdb")
    pg_ctl_bin = _find_pg_binary("pg_ctl")
    createdb_bin = _find_pg_binary("createdb")

    pg_dir = tmp_path_factory.mktemp("crediscope_pg_cluster")
    data_dir = pg_dir / "data"
    # macOS limits Unix domain socket paths (sun_path) to 104 bytes; keep socket_dir short.
    socket_dir = Path(tempfile.mkdtemp(dir="/tmp", prefix="cspg_"))
    log_file = pg_dir / "postgres.log"
    port = _reserve_free_port()
    user = "crediscope_test"
    db_name = "crediscope_test"

    subprocess.run(
        [initdb_bin, "-D", str(data_dir), "-U", user, "--auth=trust", "--encoding=UTF8"],
        check=True,
        capture_output=True,
        text=True,
    )
    subprocess.run(
        [
            pg_ctl_bin,
            "-D",
            str(data_dir),
            "-l",
            str(log_file),
            "-o",
            f"-p {port} -k {socket_dir} -h 127.0.0.1",
            "start",
        ],
        check=True,
        capture_output=True,
        text=True,
    )

    try:
        subprocess.run(
            [createdb_bin, "-h", "127.0.0.1", "-p", str(port), "-U", user, db_name],
            check=True,
            capture_output=True,
            text=True,
        )
        database_url = f"postgresql+psycopg://{user}@127.0.0.1:{port}/{db_name}"
        alembic_cfg = _make_alembic_config(database_url)
        command.upgrade(alembic_cfg, "head")
        yield database_url
    finally:
        subprocess.run(
            [pg_ctl_bin, "-D", str(data_dir), "stop", "-m", "immediate"],
            check=False,
            capture_output=True,
            text=True,
        )
        shutil.rmtree(socket_dir, ignore_errors=True)


@pytest.fixture()
def db_app(isolated_postgres_url: str):
    app_settings = Settings(
        model_dir=MODEL_DIR,
        shap_dir=SHAP_DIR,
        database_url=isolated_postgres_url,
    )
    test_app = create_app(app_settings)
    with test_app.state.db_manager.session() as session:
        session.execute(text("TRUNCATE TABLE prediction_records"))
    yield test_app
    test_app.state.db_manager.dispose()


@pytest.fixture()
def db_client(db_app):
    with TestClient(db_app) as client:
        yield client


def test_migrations_upgrade_downgrade_and_empty_initial_state(
    isolated_postgres_url: str,
    db_app,
    db_client: TestClient,
):
    alembic_cfg = _make_alembic_config(isolated_postgres_url)
    command.downgrade(alembic_cfg, "base")
    command.upgrade(alembic_cfg, "head")

    inspector = inspect(db_app.state.db_manager.engine)
    assert "prediction_records" in inspector.get_table_names()

    index_names = {idx["name"] for idx in inspector.get_indexes("prediction_records")}
    assert "ix_prediction_records_created_at" in index_names
    assert "ix_prediction_records_predicted_class_created_at" in index_names
    assert "ix_prediction_records_source_created_at" in index_names

    health = db_client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"
    assert health.json()["database_configured"] is True
    assert health.json()["database_connected"] is True
    assert health.json()["database_status"] == "connected"

    history = db_client.get("/predictions")
    assert history.status_code == 200
    body = history.json()
    assert body["items"] == []
    assert body["total"] == 0
    assert body["total_pages"] == 0
    assert "explicit opt-in" in body["privacy_notice"].lower()


def test_create_prediction_defaults_to_opt_out(db_client: TestClient):
    response = db_client.post(
        "/predictions",
        json={"borrower": LOW_RISK_BORROWER},
    )
    assert response.status_code == 201
    record = response.json()

    assert uuid.UUID(record["id"])
    assert record["created_at"]
    assert record["predicted_class"] in (0, 1)
    assert 0.0 <= record["estimated_probability"] <= 1.0
    assert record["decision_threshold"] == pytest.approx(EXPECTED_THRESHOLD, abs=1e-12)
    assert record["model_name"] == "XGBoost"
    assert record["model_version"] == "1.0.0"
    assert record["source"] == "single"
    assert record["save_input_snapshot"] is False
    assert record["input_snapshot"] is None


def test_create_prediction_with_explicit_opt_in_stores_sanitized_snapshot(
    db_client: TestClient,
):
    nullable_borrower = {
        "credit_usage": 0.45,
        "age": None,
        "late_30_59_count": None,
        "debt_burden": 0.35,
        "monthly_income": None,
        "active_credit_accounts": 5,
        "late_90_plus_count": None,
        "property_loans": 1,
        "late_60_89_count": None,
        "dependents": None,
    }
    response = db_client.post(
        "/predictions",
        json={
            "borrower": nullable_borrower,
            "save_input_snapshot": True,
        },
    )
    assert response.status_code == 201
    record = response.json()

    assert record["save_input_snapshot"] is True
    assert record["input_snapshot"] == nullable_borrower

    fetched = db_client.get(f"/predictions/{record['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["input_snapshot"] == nullable_borrower


def test_db_check_constraint_enforces_opt_in_snapshot_invariant(db_app):
    invalid_record = PredictionRecord(
        predicted_class=0,
        prediction_label="Serious Delinquency Not Predicted",
        estimated_probability=0.05,
        decision_threshold=EXPECTED_THRESHOLD,
        model_name="XGBoost",
        model_version="1.0.0",
        calibration_status="Uncalibrated",
        prediction_period="Within 2 Years",
        source="single",
        save_input_snapshot=False,
        input_snapshot={"credit_usage": 0.2},
    )

    with pytest.raises(IntegrityError):
        with db_app.state.db_manager.session() as session:
            session.add(invalid_record)


def test_create_prediction_rejects_invalid_borrower_and_pii_fields(db_client: TestClient):
    invalid_code = dict(LOW_RISK_BORROWER)
    invalid_code["late_90_plus_count"] = 98
    assert db_client.post("/predictions", json={"borrower": invalid_code}).status_code == 422

    with_pii = dict(LOW_RISK_BORROWER)
    with_pii["email"] = "borrower@example.com"
    assert db_client.post("/predictions", json={"borrower": with_pii}).status_code == 422


def test_predict_optional_persistence_and_batch_save(db_client: TestClient):
    no_persist = db_client.post("/predict", json=LOW_RISK_BORROWER)
    assert no_persist.status_code == 200
    assert no_persist.json()["persisted"] is False
    assert no_persist.json()["prediction_id"] is None
    assert db_client.get("/predictions").json()["total"] == 0

    with_persist = db_client.post("/predict?persist=true", json=LOW_RISK_BORROWER)
    assert with_persist.status_code == 200
    body = with_persist.json()
    assert body["persisted"] is True
    assert body["input_snapshot_saved"] is False
    assert uuid.UUID(body["prediction_id"])

    with_opt_in = db_client.post(
        "/predict?persist=true&save_input_snapshot=true",
        json=HIGH_RISK_BORROWER,
    )
    assert with_opt_in.status_code == 200
    assert with_opt_in.json()["persisted"] is True
    assert with_opt_in.json()["input_snapshot_saved"] is True

    batch_save = db_client.post(
        "/predictions/batch",
        json={
            "customers": [LOW_RISK_BORROWER, HIGH_RISK_BORROWER],
            "save_input_snapshot": False,
        },
    )
    assert batch_save.status_code == 201
    batch_body = batch_save.json()
    assert batch_body["total_saved"] == 2
    assert all(item["source"] == "batch" for item in batch_body["items"])
    assert all(item["input_snapshot"] is None for item in batch_body["items"])

    assert db_client.get("/predictions").json()["total"] == 4


def test_paginated_listing_ordering_and_filtering(db_client: TestClient):
    created_ids = []
    for borrower, source in [
        (LOW_RISK_BORROWER, "single"),
        (HIGH_RISK_BORROWER, "single"),
        (LOW_RISK_BORROWER, "batch"),
        (HIGH_RISK_BORROWER, "batch"),
        (LOW_RISK_BORROWER, "single"),
    ]:
        resp = db_client.post(
            "/predictions",
            json={"borrower": borrower, "source": source},
        )
        assert resp.status_code == 201
        created_ids.append(resp.json()["id"])

    page1 = db_client.get("/predictions?page=1&page_size=2")
    assert page1.status_code == 200
    p1 = page1.json()
    assert p1["total"] == 5
    assert p1["total_pages"] == 3
    assert len(p1["items"]) == 2
    assert p1["items"][0]["id"] == created_ids[-1]
    assert p1["items"][1]["id"] == created_ids[-2]

    page3 = db_client.get("/predictions?page=3&page_size=2")
    assert page3.status_code == 200
    assert len(page3.json()["items"]) == 1
    assert page3.json()["items"][0]["id"] == created_ids[0]

    page4 = db_client.get("/predictions?page=4&page_size=2")
    assert page4.status_code == 200
    assert page4.json()["items"] == []
    assert page4.json()["total"] == 5

    only_batch = db_client.get("/predictions?source=batch")
    assert only_batch.status_code == 200
    assert only_batch.json()["total"] == 2
    assert all(item["source"] == "batch" for item in only_batch.json()["items"])

    only_high_risk = db_client.get("/predictions?predicted_class=1")
    assert only_high_risk.status_code == 200
    assert only_high_risk.json()["total"] == 2
    assert all(item["predicted_class"] == 1 for item in only_high_risk.json()["items"])


def test_get_and_delete_prediction_lifecycle_and_missing_records(db_client: TestClient):
    created = db_client.post("/predictions", json={"borrower": LOW_RISK_BORROWER})
    assert created.status_code == 201
    record_id = created.json()["id"]

    deleted = db_client.delete(f"/predictions/{record_id}")
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True, "id": record_id}

    assert db_client.get(f"/predictions/{record_id}").status_code == 404
    assert db_client.delete(f"/predictions/{record_id}").status_code == 404
    assert db_client.delete(f"/predictions/{uuid.uuid4()}").status_code == 404
    assert db_client.delete("/predictions/not-a-uuid").status_code == 422


def test_database_unavailable_fails_clearly_without_corrupting_predictions():
    closed_port = _reserve_free_port()
    unreachable_settings = Settings(
        model_dir=MODEL_DIR,
        shap_dir=SHAP_DIR,
        database_url=f"postgresql+psycopg://nobody@127.0.0.1:{closed_port}/missing_db",
    )
    app_unreachable = create_app(unreachable_settings)

    try:
        with TestClient(app_unreachable) as client:
            health = client.get("/health")
            assert health.status_code == 503
            assert health.json()["status"] == "degraded"
            assert health.json()["model_loaded"] is True
            assert health.json()["database_status"] == "unavailable"

            assert client.get("/predictions").status_code == 503
            assert (
                client.post("/predictions", json={"borrower": LOW_RISK_BORROWER}).status_code
                == 503
            )
            assert client.delete(f"/predictions/{uuid.uuid4()}").status_code == 503

            # Inference and SHAP must remain intact even when PostgreSQL is unreachable.
            pred = client.post("/predict?persist=true", json=LOW_RISK_BORROWER)
            assert pred.status_code == 200
            pred_body = pred.json()
            assert pred_body["persisted"] is False
            assert "Database unavailable" in pred_body["persistence_warning"]
            assert pred_body["prediction"] in (0, 1)

            explain = client.post("/explain", json=LOW_RISK_BORROWER)
            assert explain.status_code == 200
            assert len(explain.json()["top_factors"]) == 10
    finally:
        app_unreachable.state.db_manager.dispose()


def test_unconfigured_database_reports_503_on_history_and_keeps_predict_working():
    no_db_settings = Settings(
        model_dir=MODEL_DIR,
        shap_dir=SHAP_DIR,
        database_url=None,
    )
    app_no_db = create_app(no_db_settings)

    with TestClient(app_no_db) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "healthy"
        assert health.json()["database_status"] == "not_configured"

        assert client.get("/predictions").status_code == 503
        assert (
            client.post("/predictions", json={"borrower": LOW_RISK_BORROWER}).status_code
            == 503
        )
        assert client.post("/predict", json=LOW_RISK_BORROWER).status_code == 200
