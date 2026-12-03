"""Request and response schemas aligned with DATA_AND_MODEL_CONTRACT.md."""

from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, field_validator


SPECIAL_DELAY_CODES = frozenset({96, 98})


class BorrowerInput(BaseModel):
    """Ten-field borrower input schema for inference and explanation."""

    model_config = ConfigDict(extra="forbid")

    credit_usage: float = Field(
        ge=0,
        allow_inf_nan=False,
        description="Unsecured credit utilization ratio (>= 0, uncapped).",
    )
    age: Optional[int] = Field(
        default=None,
        ge=18,
        le=120,
        description="Borrower's age in years (18-120 when supplied).",
    )
    late_30_59_count: Optional[int] = Field(
        default=None,
        ge=0,
        description="Number of 30-59 day payment delays (>= 0; 96 and 98 rejected).",
    )
    debt_burden: float = Field(
        ge=0,
        allow_inf_nan=False,
        description="Debt and financial-obligation ratio (>= 0, uncapped).",
    )
    monthly_income: Optional[float] = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
        description="Monthly income (>= 0 when supplied).",
    )
    active_credit_accounts: int = Field(
        ge=0,
        description="Number of open credit lines and loans (>= 0).",
    )
    late_90_plus_count: Optional[int] = Field(
        default=None,
        ge=0,
        description="Number of 90+ day payment delays (>= 0; 96 and 98 rejected).",
    )
    property_loans: int = Field(
        ge=0,
        description="Number of real-estate loans or lines (>= 0).",
    )
    late_60_89_count: Optional[int] = Field(
        default=None,
        ge=0,
        description="Number of 60-89 day payment delays (>= 0; 96 and 98 rejected).",
    )
    dependents: Optional[int] = Field(
        default=None,
        ge=0,
        description="Number of dependents (>= 0 when supplied).",
    )

    @field_validator("*", mode="before")
    @classmethod
    def reject_booleans(cls, value: Any) -> Any:
        """Reject boolean values so True/False are never coerced into 1/0."""
        if isinstance(value, bool):
            raise ValueError("Boolean values are not valid numeric inputs.")
        return value

    @field_validator("late_30_59_count", "late_60_89_count", "late_90_plus_count")
    @classmethod
    def reject_special_delay_codes(cls, value: Optional[int]) -> Optional[int]:
        """Reject Give Me Some Credit special missing codes 96 and 98."""
        if value is not None and value in SPECIAL_DELAY_CODES:
            raise ValueError(
                "96 and 98 are not accepted as valid delay counts. Use null for unknown values."
            )
        return value


class HomeResponse(BaseModel):
    """Service root response."""

    project: str
    status: str
    version: str


class HealthResponse(BaseModel):
    """Health check response reporting model, SHAP, and database readiness."""

    status: Literal["healthy", "degraded"]
    model_loaded: bool
    shap_loaded: bool
    artifacts_verified: bool
    mongodb_configured: bool = False
    mongodb_connected: bool = False
    mongodb_status: Literal["not_configured", "connected", "unavailable"] = "not_configured"
    detail: Optional[str] = None


class ModelInfoResponse(BaseModel):
    """Immutable model metadata and offline held-out test snapshot."""

    project: str
    model: str
    model_version: str
    target: str
    prediction_period: str
    threshold: float
    threshold_selection: Dict[str, Any]
    calibration: str
    calibration_details: Dict[str, Any]
    input_features: List[str]
    model_columns: List[str]
    dataset: Dict[str, Any]
    test_metrics: Dict[str, float]
    confusion_matrix: Dict[str, int]
    notice: str


class PredictionResponse(BaseModel):
    """Single borrower prediction response."""

    prediction: Literal[0, 1]
    prediction_label: str
    estimated_probability: float
    decision_threshold: float
    prediction_period: str
    calibration_status: str
    model_version: str
    notice: str
    prediction_id: Optional[UUID] = None
    persisted: bool = False
    input_snapshot_saved: bool = False
    persistence_warning: Optional[str] = None
    batch_id: Optional[UUID] = None
    original_row_number: Optional[int] = None
    shap_explanation_saved: bool = False


class BatchPredictionResponse(BaseModel):
    """Batch prediction response."""

    total_customers: int
    results: List[PredictionResponse]
    batch_id: Optional[UUID] = None


class ShapFactor(BaseModel):
    """Single preprocessed feature contribution to raw model score."""

    feature: str
    feature_label: str
    shap_value: float
    direction: Literal[
        "increases_default_score",
        "decreases_default_score",
        "no_material_change",
    ]
    preprocessed_value: float


class ExplanationResponse(BaseModel):
    """Single-record SHAP explanation response."""

    prediction: Literal[0, 1]
    prediction_label: str
    estimated_probability: float
    decision_threshold: float
    prediction_period: str
    calibration_status: str
    base_value: float
    raw_model_output: float
    shap_sum_plus_base: float
    explanation_scale: str
    top_factors: List[ShapFactor]
    all_factors: List[ShapFactor]
    correlation_note: str
    notice: str
