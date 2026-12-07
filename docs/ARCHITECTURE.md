# Application Architecture

## Runtime
- Frontend: React + TypeScript + Vite + Tailwind CSS, React Router, Lucide React and Recharts. The responsive Phase 3 foundation is connected to the existing API in Phase 4.
- Backend: FastAPI + Pydantic; loads the exported joblib pipeline and SHAP artifacts once at startup.
- Database: MongoDB through the official PyMongo Async driver (`AsyncMongoClient`). Configure `MONGODB_URI` and `MONGODB_DATABASE` through environment variables or `backend/.env`.
- Model and SHAP artifacts remain local and immutable.
- Local development: API on `127.0.0.1:8000`; optional MongoDB service via root Docker Compose; Vite prefers `127.0.0.1:5173` and can fall back to another port. Default CORS origins explicitly allow `localhost` and `127.0.0.1` on ports 5173 and 5174; `CORS_ORIGINS` overrides these defaults.
- Public routes: `/`, `/about`, `/methodology`, and `/demo`. Workspace routes are canonical under `/workspace`; prior direct workspace paths redirect.

## Backend module boundaries
- `app/main.py`: app creation, FastAPI lifespan, artifact and MongoDB lifecycle.
- `app/core/config.py`: environment settings, CORS, paths and batch limits.
- `app/core/logging.py`: structured JSON logging without borrower payloads.
- `app/schemas/`: prediction and history request/response models.
- `app/db/session.py`: `AsyncMongoClient`, `predictions` collection, connectivity and index initialization.
- `app/repositories/prediction_repository.py`: asynchronous create, batch-create, paginated list, get and delete.
- `app/services/`: artifact checks, inference, SHAP and opt-in history behavior.
- `app/api/`: health, model info, prediction, batch, explain and history routes.

## API contract
- `GET /health/live`: process liveness only; it does not depend on MongoDB or model artifacts.
- `GET /health` and `GET /health/ready`: model, SHAP and MongoDB readiness. They return `503` with component states when storage is unconfigured/unavailable or artifacts fail verification.
- `GET /model-info`: immutable model name/version, target, threshold, calibration note and held-out test snapshot.
- `POST /predict`, `POST /predict/batch`: existing inference behavior; optional `?persist=true&save_input_snapshot=false&save_shap_explanation=false` history save. Batch requests can pass each valid input's original CSV row number and submitted/invalid row counts.
- `POST /explain`: SHAP output on the raw log-odds scale.
- `POST /predictions`, `POST /predictions/batch`: compute and persist prediction records; snapshot and individual-SHAP retention each default to `false`.
- `GET /predictions`: actual individual records, paginated and filterable by predicted class, source, ID search, and creation-date range. List results omit input snapshots and SHAP payloads.
- `GET /predictions/batches`: paginated/searchable batch summaries; `GET /predictions/batches/{batch_id}` returns the summary and row-ordered child prediction summaries.
- `GET /predictions/{id}`: lazy-load one prediction, including only explicitly consented input snapshot and individual SHAP explanation; `DELETE` removes that individual record. Batch deletion removes its metadata and remaining child records.
- `GET /predictions/stats?range=7d|30d|all`: privacy-safe MongoDB aggregation for class counts/rate, UTC daily totals, single-vs-batch totals and ten probability buckets. It never loads input snapshots and returns `503` when the database is unavailable.
- `GET /predictions/{id}`, `DELETE /predictions/{id}`: retrieve/delete a record by UUID.

## MongoDB persistence and privacy
- Database collections: `predictions` for individual records and `prediction_batches` for batch-run metadata.
- Indexes: prediction `(created_at DESC, _id DESC)`, `(predicted_class ASC, created_at DESC)`, `(source ASC, created_at DESC)`, `(batch_id ASC, original_row_number ASC)`; batch `(created_at DESC, _id DESC)`.
- IDs are UUID strings; timestamps are UTC. Every persisted CSV prediction has its own ID, one shared unique `batch_id`, and original row number. Batch parent metadata is not inserted into the individual `predictions` collection, so overview statistics count children once.
- By default, borrower inputs are not stored (`input_snapshot: null`). Store the ten validated feature values only when `save_input_snapshot=true`; no identity fields are accepted or collected.
- Individual SHAP data is stored only when `save_shap_explanation=true`. Retain feature attributions and explanation metadata without transformed borrower feature values. List endpoints do not load either snapshot or SHAP details.
- No seed data. History is empty until actual predictions are saved.
- MongoDB unavailable or unconfigured: readiness reports degraded and history routes return `503`; `/health/live` remains available while prediction and SHAP endpoints remain usable when artifacts are ready.

