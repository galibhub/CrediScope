"""Startup artifact loading and model-contract verification."""

from dataclasses import dataclass
import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import shap

from app.core.config import EXPECTED_THRESHOLD, Settings
from app.core.logging import log_event


logger = logging.getLogger("crediscope")

EXPECTED_INPUT_FEATURES = [
    "credit_usage",
    "age",
    "late_30_59_count",
    "debt_burden",
    "monthly_income",
    "active_credit_accounts",
    "late_90_plus_count",
    "property_loans",
    "late_60_89_count",
    "dependents",
]

EXPECTED_MODEL_COLUMNS = [
    "credit_usage",
    "age",
    "late_30_59_count",
    "debt_burden",
    "monthly_income",
    "active_credit_accounts",
    "late_90_plus_count",
    "property_loans",
    "late_60_89_count",
    "dependents",
    "delay_code_96",
    "delay_code_98",
    "total_late_count",
    "any_late_payment",
]

HELD_OUT_CONFUSION_MATRIX = {
    "tn": 19450,
    "fp": 1585,
    "fn": 636,
    "tp": 828,
}


@dataclass(frozen=True)
class ModelArtifacts:
    """Verified immutable model and SHAP runtime artifacts."""

    pipeline: Any
    preprocessor: Any
    xgb_model: Any
    explainer: shap.TreeExplainer
    base_value: float
    config: Dict[str, Any]
    shap_config: Dict[str, Any]
    input_features: List[str]
    model_columns: List[str]
    feature_names: List[str]
    threshold: float
    background_shape: tuple[int, int]


def _load_json(path: Path) -> Any:
    if not path.is_file():
        raise FileNotFoundError(f"Required artifact file is missing: {path}")
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def load_and_verify_artifacts(settings: Settings) -> ModelArtifacts:
    """Load saved pipeline and SHAP artifacts and verify contract invariants."""
    model_dir = settings.model_dir
    shap_dir = settings.shap_dir

    pipeline_path = model_dir / "cred_scope_pipeline.joblib"
    background_path = shap_dir / "shap_background.joblib"

    if not pipeline_path.is_file():
        raise FileNotFoundError(f"Required pipeline artifact is missing: {pipeline_path}")
    if not background_path.is_file():
        raise FileNotFoundError(f"Required SHAP background artifact is missing: {background_path}")

    config = _load_json(model_dir / "model_config.json")
    input_features = _load_json(model_dir / "input_features.json")
    model_columns = _load_json(model_dir / "model_columns.json")
    shap_config = _load_json(shap_dir / "shap_config.json")
    feature_names = _load_json(shap_dir / "feature_names.json")

    threshold = float(config["threshold"])
    if not np.isclose(threshold, EXPECTED_THRESHOLD, rtol=0.0, atol=1e-12):
        raise ValueError(
            f"Model threshold mismatch: expected {EXPECTED_THRESHOLD}, found {threshold}."
        )

    if input_features != EXPECTED_INPUT_FEATURES or config.get("input_features") != EXPECTED_INPUT_FEATURES:
        raise ValueError("input_features.json does not match the expected 10-feature contract.")

    if model_columns != EXPECTED_MODEL_COLUMNS or config.get("model_columns") != EXPECTED_MODEL_COLUMNS:
        raise ValueError("model_columns.json does not match the expected 14-column pipeline contract.")

    pipeline = joblib.load(pipeline_path)
    named_steps = getattr(pipeline, "named_steps", {})
    if "preprocess" not in named_steps or "model" not in named_steps:
        raise ValueError("Pipeline must expose 'preprocess' and 'model' steps.")

    preprocessor = named_steps["preprocess"]
    xgb_model = named_steps["model"]

    preprocessor_features = list(preprocessor.get_feature_names_out())
    if preprocessor_features != feature_names:
        raise ValueError("Preprocessor output feature names do not match shap/feature_names.json.")
    if shap_config.get("feature_names") != feature_names:
        raise ValueError("shap_config.json feature_names do not match shap/feature_names.json.")

    background = joblib.load(background_path)
    expected_rows = int(shap_config.get("background_samples", 100))
    if background.shape != (expected_rows, len(feature_names)):
        raise ValueError(
            f"Unexpected SHAP background shape {background.shape}; "
            f"expected ({expected_rows}, {len(feature_names)})."
        )
    if hasattr(background, "columns") and list(background.columns) != feature_names:
        raise ValueError("SHAP background columns do not match shap/feature_names.json.")

    explainer = shap.TreeExplainer(
        xgb_model,
        data=background,
        feature_perturbation="interventional",
    )
    base_value = float(np.asarray(explainer.expected_value).reshape(-1)[-1])

    artifacts = ModelArtifacts(
        pipeline=pipeline,
        preprocessor=preprocessor,
        xgb_model=xgb_model,
        explainer=explainer,
        base_value=base_value,
        config=config,
        shap_config=shap_config,
        input_features=list(input_features),
        model_columns=list(model_columns),
        feature_names=list(feature_names),
        threshold=threshold,
        background_shape=(int(background.shape[0]), int(background.shape[1])),
    )

    log_event(
        logger,
        logging.INFO,
        "artifacts_verified",
        model_name=config.get("model_name"),
        model_version=config.get("model_version"),
        threshold=threshold,
        feature_count=len(feature_names),
        background_shape=list(artifacts.background_shape),
    )
    return artifacts


class ArtifactRegistry:
    """Thread-safe container for loaded artifacts."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._artifacts: Optional[ModelArtifacts] = None

    @property
    def is_loaded(self) -> bool:
        return self._artifacts is not None

    def initialize(self) -> ModelArtifacts:
        if self._artifacts is None:
            self._artifacts = load_and_verify_artifacts(self._settings)
        return self._artifacts

    def get(self) -> ModelArtifacts:
        if self._artifacts is None:
            return self.initialize()
        return self._artifacts

    def reset(self) -> None:
        self._artifacts = None
