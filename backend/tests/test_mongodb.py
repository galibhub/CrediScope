"""Mock-based MongoDB persistence tests; live Atlas checks are opt-in."""

import asyncio
import os
from pathlib import Path
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
import pytest

from app.core.config import EXPECTED_THRESHOLD, Settings
from app.db.session import DatabaseManager
from app.main import create_app

BACKEND_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BACKEND_DIR / "models"
SHAP_DIR = BACKEND_DIR / "artifacts" / "shap"
BORROWER = {
    "credit_usage": 0.12, "age": 48, "late_30_59_count": 0,
    "debt_burden": 0.22, "monthly_income": 6500.0,
    "active_credit_accounts": 7, "late_90_plus_count": 0,
    "property_loans": 1, "late_60_89_count": 0, "dependents": 1,
}


class FakeCursor:
    def __init__(self, docs): self.docs = docs
    def sort(self, fields):
        for key, direction in reversed(fields):
            self.docs.sort(key=lambda x: x[key], reverse=direction < 0)
        return self
    def skip(self, count): self.docs = self.docs[count:]; return self
    def limit(self, count): self.docs = self.docs[:count]; return self
    async def to_list(self, length=None): return deepcopy(self.docs[:length])


class FakeCollection:
    def __init__(self): self.docs = {}; self.indexes = []
    async def create_index(self, keys, name): self.indexes.append((keys, name)); return name
    async def insert_one(self, doc): self.docs[doc["_id"]] = deepcopy(doc)
    async def insert_many(self, docs, ordered=True):
        for doc in docs: await self.insert_one(doc)
    def _matches(self, doc, query): return all(doc.get(k) == v for k, v in query.items())
    async def count_documents(self, query): return sum(self._matches(d, query) for d in self.docs.values())
    def find(self, query): return FakeCursor([deepcopy(d) for d in self.docs.values() if self._matches(d, query)])
    async def find_one(self, query):
        return next((deepcopy(d) for d in self.docs.values() if self._matches(d, query)), None)
    async def delete_one(self, query):
        doc = await self.find_one(query)
        if doc is None: return type("Result", (), {"deleted_count": 0})()
        del self.docs[doc["_id"]]
        return type("Result", (), {"deleted_count": 1})()
    async def aggregate(self, pipeline):
        match = pipeline[0].get("$match", {}).get("created_at", {}) if "$match" in pipeline[0] else {}
        rows = [doc for doc in self.docs.values()
                if ("$gte" not in match or doc["created_at"] >= match["$gte"])
                and ("$lte" not in match or doc["created_at"] <= match["$lte"])]
        positives = sum(doc.get("predicted_class") == 1 for doc in rows)
        negatives = sum(doc.get("predicted_class") == 0 for doc in rows)
        daily = {}
        sources = {}
        probabilities = {}
        for doc in rows:
            date = doc["created_at"].astimezone(timezone.utc).strftime("%Y-%m-%d")
            day = daily.setdefault(date, {"_id": date, "total_predictions": 0,
                "serious_delinquency_predicted": 0, "not_predicted": 0})
            day["total_predictions"] += 1
            day["serious_delinquency_predicted"] += int(doc.get("predicted_class") == 1)
            day["not_predicted"] += int(doc.get("predicted_class") == 0)
            source = doc.get("source", "single")
            sources[source] = sources.get(source, 0) + 1
            probability = float(doc.get("estimated_probability", 0))
            bucket = min(9, int(probability * 10))
            probabilities[bucket] = probabilities.get(bucket, 0) + 1
        result = {
            "summary": ([{"total_predictions": len(rows),
                "serious_delinquency_predicted": positives, "not_predicted": negatives,
                "positive_prediction_rate": positives / len(rows)}] if rows else []),
            "daily": [daily[key] for key in sorted(daily)],
            "sources": [{"_id": key, "count": value} for key, value in sources.items()],
            "probabilities": [{"_id": key, "count": value} for key, value in probabilities.items()],
        }
        return FakeCursor([result])


