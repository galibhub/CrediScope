"""Opt-in prediction persistence and paginated MongoDB history services."""

import logging
import math
from datetime import datetime, timezone
from typing import Any, Literal, Optional, Sequence
from uuid import UUID, uuid4

from pymongo.errors import (
    AutoReconnect, ConnectionFailure, NetworkTimeout, PyMongoError,
    ServerSelectionTimeoutError,
)

from app.core.logging import log_event
from app.db.session import DatabaseManager, DatabaseUnavailableError
from app.repositories.prediction_repository import PredictionRepository
from app.schemas.history import (
    BatchSavePredictionHistoryResponse, DeletePredictionResponse, DeleteBatchPredictionResponse,
    BatchRunDetail, BatchRunSummary, DailyPredictionCount, PaginatedBatchRunsResponse, PaginatedPredictionHistoryResponse,
    PredictionHistoryItem, PredictionSourceCounts, PredictionStatsResponse,
    ProbabilityBucket,
)
from app.schemas.prediction import BorrowerInput, PredictionResponse
from app.services.artifacts import ModelArtifacts
from app.services.predictor import predict_batch, predict_one
from app.services.explainer import explain_one

logger = logging.getLogger("crediscope")
PRIVACY_NOTICE = (
    "Default persistence stores prediction metadata only. Borrower feature snapshots "
    "are stored only after explicit opt-in consent, and no personal identifiers "
    "(names, emails, phones, or national IDs) are collected."
)
STATISTICS_BUCKETS = 10


class PredictionNotFoundError(LookupError):
    """A requested prediction record does not exist."""


class PersistenceOperationError(RuntimeError):
    """A MongoDB operation failed unexpectedly."""


