"""Create prediction_records table for real prediction history.

Revision ID: 20261202_0001
Revises:
Create Date: 2026-12-02 14:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = "20261202_0001"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "prediction_records",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("predicted_class", sa.Integer(), nullable=False),
        sa.Column("prediction_label", sa.String(length=64), nullable=False),
        sa.Column("estimated_probability", sa.Float(precision=53), nullable=False),
        sa.Column("decision_threshold", sa.Float(precision=53), nullable=False),
        sa.Column("model_name", sa.String(length=64), nullable=False),
        sa.Column("model_version", sa.String(length=32), nullable=False),
        sa.Column("calibration_status", sa.String(length=32), nullable=False),
        sa.Column("prediction_period", sa.String(length=32), nullable=False),
        sa.Column("source", sa.String(length=32), nullable=False),
        sa.Column("save_input_snapshot", sa.Boolean(), nullable=False),
        sa.Column(
            "input_snapshot",
            sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"),
            nullable=True,
        ),
        sa.CheckConstraint(
            "predicted_class IN (0, 1)",
            name=op.f("ck_prediction_records_valid_predicted_class"),
        ),
        sa.CheckConstraint(
            "estimated_probability >= 0.0 AND estimated_probability <= 1.0",
            name=op.f("ck_prediction_records_valid_probability_range"),
        ),
        sa.CheckConstraint(
            "source IN ('single', 'batch')",
            name=op.f("ck_prediction_records_valid_prediction_source"),
        ),
        sa.CheckConstraint(
            "(save_input_snapshot = true AND input_snapshot IS NOT NULL) "
            "OR (save_input_snapshot = false AND input_snapshot IS NULL)",
            name=op.f("ck_prediction_records_opt_in_snapshot_consistency"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_prediction_records")),
    )
    op.create_index(
        "ix_prediction_records_created_at",
        "prediction_records",
        ["created_at"],
        unique=False,
    )
    op.create_index(
        "ix_prediction_records_predicted_class_created_at",
        "prediction_records",
        ["predicted_class", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_prediction_records_source_created_at",
        "prediction_records",
        ["source", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_prediction_records_source_created_at", table_name="prediction_records")
    op.drop_index(
        "ix_prediction_records_predicted_class_created_at",
        table_name="prediction_records",
    )
    op.drop_index("ix_prediction_records_created_at", table_name="prediction_records")
    op.drop_table("prediction_records")
