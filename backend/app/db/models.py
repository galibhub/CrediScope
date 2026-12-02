"""SQLAlchemy ORM models for prediction history persistence."""

from datetime import datetime, timezone
from typing import Any, Dict, Optional
import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    Index,
    Integer,
    JSON,
    String,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PredictionRecord(Base):
    """Persisted prediction metadata with strictly opt-in borrower snapshot."""

    __tablename__ = "prediction_records"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )
    predicted_class: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    prediction_label: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
    )
    estimated_probability: Mapped[float] = mapped_column(
        Float(precision=53),
        nullable=False,
    )
    decision_threshold: Mapped[float] = mapped_column(
        Float(precision=53),
        nullable=False,
    )
    model_name: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
    )
    model_version: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
    )
    calibration_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="Uncalibrated",
    )
    prediction_period: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="Within 2 Years",
    )
    source: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="single",
    )
    save_input_snapshot: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
    )
    input_snapshot: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSON(none_as_null=True).with_variant(
            JSONB(none_as_null=True),
            "postgresql",
        ),
        nullable=True,
        default=None,
    )

    __table_args__ = (
        CheckConstraint(
            "predicted_class IN (0, 1)",
            name="valid_predicted_class",
        ),
        CheckConstraint(
            "estimated_probability >= 0.0 AND estimated_probability <= 1.0",
            name="valid_probability_range",
        ),
        CheckConstraint(
            "source IN ('single', 'batch')",
            name="valid_prediction_source",
        ),
        CheckConstraint(
            "(save_input_snapshot = true AND input_snapshot IS NOT NULL) "
            "OR (save_input_snapshot = false AND input_snapshot IS NULL)",
            name="opt_in_snapshot_consistency",
        ),
        Index("ix_prediction_records_created_at", "created_at"),
        Index(
            "ix_prediction_records_predicted_class_created_at",
            "predicted_class",
            "created_at",
        ),
        Index(
            "ix_prediction_records_source_created_at",
            "source",
            "created_at",
        ),
    )