class FakeClient:
    def __init__(self, uri, **kwargs):
        self.uri = uri; self.admin = self; self.collection = FakeCollection(); self.closed = False
    async def command(self, command): return {"ok": 1}
    def __getitem__(self, name): return FakeDatabase(self.collection)
    def close(self): self.closed = True


class FakeDatabase:
    def __init__(self, collection): self.collection = collection
    def __getitem__(self, name): return self.collection


@pytest.fixture()
def client(monkeypatch):
    import app.db.session as db_session
    monkeypatch.setattr(db_session, "AsyncMongoClient", FakeClient)
    settings = Settings(model_dir=MODEL_DIR, shap_dir=SHAP_DIR,
                        mongodb_uri="mongodb://mock.invalid", mongodb_database="test")
    app = create_app(settings)
    with TestClient(app) as test_client:
        yield test_client


def test_lifespan_ping_indexes_and_health_are_separate(client):
    body = client.get("/health").json()
    assert body["model_loaded"] and body["shap_loaded"] and body["artifacts_verified"]
    assert body["mongodb_configured"] and body["mongodb_connected"]
    assert body["mongodb_status"] == "connected"
    manager = client.app.state.db_manager
    assert {name for _, name in manager.predictions.indexes} == {
        "ix_predictions_created_at_id", "ix_predictions_class_created_at",
        "ix_predictions_source_created_at",
    }


def test_history_create_opt_out_opt_in_pagination_filter_get_delete(client):
    default = client.post("/predictions", json={"borrower": BORROWER})
    opted = client.post("/predictions", json={"borrower": BORROWER, "save_input_snapshot": True,
                                               "source": "batch"})
    assert default.status_code == opted.status_code == 201
    a, b = default.json(), opted.json()
    assert a["save_input_snapshot"] is False and a["input_snapshot"] is None
    assert b["save_input_snapshot"] is True and b["input_snapshot"] == BORROWER
    assert b["decision_threshold"] == pytest.approx(EXPECTED_THRESHOLD, abs=1e-12)
    listing = client.get("/predictions?page=1&page_size=1&source=batch").json()
    assert listing["total"] == 1 and len(listing["items"]) == 1
    assert listing["items"][0]["id"] == b["id"]
    assert client.get(f"/predictions/{b['id']}").json()["input_snapshot"] == BORROWER
    assert client.delete(f"/predictions/{b['id']}").status_code == 200
    assert client.get(f"/predictions/{b['id']}").status_code == 404
    assert client.delete(f"/predictions/{uuid4()}").status_code == 404


def test_batch_and_optional_persist_keep_prediction_endpoints_available(client):
    no_persist = client.post("/predict", json=BORROWER).json()
    assert no_persist["persisted"] is False
    saved = client.post("/predict?persist=true", json=BORROWER).json()
    assert saved["persisted"] is True and not saved["input_snapshot_saved"]
    batch = client.post("/predictions/batch", json={"customers": [BORROWER, BORROWER]}).json()
    assert batch["total_saved"] == 2
    assert all(item["input_snapshot"] is None for item in batch["items"])
    assert client.post("/predict/batch", json=[BORROWER]).status_code == 200
    assert client.post("/explain", json=BORROWER).status_code == 200


def test_history_rejects_invalid_borrower_and_pii(client):
    invalid = dict(BORROWER, late_90_plus_count=98)
    assert client.post("/predictions", json={"borrower": invalid}).status_code == 422
    pii = dict(BORROWER, email="x@example.test")
    assert client.post("/predictions", json={"borrower": pii}).status_code == 422