def _build_document(*, artifacts: ModelArtifacts, borrower: BorrowerInput,
                    prediction: PredictionResponse, save_input_snapshot: bool,
                    source: Literal["single", "batch"], save_shap_explanation: bool = False,
                    batch_id: Optional[UUID] = None, original_row_number: Optional[int] = None,
                    explanation: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    consent = bool(save_input_snapshot)
    return {
        "_id": str(uuid4()),
        "predicted_class": prediction.prediction,
        "prediction_label": prediction.prediction_label,
        "estimated_probability": prediction.estimated_probability,
        "decision_threshold": prediction.decision_threshold,
        "model_name": str(artifacts.config["model_name"]),
        "model_version": prediction.model_version,
        "calibration_status": prediction.calibration_status,
        "prediction_period": prediction.prediction_period,
        "source": source,
        "save_input_snapshot": consent,
        "input_snapshot": borrower.model_dump() if consent else None,
        "batch_id": str(batch_id) if batch_id else None,
        "original_row_number": original_row_number,
        "save_shap_explanation": bool(save_shap_explanation),
        "individual_shap": explanation if save_shap_explanation else None,
    }


def _explanation_for_history(artifacts: ModelArtifacts, borrower: BorrowerInput) -> dict[str, Any]:
    """Keep only consented SHAP attribution, not transformed borrower feature values."""
    explanation = explain_one(artifacts, borrower).model_dump(mode="json")
    for factor_group in ("top_factors", "all_factors"):
        explanation[factor_group] = [
            {key: value for key, value in factor.items() if key != "preprocessed_value"}
            for factor in explanation[factor_group]
        ]
    return explanation


def _map_error(exc: PyMongoError) -> Exception:
    if isinstance(exc, (AutoReconnect, ConnectionFailure, NetworkTimeout, ServerSelectionTimeoutError)):
        return DatabaseUnavailableError("MongoDB is currently unavailable.")
    return PersistenceOperationError(f"MongoDB operation failed: {type(exc).__name__}")


async def _rollback_prediction_documents(
    db_manager: DatabaseManager,
    docs: Sequence[dict[str, Any]],
    *,
    source: str,
) -> None:
    """Best-effort cleanup if a multi-document persistence operation fails."""
    try:
        await PredictionRepository.rollback_many(
            db_manager,
            [str(document["_id"]) for document in docs],
        )
    except PyMongoError as exc:
        log_event(
            logger,
            logging.ERROR,
            "mongodb_write_rollback_failed",
            error_type=type(exc).__name__,
            source=source,
            record_count=len(docs),
        )


async def persist_computed_predictions(
    db_manager: DatabaseManager, *, artifacts: ModelArtifacts,
    customers: Sequence[BorrowerInput], predictions: Sequence[PredictionResponse],
    save_input_snapshot: bool = False, source: Literal["single", "batch"] = "single",
    save_shap_explanation: bool = False, batch_id: Optional[UUID] = None,
    original_row_numbers: Optional[Sequence[int]] = None,
    submitted_rows: Optional[int] = None, invalid_rows: int = 0,
) -> list[PredictionHistoryItem]:
    if len(customers) != len(predictions):
        raise ValueError("Customer and prediction counts must match.")
    if source == "batch" and batch_id is None:
        batch_id = uuid4()
    row_numbers = list(original_row_numbers or range(1, len(customers) + 1))
    if len(row_numbers) != len(customers):
        raise ValueError("Original row number count must match prediction count.")
    docs = []
    for index, (customer, prediction) in enumerate(zip(customers, predictions)):
        explanation = _explanation_for_history(artifacts, customer) if save_shap_explanation else None
        docs.append(_build_document(
            artifacts=artifacts, borrower=customer, prediction=prediction,
            save_input_snapshot=save_input_snapshot, source=source,
            save_shap_explanation=save_shap_explanation, batch_id=batch_id,
            original_row_number=row_numbers[index] if source == "batch" else None,
            explanation=explanation))
    try:
        try:
            saved = ([await PredictionRepository.create(db_manager, docs[0])] if len(docs) == 1
                     else await PredictionRepository.create_many(db_manager, docs))
        except PyMongoError:
            await _rollback_prediction_documents(db_manager, docs, source=source)
            raise
        if source == "batch" and batch_id is not None:
            class_1_count = sum(int(item.prediction) == 1 for item in predictions)
            batch_doc = {
                "_id": str(batch_id), "created_at": datetime.now(timezone.utc),
                "total_rows_submitted": int(submitted_rows if submitted_rows is not None else len(customers)),
                "valid_predictions": len(saved), "invalid_rows": int(invalid_rows),
                "class_0_count": len(saved) - class_1_count, "class_1_count": class_1_count,
                "positive_prediction_rate": class_1_count / len(saved) if saved else 0.0,
                "model_name": str(artifacts.config["model_name"]),
                "model_version": predictions[0].model_version if predictions else "unknown",
            }
            try:
                await PredictionRepository.create_batch(db_manager, batch_doc)
            except Exception:
                await _rollback_prediction_documents(db_manager, docs, source=source)
                raise
    except DatabaseUnavailableError:
        raise
    except PyMongoError as exc:
        log_event(logger, logging.ERROR, "mongodb_write_failed", error_type=type(exc).__name__,
                  source=source, record_count=len(docs))
        raise _map_error(exc) from exc
    log_event(logger, logging.INFO, "prediction_history_saved", record_count=len(saved),
              save_input_snapshot=bool(save_input_snapshot), source=source)
    return [PredictionHistoryItem.model_validate({**item, "id": item["_id"]}) for item in saved]


async def create_prediction_record(db_manager: DatabaseManager, *, artifacts: ModelArtifacts,
                                  borrower: BorrowerInput, save_input_snapshot: bool = False,
                                  save_shap_explanation: bool = False,
                                  source: Literal["single", "batch"] = "single") -> PredictionHistoryItem:
    result = await persist_computed_predictions(
        db_manager, artifacts=artifacts, customers=[borrower],
        predictions=[predict_one(artifacts, borrower)],
        save_input_snapshot=save_input_snapshot, save_shap_explanation=save_shap_explanation, source=source)
    return result[0]


async def create_batch_prediction_records(db_manager: DatabaseManager, *, artifacts: ModelArtifacts,
                                          customers: Sequence[BorrowerInput],
                                          save_input_snapshot: bool = False,
                                          save_shap_explanation: bool = False,
                                          original_row_numbers: Optional[Sequence[int]] = None,
                                          submitted_rows: Optional[int] = None, invalid_rows: int = 0) -> BatchSavePredictionHistoryResponse:
    saved = await persist_computed_predictions(
        db_manager, artifacts=artifacts, customers=customers,
        predictions=predict_batch(artifacts, customers),
        save_input_snapshot=save_input_snapshot, save_shap_explanation=save_shap_explanation,
        source="batch", original_row_numbers=original_row_numbers, submitted_rows=submitted_rows,
        invalid_rows=invalid_rows)
    return BatchSavePredictionHistoryResponse(total_saved=len(saved), items=saved,
        batch_id=saved[0].batch_id if saved else None)


async def list_predictions(db_manager: DatabaseManager, *, page: int = 1, page_size: int = 20,
                           predicted_class: Optional[Literal[0, 1]] = None,
                           source: Optional[Literal["single", "batch"]] = None,
                           search: Optional[str] = None,
                           created_from: Optional[datetime] = None,
                           created_to: Optional[datetime] = None,
                           ) -> PaginatedPredictionHistoryResponse:
    try:
        records, total = await PredictionRepository.list_paginated(
            db_manager, page=page, page_size=page_size,
            predicted_class=predicted_class, source=source, search=search,
            date_from=created_from, date_to=created_to)
    except DatabaseUnavailableError:
        raise
    except PyMongoError as exc:
        raise _map_error(exc) from exc
    from app.schemas.history import PredictionHistorySummary
    items = [PredictionHistorySummary.model_validate({**item, "id": item["_id"]}) for item in records]
    return PaginatedPredictionHistoryResponse(items=items, total=total, page=page,
        page_size=page_size, total_pages=math.ceil(total / page_size) if total else 0,
        privacy_notice=PRIVACY_NOTICE)


async def list_batch_runs(
    db_manager: DatabaseManager, *, page: int = 1, page_size: int = 20,
    search: Optional[str] = None,
    created_from: Optional[datetime] = None,
    created_to: Optional[datetime] = None,
) -> PaginatedBatchRunsResponse:
    try:
        rows, total = await PredictionRepository.list_batches(
            db_manager, page=page, page_size=page_size, search=search,
            created_from=created_from, created_to=created_to)
    except DatabaseUnavailableError:
        raise
    except PyMongoError as exc:
        raise _map_error(exc) from exc
    pages = math.ceil(total / page_size) if total else 0
    items = [BatchRunSummary.model_validate({**row, "batch_id": row["_id"]}) for row in rows]
    return PaginatedBatchRunsResponse(items=items, total=total, page=page, page_size=page_size, total_pages=pages)


async def get_batch_run(db_manager: DatabaseManager, *, batch_id: UUID) -> BatchRunDetail:
    try:
        row = await PredictionRepository.get_batch(db_manager, batch_id)
        if row is None:
            raise PredictionNotFoundError(f"Batch {batch_id} was not found.")
        predictions = await PredictionRepository.list_batch_predictions(db_manager, batch_id)
        from app.schemas.history import PredictionHistorySummary
        return BatchRunDetail(**{**row, "batch_id": row["_id"]}, predictions=[
            PredictionHistorySummary.model_validate({**item, "id": item["_id"]}) for item in predictions])
    except (DatabaseUnavailableError, PredictionNotFoundError):
        raise
    except PyMongoError as exc:
        raise _map_error(exc) from exc


async def delete_batch_run(db_manager: DatabaseManager, *, batch_id: UUID) -> DeleteBatchPredictionResponse:
    try:
        deleted, deleted_predictions = await PredictionRepository.delete_batch(db_manager, batch_id)
    except DatabaseUnavailableError:
        raise
    except PyMongoError as exc:
        raise _map_error(exc) from exc
    if not deleted:
        raise PredictionNotFoundError(f"Batch {batch_id} was not found.")
    return DeleteBatchPredictionResponse(
        deleted=True, batch_id=batch_id, deleted_predictions=deleted_predictions)


async def get_prediction(db_manager: DatabaseManager, *, record_id: UUID) -> PredictionHistoryItem:
    try:
        item = await PredictionRepository.get_by_id(db_manager, record_id)
    except DatabaseUnavailableError:
        raise
    except PyMongoError as exc:
        raise _map_error(exc) from exc
    if item is None:
        raise PredictionNotFoundError(f"Prediction record {record_id} was not found.")
    return PredictionHistoryItem.model_validate({**item, "id": item["_id"]})


async def delete_prediction(db_manager: DatabaseManager, *, record_id: UUID) -> DeletePredictionResponse:
    try:
        item = await PredictionRepository.get_by_id(db_manager, record_id)
        if item is None:
            raise PredictionNotFoundError(f"Prediction record {record_id} was not found.")
        deleted = await PredictionRepository.delete_by_id(db_manager, record_id)
        batch_id = item.get("batch_id")
        if deleted and batch_id and db_manager.batches is not None:
            await PredictionRepository.refresh_batch_summary(db_manager, UUID(batch_id))
    except DatabaseUnavailableError:
        raise
    except PredictionNotFoundError:
        raise
    except PyMongoError as exc:
        raise _map_error(exc) from exc
    if not deleted:
        raise PredictionNotFoundError(f"Prediction record {record_id} was not found.")
    return DeletePredictionResponse(deleted=True, id=record_id)


async def get_prediction_stats(
    db_manager: DatabaseManager, *, date_range: Literal["7d", "30d", "all"]
) -> PredictionStatsResponse:
    """Return aggregation-only history statistics without reading input snapshots."""
    try:
        aggregated = await PredictionRepository.aggregate_stats(db_manager, date_range=date_range)
    except DatabaseUnavailableError:
        raise
    except PyMongoError as exc:
        raise _map_error(exc) from exc

    summary_rows = aggregated.get("summary") or []
    summary = summary_rows[0] if summary_rows else {}
    source_counts = {"single": 0, "batch": 0}
    for source in aggregated.get("sources", []):
        if source.get("_id") in source_counts:
            source_counts[source["_id"]] = int(source.get("count", 0))

    bucket_counts = {
        int(bucket["_id"]): int(bucket.get("count", 0))
        for bucket in aggregated.get("probabilities", [])
        if bucket.get("_id") is not None
    }

    return PredictionStatsResponse(
        date_range=date_range,
        generated_at=datetime.now(timezone.utc),
        total_predictions=int(summary.get("total_predictions", 0)),
        serious_delinquency_predicted=int(summary.get("serious_delinquency_predicted", 0)),
        not_predicted=int(summary.get("not_predicted", 0)),
        positive_prediction_rate=float(summary.get("positive_prediction_rate", 0.0)),
        daily_prediction_counts=[
            DailyPredictionCount(
                date=item["_id"],
                total_predictions=int(item.get("total_predictions", 0)),
                serious_delinquency_predicted=int(item.get("serious_delinquency_predicted", 0)),
                not_predicted=int(item.get("not_predicted", 0)),
            )
            for item in aggregated.get("daily", [])
        ],
        prediction_source_counts=PredictionSourceCounts(**source_counts),
        probability_distribution=[
            ProbabilityBucket(
                lower_bound=index / STATISTICS_BUCKETS,
                upper_bound=(index + 1) / STATISTICS_BUCKETS,
                count=bucket_counts.get(index, 0),
            )
            for index in range(STATISTICS_BUCKETS)
        ],
    )
