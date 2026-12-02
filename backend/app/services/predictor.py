"""Feature preparation and model prediction service."""

from typing import List, Sequence

import numpy as np
import pandas as pd

from app.schemas.prediction import BorrowerInput, PredictionResponse
from app.services.artifacts import ModelArtifacts


ACADEMIC_NOTICE = (
    "Academic prediction only. Uncalibrated estimate within a two-year horizon; "
    "not a guaranteed outcome or real loan approval decision."
)


def build_feature_dataframe(
    customers: Sequence[BorrowerInput],
    model_columns: Sequence[str],
) -> pd.DataFrame:
    """Build exact pipeline input DataFrame without altering missing values."""
    rows = []
    for customer in customers:
        raw = customer.model_dump()
        late_values = (
            raw["late_30_59_count"],
            raw["late_60_89_count"],
            raw["late_90_plus_count"],
        )

        if all(value is not None for value in late_values):
            total_late_count = sum(late_values)
            any_late_payment = int(any(value > 0 for value in late_values))
        else:
            total_late_count = np.nan
            any_late_payment = np.nan

        row = {
            key: (np.nan if value is None else value)
            for key, value in raw.items()
        }
        row["total_late_count"] = total_late_count
        row["any_late_payment"] = any_late_payment
        # Required in saved dataframe schema; dropped by final preprocessor.
        row["delay_code_96"] = 0
        row["delay_code_98"] = 0
        rows.append(row)

    return pd.DataFrame(rows, columns=list(model_columns))


def format_prediction(
    probability: float,
    artifacts: ModelArtifacts,
) -> PredictionResponse:
    """Format a single prediction response against the immutable threshold."""
    prediction = int(probability >= artifacts.threshold)
    label = (
        "Serious Delinquency Predicted"
        if prediction == 1
        else "Serious Delinquency Not Predicted"
    )
    return PredictionResponse(
        prediction=prediction,
        prediction_label=label,
        estimated_probability=probability,
        decision_threshold=artifacts.threshold,
        prediction_period=str(artifacts.config["prediction_period"]),
        calibration_status=str(
            artifacts.config.get("probability_calibration", {}).get("status", "Uncalibrated")
        ),
        model_version=str(artifacts.config["model_version"]),
        notice=ACADEMIC_NOTICE,
    )


def predict_batch(
    artifacts: ModelArtifacts,
    customers: Sequence[BorrowerInput],
) -> List[PredictionResponse]:
    """Run batch inference using the saved sklearn + XGBoost pipeline."""
    input_df = build_feature_dataframe(customers, artifacts.model_columns)
    probabilities = artifacts.pipeline.predict_proba(input_df)[:, 1]
    return [
        format_prediction(float(prob), artifacts)
        for prob in probabilities
    ]


def predict_one(
    artifacts: ModelArtifacts,
    customer: BorrowerInput,
) -> PredictionResponse:
    """Run single-record inference using the saved pipeline."""
    return predict_batch(artifacts, [customer])[0]
