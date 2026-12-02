# Decisions Log

## 2026-12-01 — Project handoff
- Treat the exported XGBoost pipeline, preprocessing, threshold `0.16866935789585114`, reports and SHAP reference artifacts as immutable.
- Build backend first, PostgreSQL second, frontend third, then end-to-end QA.
- Use actual evaluation reports only; do not fabricate sample customer activity or monitoring.
- Label model outputs as uncalibrated estimates within two years.
- Store borrower feature snapshots only after explicit opt-in; never collect identity fields.
- Use a restrained financial analytics design rather than generic AI-themed visuals.

Add future decisions with date, context, decision, and trade-off. Do not silently contradict earlier decisions; record superseding decisions explicitly.

## 2026-12-01 — Phase 0 & Phase 1 Backend Decisions
- **Python 3.13.14 virtual environment (`backend/.venv`):** System default `python3` was 3.14.0 while Colab artifacts were exported on Python 3.13.18. Used `uv venv --python 3.13` so all pinned versions in `backend/requirements.txt` (`scikit-learn==1.6.1`, `xgboost==3.4.1`, `shap==0.54.1`, `numpy==2.4.6`, `pandas==2.2.3`) install with prebuilt Apple Silicon wheels and exact serialization compatibility, avoiding dependency changes.
- **Full-precision threshold and probabilities in API responses:** Starter `main.py` rounded `decision_threshold` to 6 decimals in `/predict` while returning the full float in `/explain` and `/model-info`. Returned exact unrounded `float` values for `decision_threshold` (`0.16866935789585114`), `estimated_probability`, and SHAP log-odds contributions so API classification matches direct pipeline comparison without rounding drift; presentation rounding belongs in the frontend.
- **Pydantic v2 schema-level validation for `96`/`98` and booleans:** Moved `96`/`98` delay-code rejection from `prepare_input` into `BorrowerInput` field validators and added boolean rejection (`mode="before"`), `allow_inf_nan=False`, and `ConfigDict(extra="forbid")`. Trade-off: batch requests fail fast at request validation (HTTP 422) with exact row/field `loc` pointers rather than partially executing mixed batches.
- **SHAP response includes `top_factors` (10) and `all_factors` (15):** Kept `top_factors` (top 10 by `|shap_value|`) for starter compatibility and added `all_factors` (all 15 preprocessed features) plus `shap_sum_plus_base` so callers and tests can verify full log-odds additivity against `raw_model_output`.
- **Registry initialization in lifespan with lazy fallback:** `ArtifactRegistry.initialize()` runs during FastAPI `lifespan` so `uvicorn` fails fast if artifacts are corrupted or mismatched, while `registry.get()` lazily initializes if `TestClient(app)` is used without a context manager.
- **Non-PII structured JSON logging:** HTTP request and prediction logs record method, path, status, duration, batch size, and predicted class counts only, never borrower feature values.

## 2026-12-02 — Phase 2 PostgreSQL & Persistence Decisions
- **SQLAlchemy 2.x + `psycopg` v3 (`psycopg[binary]==3.3.9`) + `python-dotenv`:** Matches `postgresql+psycopg://...` already documented in `backend/.env.example`, installs cleanly on Python 3.13 Apple Silicon, and reads `DATABASE_URL` from `.env` or environment without hardcoding credentials.
- **Database-level opt-in enforcement (`none_as_null=True` + `CHECK` constraint):** Used `JSON(none_as_null=True).with_variant(JSONB(none_as_null=True), "postgresql")` on `PredictionRecord.input_snapshot` paired with a PostgreSQL `CHECK` constraint so Python `None` binds as SQL `NULL` (not JSON `'null'`) and opt-out records can never store borrower inputs.
- **Separate `/predictions` CRUD routes + optional non-blocking `?persist=true` on `/predict`:** Preserves exact Phase 1 behavior for `/predict` and `/predict/batch` (`persist=False` default), computes predictions server-side using the real pipeline when saving via `POST /predictions` or `POST /predictions/batch`, and ensures PostgreSQL outages return `503` on history endpoints without failing prediction or SHAP inference.
- **Isolated ephemeral PostgreSQL 18 cluster in pytest (`TEST_DATABASE_URL` or `initdb`/`pg_ctl`):** Avoids SQLite dialect divergence on `JSONB`/`UUID`/`CHECK` constraints and tests real Alembic `upgrade`/`downgrade` cycles without touching the host's port `5432` PostgreSQL cluster or requiring hardcoded passwords. Uses a short `/tmp` socket directory to stay within macOS's 104-byte `sun_path` limit.
