# Proposed Application Architecture

## Runtime
- Frontend: React + TypeScript + Vite + Tailwind CSS.
- Backend: FastAPI + Pydantic; load the exported joblib pipeline once at startup.
- Database: PostgreSQL; SQLAlchemy 2.x + Alembic migrations (add only when implementing the database phase).
- Model: existing local preprocessing + XGBoost pipeline. SHAP TreeExplainer uses the saved background.
- Local development: frontend on `localhost:5173`, API on `localhost:8000`, PostgreSQL on a local Docker Compose service or local installation.

## Backend module boundaries
Implemented backend layout (`backend/app/`):
- `app/main.py`: app creation, middleware, router registration, artifact + DB lifecycle.
- `app/core/config.py`: environment settings (`DATABASE_URL`, CORS, paths, batch limits) via `.env` / process env with no hardcoded credentials.
- `app/core/logging.py`: structured JSON logging without borrower payloads.
- `app/schemas/`: request/response models (`prediction.py`, `history.py`).
- `app/db/`: SQLAlchemy 2.x `Base` (`base.py`), `DatabaseManager` (`session.py`), and `PredictionRecord` (`models.py`), plus `backend/alembic/` migrations.
- `app/repositories/prediction_repository.py`: paginated queries, create, get, and delete operations.
- `app/services/`: `artifacts.py` (startup checks), `predictor.py` (input engineering & inference), `explainer.py` (SHAP), and `history_service.py` (opt-in snapshot enforcement & DB error mapping).
- `app/api/`: `routes.py` (health, model info, prediction, batch, explain) and `history_routes.py` (prediction history create/list/get/delete).

## API contract (minimum)
- `GET /health`: service/model/SHAP load status and PostgreSQL connection readiness.
- `GET /model-info`: immutable model name/version, target, threshold, calibration note, test-evaluation snapshot.
- `POST /predict`: one borrower request and prediction response (optional `?persist=true&save_input_snapshot=false` best-effort history save; DB failures never fail inference).
- `POST /predict/batch`: validated batch; bounded size (`1-500`); optional `?persist=true&save_input_snapshot=false` best-effort history save.
- `POST /explain`: single-record SHAP output with feature name, raw contribution and direction.
- `POST /predictions`: compute and persist one prediction record (`save_input_snapshot` defaults to `false`).
- `POST /predictions/batch`: compute and persist a batch of up to 500 prediction records atomically (`save_input_snapshot` defaults to `false`).
- `GET /predictions`: paginated real saved history only (`page`, `page_size`, optional `predicted_class`, `source` filters).
- `GET /predictions/{id}`: fetch one saved prediction record by UUID.
- `DELETE /predictions/{id}`: delete a saved record by UUID (`404` when absent).

## Persistence and privacy
- No borrower identity fields.
- Default: save only prediction metadata (UTC timestamp, class, score, threshold, model version, source). Save borrower feature snapshots only after a clear opt-in because they are financial data.
- Store opt-in state and input snapshot consistently; provide delete functionality.
- Do not seed fabricated predictions. Migrations may create schema but no fake rows.
- Add indexes to timestamp and useful filters; paginate history.

## Frontend data flow
- One typed API client reads `VITE_API_BASE_URL`.
- Validate forms for usability, but backend remains authoritative.
- Query model info and actual reports for offline evaluation display.
- Show real prediction output and SHAP explanation from API; never simulate a model response.
- History comes from PostgreSQL API; empty until saved records exist.
- Batch workflow validates/imports CSV, calls API safely, presents row-level output, then downloads a result CSV.

## Environments and operations
- `.env.example` only; no committed secrets.
- Root or backend Docker Compose for API + PostgreSQL; frontend may remain Vite dev server initially.
- Health checks, structured logs without logging borrower payloads, bounded upload and batch sizes.
- Document commands for Mac Apple Silicon. Do not run paid cloud deployment or publish publicly without explicit approval.
