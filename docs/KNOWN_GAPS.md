# Known Gaps and Cautions

- The application has a full local FastAPI and React implementation with automated regression coverage; Docker runtime behavior is still unverified because Docker is unavailable in this workspace.
- MongoDB Atlas connectivity, indexes, CRUD, and aggregation were live-verified on 2026-12-02. Live records remain subject to explicit consent; live model-performance monitoring against ground truth is not implemented.
- The ZIP does not include the original Colab notebook or raw dataset.
- The model probability is uncalibrated and should not be represented as a calibrated real-world default probability.
- Offline test metrics do not represent live production performance.
- SHAP values are model explanations on raw log-odds scale, not causal effects.
- No authentication, public deployment, penetration test, privacy review or regulatory review has been completed. Do not expose this app publicly as a real financial service.
- Environment versions were exported from Colab (Python 3.13.18). Validate dependency installation on Apple Silicon before changing pins; preserve compatibility with the serialized sklearn/XGBoost artifacts.
