"""Pydantic schemas for prediction history persistence and endpoints."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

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
    save_shap_explanation: bool = Field(default=False, description="Explicit opt-in to retain individual SHAP values for later history viewing.")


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
    save_shap_explanation: bool = Field(default=False, description="Explicit opt-in to retain individual SHAP values for later history viewing.")
    original_row_numbers: Optional[List[int]] = None
    submitted_rows: Optional[int] = Field(default=None, ge=1, le=500)
    invalid_rows: int = Field(default=0, ge=0, le=500)

    @field_validator("original_row_numbers")
    @classmethod
    def validate_original_rows(cls, value: Optional[List[int]]) -> Optional[List[int]]:
        if value is not None and (any(row < 1 for row in value) or len(set(value)) != len(value)):
            raise ValueError("Original row numbers must be unique positive integers.")
        return value

    @model_validator(mode="after")
    def validate_batch_counts(self) -> "CreateBatchPredictionRecordsRequest":
        if self.original_row_numbers is not None and len(self.original_row_numbers) != len(self.customers):
            raise ValueError("Original row number count must match the number of customers.")
        if self.submitted_rows is not None and self.submitted_rows != len(self.customers) + self.invalid_rows:
            raise ValueError("Submitted rows must equal valid customers plus invalid rows.")
        return self


class PredictionHistoryItem(BaseModel):
    """Serialized prediction history record returned from MongoDB."""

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
    source: Literal["single", "batch"] = "single"
    save_input_snapshot: bool = False
    input_snapshot: Optional[Dict[str, Any]] = None
    batch_id: Optional[UUID] = None
    original_row_number: Optional[int] = None
    save_shap_explanation: bool = False
    individual_shap: Optional[Dict[str, Any]] = None


class PredictionHistorySummary(BaseModel):
    """History row without sensitive snapshot or large SHAP payloads."""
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
    source: Literal["single", "batch"] = "single"
    save_input_snapshot: bool = False
    save_shap_explanation: bool = False
    batch_id: Optional[UUID] = None
    original_row_number: Optional[int] = None


class PaginatedPredictionHistoryResponse(BaseModel):
    """Paginated list of saved prediction history records."""

    items: List[PredictionHistorySummary]
    total: int
    page: int
    page_size: int
    total_pages: int
    privacy_notice: str


class BatchSavePredictionHistoryResponse(BaseModel):
    """Response after persisting a batch of predictions."""

    total_saved: int
    items: List[PredictionHistoryItem]
    batch_id: Optional[UUID] = None


class BatchRunSummary(BaseModel):
    batch_id: UUID
    created_at: datetime
    total_rows_submitted: int
    valid_predictions: int
    invalid_rows: int
    class_0_count: int
    class_1_count: int
    positive_prediction_rate: float
    model_name: str
    model_version: str


class PaginatedBatchRunsResponse(BaseModel):
    items: List[BatchRunSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class BatchRunDetail(BatchRunSummary):
    predictions: List[PredictionHistorySummary]


class DeleteBatchPredictionResponse(BaseModel):
    deleted: bool
    batch_id: UUID
    deleted_predictions: int


class DeletePredictionResponse(BaseModel):
    """Response after deleting a saved prediction record."""

    deleted: bool
    id: UUID


class DailyPredictionCount(BaseModel):
    """Saved prediction counts for a UTC calendar day."""

    date: str = Field(description="UTC calendar date in YYYY-MM-DD format.")
    total_predictions: int
    serious_delinquency_predicted: int
    not_predicted: int


class PredictionSourceCounts(BaseModel):
    """Saved record counts by request source."""

    single: int
    batch: int


class ProbabilityBucket(BaseModel):
    """Estimated-probability histogram bucket."""

    lower_bound: float
    upper_bound: float
    count: int


class PredictionStatsResponse(BaseModel):
    """Aggregated MongoDB history statistics; excludes input snapshots."""

    date_range: Literal["7d", "30d", "all"]
    generated_at: datetime
    total_predictions: int
    serious_delinquency_predicted: int
    not_predicted: int
    positive_prediction_rate: float = Field(ge=0, le=1)
    daily_prediction_counts: List[DailyPredictionCount]
    prediction_source_counts: PredictionSourceCounts
    probability_distribution: List[ProbabilityBucket]
