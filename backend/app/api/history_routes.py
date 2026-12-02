"""HTTP endpoints for prediction history persistence, listing, and deletion."""

import logging
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request, status

from app.core.logging import log_event
from app.db.session import DatabaseManager, DatabaseUnavailableError
from app.schemas.history import (
    BatchSavePredictionHistoryResponse,
    CreateBatchPredictionRecordsRequest,
    CreatePredictionRecordRequest,
    DeletePredictionResponse,
    PaginatedPredictionHistoryResponse,
    PredictionHistoryItem,
)
from app.services.artifacts import ModelArtifacts
from app.services.history_service import (
    PersistenceOperationError,
    PredictionNotFoundError,
    create_batch_prediction_records,
    create_prediction_record,
    delete_prediction,
    get_prediction,
    list_predictions,
)


logger = logging.getLogger("crediscope")
history_router = APIRouter(prefix="/predictions", tags=["Prediction History"])


def _get_db_manager(request: Request) -> DatabaseManager:
    db_manager = getattr(request.app.state, "db_manager", None)
    if db_manager is None or not db_manager.is_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Prediction history database is not configured.",
        )
    return db_manager


def _get_artifacts(request: Request) -> ModelArtifacts:
    registry = getattr(request.app.state, "registry", None)
    if registry is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Model artifact registry is not initialized.",
        )
    try:
        return registry.get()
    except Exception as exc:
        log_event(
            logger,
            logging.ERROR,
            "artifact_load_failed",
            error_type=type(exc).__name__,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Model or SHAP artifacts could not be loaded.",
        ) from exc


@history_router.post(
    "",
    response_model=PredictionHistoryItem,
    status_code=status.HTTP_201_CREATED,
)
def save_prediction_record(
    payload: CreatePredictionRecordRequest,
    request: Request,
) -> PredictionHistoryItem:
    """Compute a prediction and persist metadata (and opt-in snapshot) to PostgreSQL."""
    db_manager = _get_db_manager(request)
    artifacts = _get_artifacts(request)

    try:
        return create_prediction_record(
            db_manager,
            artifacts=artifacts,
            borrower=payload.borrower,
            save_input_snapshot=payload.save_input_snapshot,
            source=payload.source,
        )
    except DatabaseUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except PersistenceOperationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@history_router.post(
    "/batch",
    response_model=BatchSavePredictionHistoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def save_batch_prediction_records(
    payload: CreateBatchPredictionRecordsRequest,
    request: Request,
) -> BatchSavePredictionHistoryResponse:
    """Compute batch predictions and persist metadata (and opt-in snapshots)."""
    db_manager = _get_db_manager(request)
    artifacts = _get_artifacts(request)

    try:
        return create_batch_prediction_records(
            db_manager,
            artifacts=artifacts,
            customers=payload.customers,
            save_input_snapshot=payload.save_input_snapshot,
        )
    except DatabaseUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except PersistenceOperationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@history_router.get(
    "",
    response_model=PaginatedPredictionHistoryResponse,
)
def get_prediction_history(
    request: Request,
    page: int = Query(default=1, ge=1, description="1-based page number."),
    page_size: int = Query(
        default=20,
        ge=1,
        le=100,
        description="Number of records per page (1-100).",
    ),
    predicted_class: Optional[int] = Query(
        default=None,
        ge=0,
        le=1,
        description="Optional filter by predicted class (0 or 1).",
    ),
    source: Optional[Literal["single", "batch"]] = Query(
        default=None,
        description="Optional filter by prediction source ('single' or 'batch').",
    ),
) -> PaginatedPredictionHistoryResponse:
    """List real saved prediction history ordered newest-first."""
    db_manager = _get_db_manager(request)
    try:
        return list_predictions(
            db_manager,
            page=page,
            page_size=page_size,
            predicted_class=predicted_class,
            source=source,
        )
    except DatabaseUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except PersistenceOperationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@history_router.get(
    "/{prediction_id}",
    response_model=PredictionHistoryItem,
)
def get_prediction_record(
    prediction_id: UUID,
    request: Request,
) -> PredictionHistoryItem:
    """Fetch a single saved prediction record by UUID."""
    db_manager = _get_db_manager(request)
    try:
        return get_prediction(db_manager, record_id=prediction_id)
    except PredictionNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except DatabaseUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except PersistenceOperationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@history_router.delete(
    "/{prediction_id}",
    response_model=DeletePredictionResponse,
)
def delete_prediction_record(
    prediction_id: UUID,
    request: Request,
) -> DeletePredictionResponse:
    """Delete a saved prediction record by UUID."""
    db_manager = _get_db_manager(request)
    try:
        return delete_prediction(db_manager, record_id=prediction_id)
    except PredictionNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except DatabaseUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except PersistenceOperationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc
