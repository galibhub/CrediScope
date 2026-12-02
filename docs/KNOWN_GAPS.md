# Known Gaps and Cautions

- The current FastAPI code is a starter implementation, not yet audited or confirmed working on the Mac Mini.
- The `frontend/` directory is only a placeholder; no React application exists yet.
- Atlas connectivity is unverified until a valid MongoDB URI is supplied. Prediction history exists; model monitoring endpoints are not implemented.
- The ZIP does not include the original Colab notebook or raw dataset.
- The model probability is uncalibrated and should not be represented as a calibrated real-world default probability.
- Offline test metrics do not represent live production performance.
- SHAP values are model explanations on raw log-odds scale, not causal effects.
- No authentication, public deployment, penetration test, privacy review or regulatory review has been completed. Do not expose this app publicly as a real financial service.
- Environment versions were exported from Colab (Python 3.13.18). Validate dependency installation on Apple Silicon before changing pins; preserve compatibility with the serialized sklearn/XGBoost artifacts.
