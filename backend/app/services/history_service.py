"""Service layer for opt-in prediction persistence and paginated history."""

import logging
import math
from typing import List, Literal, Optional, Sequence
from uuid import UUID

from sqlalchemy.exc import InterfaceError, OperationalError, SQLAlchemyError

from app.core.logging import log_event
from app.db.models import PredictionRecord
from app.db.session import DatabaseManager, DatabaseUnavailableError
from app.repositories.prediction_repository import PredictionRepository
from app.schemas.history import (
    BatchSavePredictionHistoryResponse,
    DeletePredictionResponse,
    PaginatedPredictionHistoryResponse,
    PredictionHistoryItem,
)
from app.schemas.prediction import BorrowerInput, PredictionResponse
from app.services.artifacts import ModelArtifacts
from app.services.predictor import predict_batch, predict_one


logger = logging.getLogger("crediscope")

PRIVACY_NOTICE = (
    "Default persistence stores prediction metadata only. Borrower feature "
    "snapshots are stored only after explicit opt-in consent, and no personal "
    "identifiers (names, emails, phones, or national IDs) are collected."
)


class PredictionNotFoundError(LookupError):
    """Raised when a requested prediction record does not exist."""


class PersistenceOperationError(RuntimeError):
    """Raised when a database write or query fails unexpectedly."""


def _build_record(
    *,
    artifacts: ModelArtifacts,
    borrower: BorrowerInput,
    prediction: PredictionResponse,
    save_input_snapshot: bool,
    source: Literal["single", "batch"],
) -> PredictionRecord:
    consent = bool(save_input_snapshot)
    snapshot = borrower.model_dump() if consent else None
    return PredictionRecord(
        predicted_class=prediction.prediction,
        prediction_label=prediction.prediction_label,
        estimated_probability=prediction.estimated_probability,
        decision_threshold=prediction.decision_threshold,
        model_name=str(artifacts.config["model_name"]),
        model_version=prediction.model_version,
        calibration_status=prediction.calibration_status,
        prediction_period=prediction.prediction_period,
        source=source,
        save_input_snapshot=consent,
        input_snapshot=snapshot,
    )


def _map_sqlalchemy_error(exc: SQLAlchemyError) -> Exception:
    if isinstance(exc, (OperationalError, InterfaceError)):
        return DatabaseUnavailableError(
            "PostgreSQL database is currently unavailable."
        )
    return PersistenceOperationError(
        f"Database operation failed: {type(exc).__name__}"
    )


def persist_computed_predictions(
    db_manager: DatabaseManager,
    *,
    artifacts: ModelArtifacts,
    customers: Sequence[BorrowerInput],
    predictions: Sequence[PredictionResponse],
    save_input_snapshot: bool = False,
    source: Literal["single", "batch"] = "single",
) -> List[PredictionHistoryItem]:
    """Persist already-computed predictions with explicit snapshot opt-in."""
    if len(customers) != len(predictions):
        raise ValueError("Customer and prediction counts must match.")

    records = [
        _build_record(
            artifacts=artifacts,
            borrower=customer,
            prediction=prediction,
            save_input_snapshot=save_input_snapshot,
            source=source,
        )
        for customer, prediction in zip(customers, predictions)
    ]

    try:
        with db_manager.session() as db:
            if len(records) == 1:
                saved = [PredictionRepository.create(db, records[0])]
            else:
                saved = PredictionRepository.create_many(db, records)
    except DatabaseUnavailableError:
        raise
    except SQLAlchemyError as exc:
        log_event(
            logger,
            logging.ERROR,
            "database_write_failed",
            error_type=type(exc).__name__,
            source=source,
            record_count=len(records),
        )
        raise _map_sqlalchemy_error(exc) from exc

    log_event(
        logger,
        logging.INFO,
        "prediction_history_saved",
        record_count=len(saved),
        save_input_snapshot=bool(save_input_snapshot),
        source=source,
    )
    return [PredictionHistoryItem.model_validate(item) for item in saved]


