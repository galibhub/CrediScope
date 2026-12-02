"""HTTP endpoints for prediction history persistence, listing, and deletion."""

import logging
from datetime import datetime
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
    PredictionStatsResponse,
    BatchRunDetail,
    PaginatedBatchRunsResponse,
    DeleteBatchPredictionResponse,
)
from app.services.artifacts import ModelArtifacts
from app.services.history_service import (
    PersistenceOperationError,
    PredictionNotFoundError,
    create_batch_prediction_records,
    create_prediction_record,
    delete_prediction,
    get_prediction,
    get_prediction_stats,
    list_predictions,
    list_batch_runs,
    get_batch_run,
    delete_batch_run,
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
async def save_prediction_record(
    payload: CreatePredictionRecordRequest,
    request: Request,
) -> PredictionHistoryItem:
    """Compute a prediction and persist metadata (and opt-in snapshot) to MongoDB."""
    db_manager = _get_db_manager(request)
    artifacts = _get_artifacts(request)

    try:
        return await create_prediction_record(
            db_manager,
            artifacts=artifacts,
            borrower=payload.borrower,
            save_input_snapshot=payload.save_input_snapshot,
            save_shap_explanation=payload.save_shap_explanation,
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
async def save_batch_prediction_records(
    payload: CreateBatchPredictionRecordsRequest,
    request: Request,
) -> BatchSavePredictionHistoryResponse:
    """Compute batch predictions and persist metadata (and opt-in snapshots)."""
    db_manager = _get_db_manager(request)
    artifacts = _get_artifacts(request)

    try:
        return await create_batch_prediction_records(
            db_manager,
            artifacts=artifacts,
            customers=payload.customers,
            save_input_snapshot=payload.save_input_snapshot,
            save_shap_explanation=payload.save_shap_explanation,
            original_row_numbers=payload.original_row_numbers,
            submitted_rows=payload.submitted_rows,
            invalid_rows=payload.invalid_rows,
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
async def get_prediction_history(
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
    search: Optional[str] = Query(default=None, min_length=1, max_length=128),
    created_from: Optional[datetime] = Query(default=None),
    created_to: Optional[datetime] = Query(default=None),
) -> PaginatedPredictionHistoryResponse:
    """List real saved prediction history ordered newest-first."""
    if created_from is not None and created_to is not None and created_from > created_to:
        raise HTTPException(status_code=422, detail="created_from must be earlier than or equal to created_to.")
    db_manager = _get_db_manager(request)
    try:
        return await list_predictions(
            db_manager,
            page=page,
            page_size=page_size,
            predicted_class=predicted_class,
            source=source,
            search=search,
            created_from=created_from,
            created_to=created_to,
        )
    except DatabaseUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@history_router.get(
    "/stats",
    response_model=PredictionStatsResponse,
)
async def get_prediction_statistics(
    request: Request,
    date_range: Literal["7d", "30d", "all"] = Query(
        default="30d", alias="range", description="Saved history window: rolling 7 days, 30 days, or all records."
    ),
) -> PredictionStatsResponse:
    """Aggregate saved prediction metadata in MongoDB; input snapshots are excluded."""
    db_manager = _get_db_manager(request)
    try:
        return await get_prediction_stats(db_manager, date_range=date_range)
    except DatabaseUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@history_router.get("/batches", response_model=PaginatedBatchRunsResponse)
async def get_batch_history(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, min_length=1, max_length=128),
    created_from: Optional[datetime] = Query(default=None),
    created_to: Optional[datetime] = Query(default=None),
) -> PaginatedBatchRunsResponse:
    if created_from is not None and created_to is not None and created_from > created_to:
        raise HTTPException(status_code=422, detail="created_from must be earlier than or equal to created_to.")
    try:
        return await list_batch_runs(
            _get_db_manager(request), page=page, page_size=page_size,
            search=search, created_from=created_from, created_to=created_to)
    except DatabaseUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@history_router.get("/batches/{batch_id}", response_model=BatchRunDetail)
async def get_batch_history_detail(batch_id: UUID, request: Request) -> BatchRunDetail:
    try:
        return await get_batch_run(_get_db_manager(request), batch_id=batch_id)
    except PredictionNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except DatabaseUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@history_router.delete("/batches/{batch_id}", status_code=200)
async def delete_batch_history(batch_id: UUID, request: Request) -> DeleteBatchPredictionResponse:
    try:
        return await delete_batch_run(_get_db_manager(request), batch_id=batch_id)
    except PredictionNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except DatabaseUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except PersistenceOperationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@history_router.get(
    "/{prediction_id}",
    response_model=PredictionHistoryItem,
)
async def get_prediction_record(
    prediction_id: UUID,
    request: Request,
) -> PredictionHistoryItem:
    """Fetch a single saved prediction record by UUID."""
    db_manager = _get_db_manager(request)
    try:
        return await get_prediction(db_manager, record_id=prediction_id)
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
async def delete_prediction_record(
    prediction_id: UUID,
    request: Request,
) -> DeletePredictionResponse:
    """Delete a saved prediction record by UUID."""
    db_manager = _get_db_manager(request)
    try:
        return await delete_prediction(db_manager, record_id=prediction_id)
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
