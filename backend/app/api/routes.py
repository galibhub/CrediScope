"""HTTP endpoints for health, model metadata, prediction, batch, and SHAP explanation."""

import logging
from typing import Annotated, List

from fastapi import APIRouter, Body, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.logging import log_event
from app.db.session import DatabaseUnavailableError
from app.schemas.prediction import (
    BatchPredictionResponse,
    BorrowerInput,
    ExplanationResponse,
    HealthResponse,
    HomeResponse,
    ModelInfoResponse,
    PredictionResponse,
)
from app.services.artifacts import HELD_OUT_CONFUSION_MATRIX, ModelArtifacts
from app.services.explainer import ShapComputationError, explain_one
from app.services.history_service import (
    PersistenceOperationError,
    persist_computed_predictions,
)
from app.services.predictor import predict_batch as run_batch_prediction
from app.services.predictor import predict_one as run_single_prediction


logger = logging.getLogger("crediscope")
router = APIRouter()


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


@router.get("/", response_model=HomeResponse, tags=["Service"])
def home() -> HomeResponse:
    """Basic service identification endpoint."""
    return HomeResponse(
        project="CrediScope",
        status="running",
        version=settings.app_version,
    )


@router.get("/health", response_model=HealthResponse, tags=["Service"])
async def health(request: Request) -> HealthResponse | JSONResponse:
    """Report model pipeline and SHAP explainer readiness."""
    registry = getattr(request.app.state, "registry", None)
    if registry is None:
        payload = HealthResponse(
            status="degraded",
            model_loaded=False,
            shap_loaded=False,
            artifacts_verified=False,
            detail="Artifact registry is not configured.",
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(),
        )

    try:
        artifacts = registry.get()
    except Exception as exc:
        payload = HealthResponse(
            status="degraded",
            model_loaded=False,
            shap_loaded=False,
            artifacts_verified=False,
            detail=f"Artifact verification failed: {type(exc).__name__}",
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(),
        )

    db_manager = getattr(request.app.state, "db_manager", None)
    if db_manager is None:
        db_configured, db_connected, db_error = False, False, None
    else:
        db_configured, db_connected, db_error = await db_manager.check_connection()

    if not db_configured:
        payload = HealthResponse(
            status="degraded",
            model_loaded=artifacts.pipeline is not None,
            shap_loaded=artifacts.explainer is not None,
            artifacts_verified=True,
            mongodb_configured=False,
            mongodb_connected=False,
            mongodb_status="not_configured",
            detail="MongoDB is not configured; prediction endpoints remain available, but history is unavailable.",
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(),
        )

    if not db_connected:
        payload = HealthResponse(
            status="degraded",
            model_loaded=artifacts.pipeline is not None,
            shap_loaded=artifacts.explainer is not None,
            artifacts_verified=True,
            mongodb_configured=True,
            mongodb_connected=False,
            mongodb_status="unavailable",
            detail=f"MongoDB unreachable ({db_error or 'connection_failed'}); prediction endpoints remain available.",
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(),
        )

    return HealthResponse(
        status="healthy",
        model_loaded=artifacts.pipeline is not None,
        shap_loaded=artifacts.explainer is not None,
        artifacts_verified=True,
        mongodb_configured=db_configured,
        mongodb_connected=db_connected,
        mongodb_status="connected",
    )


@router.get("/health/live", tags=["Service"])
async def liveness() -> dict[str, str]:
    """Confirm the API process is serving requests without checking dependencies."""
    return {"status": "alive"}


@router.get("/health/ready", response_model=HealthResponse, tags=["Service"])
async def readiness(request: Request) -> HealthResponse | JSONResponse:
    """Report whether model, SHAP, and history storage are ready together."""
    return await health(request)