## Frontend module boundaries
- `frontend/src/App.tsx`: React Router routes with lazy page loading.
- `frontend/src/components/layout/AppShell.tsx`: responsive sidebar, mobile navigation, header and footer.
- `frontend/src/components/ui/`: shared buttons, fields, cards, badges, page headings, tables, metrics and loading/error/empty/pending states.
- `frontend/src/pages/`: live API-backed Overview, New Assessment, Batch Assessment, Prediction History, and System Information; Model Insights reads verified exported evaluation/SHAP artifacts.
- `frontend/src/lib/api.ts`: centralized typed client configured through `VITE_API_BASE_URL`, mirroring the current FastAPI OpenAPI request and response contracts.
- `frontend/src/lib/explanation.ts` and `components/data/IndividualPredictionExplanation.tsx`: map returned transformed feature names to the ten submitted inputs, derive only documented delay features from complete inputs, and present the live prediction and individual SHAP response without using preprocessed values as user inputs.
- `frontend/src/lib/validation.ts` and `csv.ts`: ten-feature validation and bounded CSV parsing/results export aligned with backend constraints.
- `frontend/src/hooks/usePlatformData.ts`: shared live `/health` and `/model-info` loading for overview/system states.
- `frontend/src/data/evaluation.ts`: reads the repository's actual model config, held-out metric CSV, confusion matrix CSV and global SHAP CSV. No fabricated predictions or activity.
- `frontend/src/styles.css`: design tokens and responsive/reduced-motion rules following `docs/DESIGN_SYSTEM.md`.

## Frontend data flow
- The typed API client reads `VITE_API_BASE_URL`, defaulting to `http://localhost:8000`.
- Overview and System Information query `/health` and `/model-info`; API, artifact, and MongoDB states are shown separately. Model Insights reads the immutable repository evaluation and SHAP exports.
- Individual and batch predictions call `/predict` and `/predict/batch`; history, input snapshot, and SHAP retention are separate optional consents, all off by default. An individual assessment automatically calls `/explain` after a successful prediction regardless of persistence consent; an explicit retry is offered only if that explanation request fails.
- A successful individual assessment immediately calls `/explain` with the same validated input, independently of history or snapshot consent. The result summary compares the actual uncalibrated score with the response's saved threshold and horizon. Human-readable SHAP groups and top-five chart use that response's per-assessment factors; raw log-odds values are disclosed only in expandable technical details. Missing submitted values remain “Not provided”; transformed/imputed values are never represented as submitted inputs.
- History detail does not recompute individual SHAP. If original SHAP values were not persisted, it states that the historical explanation cannot be reconstructed, even when an explicitly opted-in input snapshot exists. When present, only that record's saved values are displayed. Model Insights' global SHAP summary remains separate from individual explanations.
- History calls `/predictions` or `/predictions/batches` with pagination, ID search, class/source/date filters; batch rows lazy-load child summaries and child detail uses the same individual prediction endpoint. API data only is shown; `503` is presented as unavailable, separately from a valid empty result.
- Overview requests `/predictions/stats` directly instead of deriving activity from a page of history. It supports 7-day, 30-day and all-time windows; refetches on a saved-history change event, manual refresh and a 30-second interval while open; and keeps unavailable database state distinct from a valid zero-record result. Activity charts use only saved MongoDB records; offline model metrics remain separately labeled.
- CSV input is validated before submission; invalid rows are excluded from the batch request and shown with their source row number. Downloaded results contain only actual backend responses.
- The backend remains usable for prediction and explanation without MongoDB. In that state, history reports unavailable and an opted-in persistence request can return an explicit warning; the frontend does not claim it was saved.

## Unified prediction history and historical explanations
- Consent controls are independent and default off: retain prediction metadata, retain the ten validated inputs, and retain an individual SHAP explanation. Snapshot or SHAP consent is meaningful only when the user also opts into history.
- Batch metadata belongs to `prediction_batches`; individual rows belong to `predictions`, each with its own UUID, `batch_id`, and original CSV row number. Statistics count only the individual collection.
- List responses intentionally omit the potentially sensitive/large snapshot and SHAP fields. `GET /predictions/{id}` retrieves these only for the selected item; batch detail returns row-ordered summaries, and each child is opened through that same individual endpoint.
- Saved historical SHAP contains feature attribution and explanation metadata without transformed feature values. If an explanation was not saved, history never recalculates it from a snapshot; it shows an unavailable explanation message instead.

## Public research website and interactive demo
- `PublicShell` provides the public navigation/footer and wraps the landing, About, Methodology, and Demo routes. The separate workspace shell remains under `/workspace`.
- Landing evaluation figures come from the existing exported evaluation artifacts; public pages distinguish offline results from live workspace activity and retain the research/non-lending limitations.
- `DemoPage` reuses the documented borrower fields and validation. It sends its validated in-memory input to `/predict` with `persist=false`, `save_input_snapshot=false`, and `save_shap_explanation=false`, then calls `/explain` with that same input. It does not call history endpoints or persist demo inputs, explanations, or results.
- Demo presets are synthetic input examples only. Prediction outcomes and explanations are always returned by the real API; the UI blocks display if the API reports persisted data.

## Operations
- Copy `backend/.env.example` to `backend/.env` and provide MongoDB settings locally. Never commit `.env` or credentials.
- `docker compose up -d mongodb` starts an optional local MongoDB instance; set the local URI in `backend/.env` when using it.
- Atlas connectivity, required indexes and temporary history CRUD were live-verified on 2026-12-02. Keep credentials in ignored `backend/.env`; local QA reported no connection details.
- Dockerfiles and Compose target native ARM64 for Apple Silicon. Docker was unavailable during final QA, so container image builds and runtime remain unverified.
- No public deployment or paid cloud resources are configured.
