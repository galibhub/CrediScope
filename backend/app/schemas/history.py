"""Pydantic schemas for prediction history persistence and endpoints."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.prediction import BorrowerInput


class CreatePredictionRecordRequest(BaseModel):
    """Explicit request to run and persist a prediction record."""

    model_config = ConfigDict(extra="forbid")

    borrower: BorrowerInput
    save_input_snapshot: bool = Field(
        default=False,
        description=(
            "Explicit opt-in consent to store borrower input features. "
            "Defaults to false (opt-out)."
        ),
    )
    source: Literal["single", "batch"] = "single"


class CreateBatchPredictionRecordsRequest(BaseModel):
    """Explicit request to run and persist a batch of prediction records."""

    model_config = ConfigDict(extra="forbid")

    customers: List[BorrowerInput] = Field(min_length=1, max_length=500)
    save_input_snapshot: bool = Field(
        default=False,
        description=(
            "Explicit opt-in consent to store borrower input snapshots. "
            "Defaults to false (opt-out)."
        ),
    )


class PredictionHistoryItem(BaseModel):
    """Serialized prediction history record returned from PostgreSQL."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    predicted_class: Literal[0, 1]
    prediction_label: str
    estimated_probability: float
    decision_threshold: float
    model_name: str
    model_version: str
    calibration_status: str
    prediction_period: str
    source: Literal["single", "batch"]
    save_input_snapshot: bool
    input_snapshot: Optional[Dict[str, Any]] = None


class PaginatedPredictionHistoryResponse(BaseModel):
    """Paginated list of saved prediction history records."""

    items: List[PredictionHistoryItem]
    total: int
    page: int
    page_size: int
    total_pages: int
    privacy_notice: str


class BatchSavePredictionHistoryResponse(BaseModel):
    """Response after persisting a batch of predictions."""

    total_saved: int
    items: List[PredictionHistoryItem]


class DeletePredictionResponse(BaseModel):
    """Response after deleting a saved prediction record."""

    deleted: bool
    id: UUID
