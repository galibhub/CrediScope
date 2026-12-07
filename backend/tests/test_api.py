"""Comprehensive Phase 1 tests for CrediScope FastAPI backend."""

import json
import logging
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.core.config import DEFAULT_CORS_ORIGINS, EXPECTED_THRESHOLD, Settings, _parse_cors_origins
from app.main import app, create_app


BACKEND_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BACKEND_DIR / "models"
SHAP_DIR = BACKEND_DIR / "artifacts" / "shap"

SAMPLE_CUSTOMER = {
    "credit_usage": 0.15,
    "age": 45,
    "late_30_59_count": 0,
    "debt_burden": 0.30,
    "monthly_income": 5000.0,
    "active_credit_accounts": 8,
    "late_90_plus_count": 0,
    "property_loans": 1,
    "late_60_89_count": 0,
    "dependents": 1,
}

HIGH_RISK_CUSTOMER = {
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

ALL_OPTIONAL_NULL_CUSTOMER = {
    "credit_usage": 0.25,
    "age": None,
    "late_30_59_count": None,
    "debt_burden": 0.40,
    "monthly_income": None,
    "active_credit_accounts": 5,
    "late_90_plus_count": None,
    "property_loans": 1,
    "late_60_89_count": None,
    "dependents": None,
}

PARTIAL_LATE_CUSTOMER = {
    "credit_usage": 0.50,
    "age": 38,
    "late_30_59_count": 2,
    "debt_burden": 0.55,
    "monthly_income": 4200.0,
    "active_credit_accounts": 6,
    "late_90_plus_count": None,
    "property_loans": 1,
    "late_60_89_count": 0,
    "dependents": 0,
}


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def _build_expected_pipeline_df(records: list[dict], model_columns: list[str]) -> pd.DataFrame:
    rows = []
    for item in records:
        late_vals = [
            item.get("late_30_59_count"),
            item.get("late_60_89_count"),
            item.get("late_90_plus_count"),
        ]
        if all(v is not None for v in late_vals):
            total_late = sum(late_vals)
            any_late = int(any(v > 0 for v in late_vals))
        else:
            total_late = np.nan
            any_late = np.nan

        row = {k: (np.nan if v is None else v) for k, v in item.items()}
        row["total_late_count"] = total_late
        row["any_late_payment"] = any_late
        row["delay_code_96"] = 0
        row["delay_code_98"] = 0
        rows.append(row)
    return pd.DataFrame(rows, columns=model_columns)


def test_home_health_and_openapi(client: TestClient):
    home = client.get("/")
    assert home.status_code == 200
    assert home.json()["project"] == "CrediScope"
    assert home.json()["status"] == "running"

    health = client.get("/health")
    assert health.status_code == 503
    health_body = health.json()
    assert health_body["status"] == "degraded"
    assert health_body["model_loaded"] is True
    assert health_body["shap_loaded"] is True
    assert health_body["artifacts_verified"] is True
    assert health_body["mongodb_status"] == "not_configured"
    assert client.get("/health/live").json() == {"status": "alive"}
    assert client.get("/health/ready").status_code == 503

    docs = client.get("/docs")
    assert docs.status_code == 200

    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    for route in ["/", "/health", "/health/live", "/health/ready", "/model-info", "/predict", "/predict/batch", "/explain"]:
        assert route in paths


def test_model_info_preserves_immutable_contract(client: TestClient):
    response = client.get("/model-info")
    assert response.status_code == 200
    data = response.json()

    assert data["project"] == "CrediScope"
    assert data["model"] == "XGBoost"
    assert data["model_version"] == "1.0.0"
    assert data["target"] == "default_2_years"
    assert data["prediction_period"] == "Within 2 Years"
    assert data["calibration"] == "Uncalibrated"
    assert data["threshold"] == pytest.approx(EXPECTED_THRESHOLD, abs=1e-12)
    assert len(data["input_features"]) == 10
    assert len(data["model_columns"]) == 14
    assert data["confusion_matrix"] == {
        "tn": 19450,
        "fp": 1585,
        "fn": 636,
        "tp": 828,
    }
    assert data["test_metrics"]["PR-AUC (AP)"] == pytest.approx(0.3917615657295974, abs=1e-12)


@pytest.mark.parametrize(
    "payload",
    [
        SAMPLE_CUSTOMER,
        HIGH_RISK_CUSTOMER,
        ALL_OPTIONAL_NULL_CUSTOMER,
        PARTIAL_LATE_CUSTOMER,
        {
            "credit_usage": 4.25,  # Uncapped ratio > 1 allowed
            "debt_burden": 150.0,  # Uncapped debt ratio allowed
            "active_credit_accounts": 0,
            "property_loans": 0,
        },
    ],
)
def test_prediction_parity_with_saved_pipeline(client: TestClient, payload: dict):
    pipeline = joblib.load(MODEL_DIR / "cred_scope_pipeline.joblib")
    with (MODEL_DIR / "model_columns.json").open("r", encoding="utf-8") as handle:
        model_columns = json.load(handle)

    full_input = {
        "credit_usage": payload["credit_usage"],
        "age": payload.get("age"),
        "late_30_59_count": payload.get("late_30_59_count"),
        "debt_burden": payload["debt_burden"],
        "monthly_income": payload.get("monthly_income"),
        "active_credit_accounts": payload["active_credit_accounts"],
        "late_90_plus_count": payload.get("late_90_plus_count"),
        "property_loans": payload["property_loans"],
        "late_60_89_count": payload.get("late_60_89_count"),
        "dependents": payload.get("dependents"),
    }
    direct_df = _build_expected_pipeline_df([full_input], model_columns)
    expected_prob = float(pipeline.predict_proba(direct_df)[0, 1])
    expected_pred = int(expected_prob >= EXPECTED_THRESHOLD)

    response = client.post("/predict", json=payload)
    assert response.status_code == 200
    body = response.json()

    assert body["prediction"] == expected_pred
    assert body["estimated_probability"] == pytest.approx(expected_prob, abs=1e-7)
    assert body["decision_threshold"] == pytest.approx(EXPECTED_THRESHOLD, abs=1e-12)
    assert body["calibration_status"] == "Uncalibrated"
    assert body["prediction_period"] == "Within 2 Years"
    assert "Academic prediction only" in body["notice"]


@pytest.mark.parametrize(
    "field_name,code",
    [
        ("late_30_59_count", 96),
        ("late_30_59_count", 98),
        ("late_60_89_count", 96),
        ("late_60_89_count", 98),
        ("late_90_plus_count", 96),
        ("late_90_plus_count", 98),
    ],
)
def test_rejects_special_delay_codes_96_and_98(
    client: TestClient,
    field_name: str,
    code: int,
):
    payload = dict(SAMPLE_CUSTOMER)
    payload[field_name] = code

    response = client.post("/predict", json=payload)
    assert response.status_code == 422
    assert "96 and 98" in json.dumps(response.json())


@pytest.mark.parametrize(
    "mutator",
    [
        lambda d: d.update({"credit_usage": -0.01}),
        lambda d: d.update({"debt_burden": -1.0}),
        lambda d: d.update({"monthly_income": -100.0}),
        lambda d: d.update({"age": 17}),
        lambda d: d.update({"age": 121}),
        lambda d: d.update({"late_30_59_count": -1}),
        lambda d: d.update({"late_60_89_count": -1}),
        lambda d: d.update({"late_90_plus_count": -1}),
        lambda d: d.update({"active_credit_accounts": -1}),
        lambda d: d.update({"property_loans": -1}),
        lambda d: d.update({"dependents": -1}),
        lambda d: d.update({"delay_code_96": 0}),
        lambda d: d.update({"borrower_name": "Alice"}),
        lambda d: d.update({"age": True}),
        lambda d: d.update({"credit_usage": False}),
        lambda d: d.pop("credit_usage"),
        lambda d: d.pop("debt_burden"),
        lambda d: d.pop("active_credit_accounts"),
        lambda d: d.pop("property_loans"),
    ],
)
def test_input_validation_rejects_invalid_payloads(client: TestClient, mutator):
    payload = dict(SAMPLE_CUSTOMER)
    mutator(payload)

    response = client.post("/predict", json=payload)
    assert response.status_code == 422


def test_batch_prediction_and_parity(client: TestClient):
    batch = [
        SAMPLE_CUSTOMER,
        HIGH_RISK_CUSTOMER,
        ALL_OPTIONAL_NULL_CUSTOMER,
        PARTIAL_LATE_CUSTOMER,
    ]
    response = client.post("/predict/batch", json=batch)
    assert response.status_code == 200
    body = response.json()

    assert body["total_customers"] == len(batch)
    assert len(body["results"]) == len(batch)

    for item, batch_result in zip(batch, body["results"]):
        single_resp = client.post("/predict", json=item)
        assert single_resp.status_code == 200
        single_body = single_resp.json()
        assert batch_result["prediction"] == single_body["prediction"]
        assert batch_result["estimated_probability"] == pytest.approx(
            single_body["estimated_probability"],
            abs=1e-7,
        )


def test_batch_limits_and_row_validation(client: TestClient):
    empty_resp = client.post("/predict/batch", json=[])
    assert empty_resp.status_code == 422

    oversized_resp = client.post("/predict/batch", json=[SAMPLE_CUSTOMER] * 501)
    assert oversized_resp.status_code == 422

    bad_row = dict(SAMPLE_CUSTOMER)
    bad_row["late_60_89_count"] = 96
    bad_batch_resp = client.post("/predict/batch", json=[SAMPLE_CUSTOMER, bad_row])
    assert bad_batch_resp.status_code == 422


def test_shap_explanation_shape_direction_and_additivity(client: TestClient):
    response = client.post("/explain", json=HIGH_RISK_CUSTOMER)
    assert response.status_code == 200
    body = response.json()

    assert body["prediction"] in (0, 1)
    assert body["decision_threshold"] == pytest.approx(EXPECTED_THRESHOLD, abs=1e-12)
    assert body["explanation_scale"] == "Raw model output (log-odds)"
    assert len(body["top_factors"]) == 10
    assert len(body["all_factors"]) == 15

    top_abs = [abs(f["shap_value"]) for f in body["top_factors"]]
    assert top_abs == sorted(top_abs, reverse=True)

    for factor in body["all_factors"]:
        val = factor["shap_value"]
        if val > 0:
            assert factor["direction"] == "increases_default_score"
        elif val < 0:
            assert factor["direction"] == "decreases_default_score"
        else:
            assert factor["direction"] == "no_material_change"

    total_shap = sum(f["shap_value"] for f in body["all_factors"])
    assert body["shap_sum_plus_base"] == pytest.approx(
        body["base_value"] + total_shap,
        abs=1e-9,
    )
    assert body["shap_sum_plus_base"] == pytest.approx(
        body["raw_model_output"],
        abs=1e-3,
    )


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "https://credi-scope-mu.vercel.app",
    ],
)
def test_cors_allows_configured_origins(client: TestClient, origin: str):
    allowed = client.options(
        "/predict",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
        },
    )
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == origin