@router.get("/model-info", response_model=ModelInfoResponse, tags=["Model"])
def model_info(request: Request) -> ModelInfoResponse:
    """Return immutable model configuration and held-out offline test snapshot."""
    artifacts = _get_artifacts(request)
    cfg = artifacts.config
    calibration = cfg.get("probability_calibration", {})

    return ModelInfoResponse(
        project=str(cfg["project_name"]),
        model=str(cfg["model_name"]),
        model_version=str(cfg["model_version"]),
        target=str(cfg["target"]),
        prediction_period=str(cfg["prediction_period"]),
        threshold=artifacts.threshold,
        threshold_selection=dict(cfg["threshold_selection"]),
        calibration=str(calibration.get("status", "Uncalibrated")),
        calibration_details=dict(calibration),
        input_features=artifacts.input_features,
        model_columns=artifacts.model_columns,
        dataset=dict(cfg["dataset"]),
        test_metrics=dict(cfg["final_test_metrics"]),
        confusion_matrix=dict(HELD_OUT_CONFUSION_MATRIX),
        notice=(
            "Academic research prototype. Uncalibrated estimates within two years; "
            "offline test metrics (n=22,499) are not live production performance."
        ),
    )


@router.post("/predict", response_model=PredictionResponse, tags=["Prediction"])
async def predict(
    customer: BorrowerInput,
    request: Request,
    persist: bool = Query(
        default=False,
        description="When true, attempts to save prediction metadata to MongoDB.",
    ),
    save_input_snapshot: bool = Query(
        default=False,
        description=(
            "Explicit opt-in consent to store borrower input snapshot when persist=true. "
            "Defaults to false (opt-out)."
        ),
    ),
    save_shap_explanation: bool = Query(default=False, description="Explicit consent to store the individual SHAP explanation when history is enabled."),
) -> PredictionResponse:
    """Estimate serious delinquency within two years for one borrower."""
    artifacts = _get_artifacts(request)
    result = run_single_prediction(artifacts, customer)

    if persist:
        db_manager = getattr(request.app.state, "db_manager", None)
        if db_manager is None or not db_manager.is_configured:
            result = result.model_copy(
                update={
                    "persisted": False,
                    "input_snapshot_saved": False,
                    "persistence_warning": "Database is not configured; prediction computed without saving to history.",
                }
            )
        else:
            try:
                saved = (await persist_computed_predictions(
                    db_manager,
                    artifacts=artifacts,
                    customers=[customer],
                    predictions=[result],
                    save_input_snapshot=save_input_snapshot,
                    save_shap_explanation=save_shap_explanation,
                    source="single",
                ))[0]
                result = result.model_copy(
                    update={
                        "prediction_id": saved.id,
                        "persisted": True,
                        "input_snapshot_saved": saved.save_input_snapshot,
                        "shap_explanation_saved": saved.save_shap_explanation,
                    }
                )
            except (DatabaseUnavailableError, PersistenceOperationError) as exc:
                log_event(
                    logger,
                    logging.WARNING,
                    "predict_persistence_skipped",
                    error_type=type(exc).__name__,
                )
                result = result.model_copy(
                    update={
                        "persisted": False,
                        "input_snapshot_saved": False,
                        "persistence_warning": "Database unavailable; prediction computed without saving to history.",
                    }
                )

    log_event(
        logger,
        logging.INFO,
        "prediction_completed",
        prediction=result.prediction,
        persisted=result.persisted,
    )
    return result


