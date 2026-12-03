"""MongoDB repository for prediction history records."""

from datetime import datetime, timedelta, timezone
import re
from typing import Any, Optional
from uuid import UUID

from app.db.session import DatabaseUnavailableError

PROBABILITY_BUCKET_COUNT = 10


def build_prediction_stats_pipeline(
    *, date_range: str, now: Optional[datetime] = None
) -> list[dict[str, Any]]:
    """Build privacy-safe MongoDB aggregation stages for saved-history stats."""
    if date_range not in {"7d", "30d", "all"}:
        raise ValueError("Unsupported prediction statistics range.")

    pipeline: list[dict[str, Any]] = []
    if date_range != "all":
        upper = now or datetime.now(timezone.utc)
        cutoff = upper - timedelta(days=7 if date_range == "7d" else 30)
        pipeline.append({"$match": {"created_at": {"$gte": cutoff, "$lte": upper}}})

    is_positive = {"$eq": ["$predicted_class", 1]}
    is_negative = {"$eq": ["$predicted_class", 0]}
    pipeline.append({
        "$facet": {
            "summary": [
                {"$group": {
                    "_id": None,
                    "total_predictions": {"$sum": 1},
                    "serious_delinquency_predicted": {"$sum": {"$cond": [is_positive, 1, 0]}},
                    "not_predicted": {"$sum": {"$cond": [is_negative, 1, 0]}},
                }},
                {"$project": {
                    "_id": 0,
                    "total_predictions": 1,
                    "serious_delinquency_predicted": 1,
                    "not_predicted": 1,
                    "positive_prediction_rate": {
                        "$cond": [
                            {"$gt": ["$total_predictions", 0]},
                            {"$divide": ["$serious_delinquency_predicted", "$total_predictions"]},
                            0,
                        ]
                    },
                }},
            ],
            "daily": [
                {"$group": {
                    "_id": {"$dateToString": {
                        "format": "%Y-%m-%d", "date": "$created_at", "timezone": "UTC"
                    }},
                    "total_predictions": {"$sum": 1},
                    "serious_delinquency_predicted": {"$sum": {"$cond": [is_positive, 1, 0]}},
                    "not_predicted": {"$sum": {"$cond": [is_negative, 1, 0]}},
                }},
                {"$sort": {"_id": 1}},
            ],
            "sources": [
                {"$group": {"_id": "$source", "count": {"$sum": 1}}},
            ],
            "probabilities": [
                {"$group": {
                    "_id": {"$cond": [
                        {"$gte": ["$estimated_probability", 1.0]},
                        PROBABILITY_BUCKET_COUNT - 1,
                        {"$floor": {"$multiply": ["$estimated_probability", PROBABILITY_BUCKET_COUNT]}},
                    ]},
                    "count": {"$sum": 1},
                }},
            ],
        }
    })
    return pipeline


def _collection(manager: Any) -> Any:
    if manager.predictions is None:
        raise DatabaseUnavailableError("MongoDB predictions collection is unavailable.")
    return manager.predictions