def test_prediction_stats_empty_and_all_class_outcomes(client):
    empty = client.get("/predictions/stats?range=all").json()
    assert empty["total_predictions"] == 0
    assert empty["positive_prediction_rate"] == 0
    assert len(empty["probability_distribution"]) == 10
    assert all(item["count"] == 0 for item in empty["probability_distribution"])
    assert empty["daily_prediction_counts"] == []

    for predicted_class in (0, 1):
        saved = client.post("/predictions", json={"borrower": BORROWER, "source": "single"}).json()
        doc = client.app.state.db_manager.predictions.docs[saved["id"]]
        doc["predicted_class"] = predicted_class
        doc["estimated_probability"] = 0.73 if predicted_class else 0.12
        stats = client.get("/predictions/stats?range=all").json()
        assert stats["total_predictions"] == 1
        assert stats["serious_delinquency_predicted"] == predicted_class
        assert stats["not_predicted"] == 1 - predicted_class
        assert stats["positive_prediction_rate"] == predicted_class
        assert stats["prediction_source_counts"]["single"] == 1
        assert stats["prediction_source_counts"]["batch"] == 0
        assert sum(bucket["count"] for bucket in stats["probability_distribution"]) == 1
        client.delete(f"/predictions/{saved['id']}")


def test_prediction_stats_mixed_date_filter_delete_and_privacy(client):
    collection = client.app.state.db_manager.predictions
    now = datetime.now(timezone.utc)
    fixtures = [
        (0, 0.05, "single", now - timedelta(days=2)),
        (1, 0.55, "batch", now - timedelta(days=10)),
        (1, 0.95, "single", now - timedelta(days=45)),
    ]
    ids = []
    try:
        for predicted_class, probability, source, created_at in fixtures:
            record_id = str(uuid4())
            ids.append(record_id)
            collection.docs[record_id] = {"_id": record_id, "created_at": created_at,
                "predicted_class": predicted_class, "estimated_probability": probability,
                "source": source, "input_snapshot": BORROWER}
        seven = client.get("/predictions/stats?range=7d").json()
        thirty = client.get("/predictions/stats?range=30d").json()
        all_time = client.get("/predictions/stats?range=all").json()
        assert seven["total_predictions"] == 1 and seven["not_predicted"] == 1
        assert thirty["total_predictions"] == 2 and thirty["serious_delinquency_predicted"] == 1
        assert all_time["total_predictions"] == 3
        assert all_time["positive_prediction_rate"] == pytest.approx(2 / 3)
        assert all_time["prediction_source_counts"] == {"single": 2, "batch": 1}
        assert sum(day["total_predictions"] for day in all_time["daily_prediction_counts"]) == 3
        assert "input_snapshot" not in all_time and "input_snapshot" not in str(
            __import__("app.repositories.prediction_repository", fromlist=["build_prediction_stats_pipeline"])
            .build_prediction_stats_pipeline(date_range="all"))
        collection.docs.pop(ids[0])
        after_delete = client.get("/predictions/stats?range=7d").json()
        assert after_delete["total_predictions"] == 0
    finally:
        for record_id in ids:
            collection.docs.pop(record_id, None)


def test_prediction_stats_invalid_range_and_database_unavailable(client):
    assert client.get("/predictions/stats?range=90d").status_code == 422
    app = create_app(Settings(model_dir=MODEL_DIR, shap_dir=SHAP_DIR))
    with TestClient(app) as unconfigured:
        response = unconfigured.get("/predictions/stats?range=all")
        assert response.status_code == 503
        assert "not configured" in response.json()["detail"].lower()


def test_mongodb_unconfigured_keeps_inference_but_history_unavailable():
    app = create_app(Settings(model_dir=MODEL_DIR, shap_dir=SHAP_DIR))
    with TestClient(app) as client:
        health = client.get("/health").json()
        assert health["mongodb_status"] == "not_configured"
        assert client.get("/predictions").status_code == 503
        assert client.get("/predictions/stats?range=all").status_code == 503
        assert client.post("/predict", json=BORROWER).status_code == 200


def test_mongodb_unavailable_degrades_health_but_not_inference(monkeypatch):
    from pymongo.errors import ServerSelectionTimeoutError
    import app.db.session as db_session

    class UnreachableClient(FakeClient):
        async def command(self, command):
            raise ServerSelectionTimeoutError("unreachable")

    monkeypatch.setattr(db_session, "AsyncMongoClient", UnreachableClient)
    app = create_app(Settings(model_dir=MODEL_DIR, shap_dir=SHAP_DIR,
                              mongodb_uri="mongodb://unreachable.invalid"))
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 503
        assert health.json()["mongodb_status"] == "unavailable"
        assert health.json()["model_loaded"] and health.json()["shap_loaded"]
        assert client.get("/predictions").status_code == 503
        prediction = client.post("/predict?persist=true", json=BORROWER)
        assert prediction.status_code == 200
        assert prediction.json()["persisted"] is False
        assert client.post("/explain", json=BORROWER).status_code == 200