@router.post(
    "/predict/batch",
    response_model=BatchPredictionResponse,
    tags=["Prediction"],
)
async def predict_batch(
    request: Request,
    customers: Annotated[
        List[BorrowerInput],
        Body(
            min_length=1,
            max_length=500,
            description="List of 1 to 500 validated borrower records.",
        ),
    ],
    persist: bool = Query(
        default=False,
        description="When true, attempts to save prediction metadata to MongoDB.",
    ),
    save_input_snapshot: bool = Query(
        default=False,
        description=(
            "Explicit opt-in consent to store borrower input snapshots when persist=true. "
            "Defaults to false (opt-out)."
        ),
    ),
    save_shap_explanation: bool = Query(default=False, description="Explicit consent to store individual SHAP explanations when history is enabled."),
    original_row_numbers: List[int] = Query(default=[]),
    submitted_rows: int | None = Query(default=None, ge=1, le=500),
    invalid_rows: int = Query(default=0, ge=0, le=500),
) -> BatchPredictionResponse:
    """Run validated batch inference for up to 500 borrower records."""
    if len(customers) > settings.max_batch_size:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Batch size must not exceed {settings.max_batch_size}.",
        )

    artifacts = _get_artifacts(request)
    results = run_batch_prediction(artifacts, customers)
    if original_row_numbers and (
        len(original_row_numbers) != len(customers)
        or any(row < 1 for row in original_row_numbers)
        or len(set(original_row_numbers)) != len(original_row_numbers)
    ):
        raise HTTPException(status_code=422, detail="original_row_numbers must be unique positive values matching the valid predictions.")
    if submitted_rows is not None and submitted_rows != len(customers) + invalid_rows:
        raise HTTPException(status_code=422, detail="submitted_rows must equal valid predictions plus invalid_rows.")
    source_rows = original_row_numbers or list(range(1, len(customers) + 1))
    batch_id = None

    if persist:
        db_manager = getattr(request.app.state, "db_manager", None)
        if db_manager is None or not db_manager.is_configured:
            results = [
                item.model_copy(
                    update={
                        "persisted": False,
                        "input_snapshot_saved": False,
                        "persistence_warning": "Database is not configured; prediction computed without saving to history.",
                    }
                )
                for item in results
            ]
        else:
            try:
                saved_items = await persist_computed_predictions(
                    db_manager,
                    artifacts=artifacts,
                    customers=customers,
                    predictions=results,
                    save_input_snapshot=save_input_snapshot,
                    source="batch",
                    save_shap_explanation=save_shap_explanation,
                    original_row_numbers=source_rows,
                    submitted_rows=submitted_rows if submitted_rows is not None else len(customers),
                    invalid_rows=invalid_rows,
                )
                batch_id = saved_items[0].batch_id if saved_items else None
                results = [
                    item.model_copy(
                        update={
                            "prediction_id": saved.id,
                            "persisted": True,
                            "input_snapshot_saved": saved.save_input_snapshot,
                            "shap_explanation_saved": saved.save_shap_explanation,
                            "batch_id": saved.batch_id,
                            "original_row_number": saved.original_row_number,
                        }
                    )
                    for item, saved in zip(results, saved_items)
                ]
            except (DatabaseUnavailableError, PersistenceOperationError) as exc:
                log_event(
                    logger,
                    logging.WARNING,
                    "batch_persistence_skipped",
                    error_type=type(exc).__name__,
                    batch_size=len(results),
                )
                results = [
                    item.model_copy(
                        update={
                            "persisted": False,
                            "input_snapshot_saved": False,
                            "persistence_warning": "Database unavailable; prediction computed without saving to history.",
                        }
                    )
                    for item in results
                ]

    log_event(
        logger,
        logging.INFO,
        "batch_prediction_completed",
        batch_size=len(results),
        predicted_positive_count=sum(item.prediction for item in results),
    )
    return BatchPredictionResponse(
        total_customers=len(results),
        results=results,
        batch_id=batch_id,
    )


@router.post("/explain", response_model=ExplanationResponse, tags=["Explainability"])
def explain_customer(
    customer: BorrowerInput,
    request: Request,
) -> ExplanationResponse:
    """Compute positive-class SHAP feature contributions on raw log-odds scale."""
    artifacts = _get_artifacts(request)
    try:
        explanation = explain_one(artifacts, customer)
    except ShapComputationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc

    log_event(
        logger,
        logging.INFO,
        "explanation_completed",
        prediction=explanation.prediction,
        factor_count=len(explanation.all_factors),
    )
    return explanation