def test_cors_blocks_unknown_origin(client: TestClient):
    disallowed = client.options(
        "/predict",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert "access-control-allow-origin" not in disallowed.headers


def test_cors_origin_parser_handles_quotes_whitespace_and_rejects_wildcards():
    assert _parse_cors_origins('" https://example.test , \'https://other.example\' , * "') == (
        "https://example.test",
        "https://other.example",
    )
    assert "https://credi-scope-mu.vercel.app" in DEFAULT_CORS_ORIGINS


def test_logs_never_contain_borrower_inputs(client: TestClient, caplog):
    sentinel_income = 765432.19
    sentinel_usage = 3.14159
    payload = dict(SAMPLE_CUSTOMER)
    payload["monthly_income"] = sentinel_income
    payload["credit_usage"] = sentinel_usage

    logger = logging.getLogger("crediscope")
    original_propagate = logger.propagate
    logger.propagate = True
    try:
        with caplog.at_level(logging.INFO, logger="crediscope"):
            assert client.post("/predict", json=payload).status_code == 200
            assert client.post("/explain", json=payload).status_code == 200
            assert client.post("/predict/batch", json=[payload]).status_code == 200
    finally:
        logger.propagate = original_propagate

    combined_logs = "\n".join(record.getMessage() + str(getattr(record, "extra_fields", "")) for record in caplog.records)
    assert "765432.19" not in combined_logs
    assert "3.14159" not in combined_logs
    assert "monthly_income" not in combined_logs


def test_startup_artifact_check_fails_when_models_missing(tmp_path: Path):
    broken_settings = Settings(
        model_dir=tmp_path / "missing_models",
        shap_dir=tmp_path / "missing_shap",
    )
    broken_app = create_app(broken_settings)

    with pytest.raises(FileNotFoundError):
        with TestClient(broken_app):
            pass

    no_lifespan_client = TestClient(broken_app)
    health_resp = no_lifespan_client.get("/health")
    assert health_resp.status_code == 503
    assert health_resp.json()["status"] == "degraded"
    assert health_resp.json()["artifacts_verified"] is False