@pytest.mark.skipif(not os.getenv("MONGODB_URI"), reason="MONGODB_URI not supplied")
def test_optional_live_mongodb_round_trip():
    """Runs only against a URI explicitly supplied by the developer."""
    from datetime import datetime, timezone
    manager = DatabaseManager(os.environ["MONGODB_URI"], os.getenv("MONGODB_DATABASE", "crediscope"))
    async def exercise():
        marker = f"integration-{uuid4()}"
        try:
            await manager.initialize()
            assert (await manager.check_connection())[1]
            await manager.predictions.insert_one({"_id": marker, "source": "single",
                "predicted_class": 0, "created_at": datetime.now(timezone.utc)})
            assert await manager.predictions.find_one({"_id": marker})
        finally:
            if manager.predictions is not None:
                await manager.predictions.delete_one({"_id": marker})
            await manager.close()
    asyncio.run(exercise())


@pytest.mark.skipif(not os.getenv("MONGODB_URI"), reason="MONGODB_URI not supplied")
def test_optional_live_prediction_stats_aggregation_and_cleanup():
    """Exercise MongoDB's aggregation pipeline with isolated synthetic documents."""
    from datetime import datetime, timedelta, timezone
    from app.services.history_service import get_prediction_stats

    manager = DatabaseManager(os.environ["MONGODB_URI"], os.getenv("MONGODB_DATABASE", "crediscope"))
    record_ids = [str(uuid4()) for _ in range(3)]

    async def exercise():
        await manager.initialize()
        now = datetime.now(timezone.utc)
        baseline = await get_prediction_stats(manager, date_range="all")
        docs = [
            {"_id": record_ids[0], "created_at": now - timedelta(days=1), "predicted_class": 0,
             "estimated_probability": 0.07, "source": "single", "input_snapshot": None},
            {"_id": record_ids[1], "created_at": now - timedelta(days=2), "predicted_class": 1,
             "estimated_probability": 0.77, "source": "batch", "input_snapshot": BORROWER},
            {"_id": record_ids[2], "created_at": now - timedelta(days=12), "predicted_class": 1,
             "estimated_probability": 0.98, "source": "single", "input_snapshot": None},
        ]
        try:
            await manager.predictions.insert_many(docs)
            all_stats = await get_prediction_stats(manager, date_range="all")
            seven_day = await get_prediction_stats(manager, date_range="7d")
            thirty_day = await get_prediction_stats(manager, date_range="30d")
            assert all_stats.total_predictions == baseline.total_predictions + 3
            assert all_stats.serious_delinquency_predicted == baseline.serious_delinquency_predicted + 2
            assert all_stats.not_predicted == baseline.not_predicted + 1
            assert all_stats.prediction_source_counts.single == baseline.prediction_source_counts.single + 2
            assert all_stats.prediction_source_counts.batch == baseline.prediction_source_counts.batch + 1
            assert len(all_stats.probability_distribution) == 10
            assert seven_day.total_predictions == baseline.total_predictions + 2
            assert thirty_day.total_predictions >= baseline.total_predictions + 2
            assert sum(item.total_predictions for item in all_stats.daily_prediction_counts) >= 3
            await manager.predictions.delete_one({"_id": record_ids[0]})
            after_delete = await get_prediction_stats(manager, date_range="all")
            assert after_delete.total_predictions == all_stats.total_predictions - 1
        finally:
            try:
                for record_id in record_ids:
                    await manager.predictions.delete_one({"_id": record_id})
                remaining = [await manager.predictions.find_one({"_id": record_id}) for record_id in record_ids]
                assert all(item is None for item in remaining)
            finally:
                await manager.close()

    asyncio.run(exercise())
