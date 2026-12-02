# Changelog

## 2026-12-01 — Agent handoff documentation
- Added a cross-agent entry point and working rules.
- Added product requirements, model/data contract, proposed architecture, design system, phased roadmap, status and decisions log.
- No model artifacts, thresholds, reports, or backend implementation files were changed in this handoff-documentation update.

## 2026-12-01 — Phase 0 Audit & Phase 1 FastAPI Backend
- Audited repository artifacts, `notebooks/CrediScope.ipynb` feature-engineering logic, and pinned dependencies (`backend/requirements.txt`).
- Created `backend/.venv` with Python 3.13.14 via `uv` and verified all pinned packages install cleanly on macOS Apple Silicon with zero version changes.
- Refactored monolithic `backend/app/main.py` into modular layers: `app/core/config.py`, `app/core/logging.py`, `app/schemas/prediction.py`, `app/services/artifacts.py`, `app/services/predictor.py`, `app/services/explainer.py`, and `app/api/routes.py`.
- Added startup contract verification (threshold `0.16866935789585114`, 10 input features, 14 model columns, 15 SHAP feature names, `(100, 15)` SHAP background), Pydantic v2 strict validation (rejecting booleans, non-finite floats, extra fields, and delay codes `96`/`98`), single-DataFrame batch inference (1–500 rows), explicit CORS defaults, and non-PII structured JSON logging.
- Added `backend/pyproject.toml` for pytest `pythonpath` resolution and expanded `backend/tests/test_api.py` to 38 passing tests covering direct saved-pipeline prediction parity and SHAP additivity/direction.
- Preserved all exported model files, preprocessing pipeline, threshold, reports, and SHAP artifacts untouched.

## 2026-12-02 — Phase 2 PostgreSQL Database Integration
- Added `sqlalchemy==2.0.58`, `alembic==1.20.1`, `psycopg[binary]==3.3.9`, and `python-dotenv==1.2.4` to `backend/requirements.txt` without altering any existing ML or FastAPI package pins.
- Added SQLAlchemy 2.x database layer (`app/db/base.py`, `app/db/models.py`, `app/db/session.py`), repository (`app/repositories/prediction_repository.py`), history service (`app/services/history_service.py`), history schemas (`app/schemas/history.py`), and history routes (`app/api/history_routes.py`).
- Configured `DATABASE_URL` via environment variables / `backend/.env` (`python-dotenv`), updated `backend/.env.example`, and added `docker-compose.yml` PostgreSQL 18 service using environment variables only.
- Created Alembic setup and initial migration (`20261202_0001_create_prediction_records`) for `prediction_records` with timestamp/filter indexes, value check constraints, and DB-level opt-in snapshot consistency (`none_as_null=True` on `JSONB`).
- Implemented `POST /predictions`, `POST /predictions/batch`, paginated `GET /predictions`, `GET /predictions/{id}`, and `DELETE /predictions/{id}`, plus non-breaking optional `?persist=true&save_input_snapshot=false` support on `/predict` and `/predict/batch`.
- Added `backend/tests/test_database.py` (10 tests) running real Alembic migrations and API persistence checks against an isolated PostgreSQL 18 database; all 48 backend tests pass.
