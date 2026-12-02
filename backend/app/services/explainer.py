"""SHAP TreeExplainer service for single-record explanations."""

import numpy as np
import pandas as pd

from app.schemas.prediction import BorrowerInput, ExplanationResponse, ShapFactor
from app.services.artifacts import ModelArtifacts
from app.services.predictor import ACADEMIC_NOTICE, build_feature_dataframe


FEATURE_LABELS = {
    "payment__late_30_59_count": "30-59 day payment delays",
    "payment__late_60_89_count": "60-89 day payment delays",
    "payment__late_90_plus_count": "90+ day payment delays",
    "payment__total_late_count": "Total payment delays (derived)",
    "payment__any_late_payment": "Any payment delay flag (derived)",
    "other__credit_usage": "Unsecured credit utilization ratio",
    "other__age": "Borrower age",
    "other__debt_burden": "Debt burden ratio",
    "other__monthly_income": "Monthly income",
    "other__active_credit_accounts": "Active credit accounts",
    "other__property_loans": "Real-estate loans or lines",
    "other__dependents": "Number of dependents",
    "other__missingindicator_age": "Age missing indicator",
    "other__missingindicator_monthly_income": "Monthly income missing indicator",
    "other__missingindicator_dependents": "Dependents missing indicator",
}

CORRELATION_NOTE = (
    "SHAP values reflect model behavior on log-odds scale, not causal effects. "
    "Derived features (total_late_count, any_late_payment) overlap with individual "
    "delay-count inputs and should not be summed as independent causes."
)


class ShapComputationError(RuntimeError):
    """Raised when SHAP output does not match the expected positive-class shape."""


def _extract_positive_class_shap(values: object, feature_count: int) -> np.ndarray:
    if isinstance(values, list):
        if len(values) < 2:
            raise ShapComputationError("SHAP did not return a positive-class explanation.")
        values = values[1]

    array = np.asarray(values)
    if array.ndim == 3:
        class_index = 1 if array.shape[-1] > 1 else 0
        array = array[:, :, class_index]

    if array.ndim != 2 or array.shape[1] != feature_count:
        raise ShapComputationError("Unexpected SHAP output shape.")

    return array[0]


def explain_one(
    artifacts: ModelArtifacts,
    customer: BorrowerInput,
) -> ExplanationResponse:
    """Compute positive-class log-odds SHAP contributions for one borrower."""
    input_df = build_feature_dataframe([customer], artifacts.model_columns)

    probability = float(artifacts.pipeline.predict_proba(input_df)[0, 1])
    prediction = int(probability >= artifacts.threshold)
    prediction_label = (
        "Serious Delinquency Predicted"
        if prediction == 1
        else "Serious Delinquency Not Predicted"
    )

    processed = artifacts.preprocessor.transform(input_df)
    processed_df = pd.DataFrame(processed, columns=artifacts.feature_names)

    raw_values = artifacts.explainer.shap_values(
        processed_df,
        check_additivity=False,
    )
    contributions = _extract_positive_class_shap(
        raw_values,
        len(artifacts.feature_names),
    )

    raw_model_output = float(
        artifacts.xgb_model.predict(processed, output_margin=True)[0]
    )
    shap_sum_plus_base = float(artifacts.base_value + float(np.sum(contributions)))

    positions = np.argsort(-np.abs(contributions), kind="mergesort")
    all_factors = []
    for pos in positions:
        feature_name = artifacts.feature_names[pos]
        contribution = float(contributions[pos])
        direction = (
            "increases_default_score"
            if contribution > 0
            else "decreases_default_score"
            if contribution < 0
            else "no_material_change"
        )
        all_factors.append(
            ShapFactor(
                feature=feature_name,
                feature_label=FEATURE_LABELS.get(feature_name, feature_name),
                shap_value=contribution,
                direction=direction,
                preprocessed_value=float(processed[0, pos]),
            )
        )

    return ExplanationResponse(
        prediction=prediction,
        prediction_label=prediction_label,
        estimated_probability=probability,
        decision_threshold=artifacts.threshold,
        prediction_period=str(artifacts.config["prediction_period"]),
        calibration_status=str(
            artifacts.config.get("probability_calibration", {}).get("status", "Uncalibrated")
        ),
        base_value=artifacts.base_value,
        raw_model_output=raw_model_output,
        shap_sum_plus_base=shap_sum_plus_base,
        explanation_scale=str(
            artifacts.shap_config.get("output_scale", "Raw model output (log-odds)")
        ),
        top_factors=all_factors[:10],
        all_factors=all_factors,
        correlation_note=CORRELATION_NOTE,
        notice=ACADEMIC_NOTICE,
    )