def create_prediction_record(
    db_manager: DatabaseManager,
    *,
    artifacts: ModelArtifacts,
    borrower: BorrowerInput,
    save_input_snapshot: bool = False,
    source: Literal["single", "batch"] = "single",
) -> PredictionHistoryItem:
    """Compute a single prediction with the saved pipeline and store it."""
    prediction = predict_one(artifacts, borrower)
    return persist_computed_predictions(
        db_manager,
        artifacts=artifacts,
        customers=[borrower],
        predictions=[prediction],
        save_input_snapshot=save_input_snapshot,
        source=source,
    )[0]


def create_batch_prediction_records(
    db_manager: DatabaseManager,
    *,
    artifacts: ModelArtifacts,
    customers: Sequence[BorrowerInput],
    save_input_snapshot: bool = False,
) -> BatchSavePredictionHistoryResponse:
    """Compute batch predictions and persist all records atomically."""
    predictions = predict_batch(artifacts, customers)
    saved = persist_computed_predictions(
        db_manager,
        artifacts=artifacts,
        customers=customers,
        predictions=predictions,
        save_input_snapshot=save_input_snapshot,
        source="batch",
    )
    return BatchSavePredictionHistoryResponse(
        total_saved=len(saved),
        items=saved,
    )


def list_predictions(
    db_manager: DatabaseManager,
    *,
    page: int = 1,
    page_size: int = 20,
    predicted_class: Optional[Literal[0, 1]] = None,
    source: Optional[Literal["single", "batch"]] = None,
) -> PaginatedPredictionHistoryResponse:
    """Return paginated real prediction history ordered newest-first."""
    try:
        with db_manager.session() as db:
            records, total = PredictionRepository.list_paginated(
                db,
                page=page,
                page_size=page_size,
                predicted_class=predicted_class,
                source=source,
            )
    except DatabaseUnavailableError:
        raise
    except SQLAlchemyError as exc:
        log_event(
            logger,
            logging.ERROR,
            "database_query_failed",
            error_type=type(exc).__name__,
        )
        raise _map_sqlalchemy_error(exc) from exc

    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return PaginatedPredictionHistoryResponse(
        items=[PredictionHistoryItem.model_validate(item) for item in records],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        privacy_notice=PRIVACY_NOTICE,
    )


def get_prediction(
    db_manager: DatabaseManager,
    *,
    record_id: UUID,
) -> PredictionHistoryItem:
    """Fetch a single prediction record by UUID."""
    try:
        with db_manager.session() as db:
            record = PredictionRepository.get_by_id(db, record_id)
    except DatabaseUnavailableError:
        raise
    except SQLAlchemyError as exc:
        log_event(
            logger,
            logging.ERROR,
            "database_query_failed",
            error_type=type(exc).__name__,
        )
        raise _map_sqlalchemy_error(exc) from exc

    if record is None:
        raise PredictionNotFoundError(f"Prediction record {record_id} was not found.")
    return PredictionHistoryItem.model_validate(record)


def delete_prediction(
    db_manager: DatabaseManager,
    *,
    record_id: UUID,
) -> DeletePredictionResponse:
    """Delete a saved prediction record by UUID."""
    try:
        with db_manager.session() as db:
            deleted = PredictionRepository.delete_by_id(db, record_id)
    except DatabaseUnavailableError:
        raise
    except SQLAlchemyError as exc:
        log_event(
            logger,
            logging.ERROR,
            "database_delete_failed",
            error_type=type(exc).__name__,
        )
        raise _map_sqlalchemy_error(exc) from exc

    if not deleted:
        raise PredictionNotFoundError(f"Prediction record {record_id} was not found.")

    log_event(
        logger,
        logging.INFO,
        "prediction_history_deleted",
        record_id=str(record_id),
    )
    return DeletePredictionResponse(deleted=True, id=record_id)