class PredictionRepository:
    """Data-access operations for the predictions collection."""

    @staticmethod
    async def create(manager: Any, document: dict[str, Any]) -> dict[str, Any]:
        collection = _collection(manager)
        item = {**document, "_id": str(UUID(document["_id"])), "created_at": datetime.now(timezone.utc)}
        await collection.insert_one(item)
        return item

    @staticmethod
    async def create_many(manager: Any, documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
        collection = _collection(manager)
        now = datetime.now(timezone.utc)
        items = [{**doc, "_id": str(UUID(doc["_id"])), "created_at": now} for doc in documents]
        if items:
            await collection.insert_many(items, ordered=True)
        return items

    @staticmethod
    async def rollback_many(manager: Any, ids: list[str]) -> None:
        if ids:
            await _collection(manager).delete_many({"_id": {"$in": ids}})

    @staticmethod
    async def get_by_id(manager: Any, record_id: UUID) -> Optional[dict[str, Any]]:
        return await _collection(manager).find_one({"_id": str(record_id)})

    @staticmethod
    async def list_paginated(
        manager: Any,
        *, page: int, page_size: int,
        predicted_class: Optional[int] = None,
        source: Optional[str] = None,
        date_from: Optional[datetime] = None, date_to: Optional[datetime] = None,
        batch_id: Optional[UUID] = None, search: Optional[str] = None,
        sort_order: str = "desc",
    ) -> tuple[list[dict[str, Any]], int]:
        query: dict[str, Any] = {}
        if predicted_class is not None:
            query["predicted_class"] = predicted_class
        if source is not None:
            query["source"] = source
        if date_from is not None or date_to is not None:
            query["created_at"] = {**({"$gte": date_from} if date_from else {}), **({"$lte": date_to} if date_to else {})}
        if batch_id is not None:
            query["batch_id"] = str(batch_id)
        if search:
            escaped = re.escape(search.strip())
            query["$or"] = [
                {"_id": {"$regex": escaped, "$options": "i"}},
                {"batch_id": {"$regex": escaped, "$options": "i"}},
            ]
        collection = _collection(manager)
        total = await collection.count_documents(query)
        direction = 1 if sort_order == "asc" else -1
        cursor = collection.find(query).sort(
            [("created_at", direction), ("_id", direction)]
        ).skip((page - 1) * page_size).limit(page_size)
        return await cursor.to_list(length=page_size), int(total)

    @staticmethod
    async def delete_by_id(manager: Any, record_id: UUID) -> bool:
        result = await _collection(manager).delete_one({"_id": str(record_id)})
        return result.deleted_count == 1

    @staticmethod
    async def aggregate_stats(manager: Any, *, date_range: str) -> dict[str, Any]:
        collection = _collection(manager)
        cursor = await collection.aggregate(build_prediction_stats_pipeline(date_range=date_range))
        documents = await cursor.to_list(length=1)
        return documents[0] if documents else {}

    @staticmethod
    async def create_batch(manager: Any, document: dict[str, Any]) -> dict[str, Any]:
        if manager.batches is None:
            raise DatabaseUnavailableError("MongoDB batch metadata collection is unavailable.")
        item = {**document, "_id": str(UUID(document["_id"]))}
        await manager.batches.insert_one(item)
        return item

    @staticmethod
    async def list_batches(
        manager: Any, *, page: int, page_size: int,
        search: Optional[str] = None,
        created_from: Optional[datetime] = None,
        created_to: Optional[datetime] = None,
    ) -> tuple[list[dict[str, Any]], int]:
        if manager.batches is None:
            raise DatabaseUnavailableError("MongoDB batch metadata collection is unavailable.")
        query: dict[str, Any] = {}
        if created_from is not None or created_to is not None:
            query["created_at"] = {
                **({"$gte": created_from} if created_from else {}),
                **({"$lte": created_to} if created_to else {}),
            }
        if search:
            query["_id"] = {"$regex": re.escape(search.strip()), "$options": "i"}
        total = int(await manager.batches.count_documents(query))
        cursor = manager.batches.find(query).sort(
            [("created_at", -1), ("_id", -1)]
        ).skip((page - 1) * page_size).limit(page_size)
        return await cursor.to_list(length=page_size), total

    @staticmethod
    async def get_batch(manager: Any, batch_id: UUID) -> Optional[dict[str, Any]]:
        if manager.batches is None:
            raise DatabaseUnavailableError("MongoDB batch metadata collection is unavailable.")
        return await manager.batches.find_one({"_id": str(batch_id)})

    @staticmethod
    async def list_batch_predictions(manager: Any, batch_id: UUID) -> list[dict[str, Any]]:
        collection = _collection(manager)
        cursor = collection.find({"batch_id": str(batch_id)}).sort([("original_row_number", 1), ("_id", 1)])
        return await cursor.to_list(length=500)

    @staticmethod
    async def delete_batch(manager: Any, batch_id: UUID) -> tuple[bool, int]:
        if manager.batches is None:
            raise DatabaseUnavailableError("MongoDB batch metadata collection is unavailable.")
        if await manager.batches.find_one({"_id": str(batch_id)}) is None:
            return False, 0
        predictions = await _collection(manager).delete_many({"batch_id": str(batch_id)})
        result = await manager.batches.delete_one({"_id": str(batch_id)})
        return result.deleted_count == 1, int(predictions.deleted_count)

    @staticmethod
    async def refresh_batch_summary(manager: Any, batch_id: UUID) -> None:
        if manager.batches is None:
            raise DatabaseUnavailableError("MongoDB batch metadata collection is unavailable.")
        predictions = await PredictionRepository.list_batch_predictions(manager, batch_id)
        class_1_count = sum(item.get("predicted_class") == 1 for item in predictions)
        total = len(predictions)
        await manager.batches.update_one(
            {"_id": str(batch_id)},
            {"$set": {
                "valid_predictions": total,
                "class_0_count": total - class_1_count,
                "class_1_count": class_1_count,
                "positive_prediction_rate": class_1_count / total if total else 0.0,
            }},
        )
