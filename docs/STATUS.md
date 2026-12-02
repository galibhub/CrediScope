# Project Status

Last updated: 2026-12-02 (Phase 2 PostgreSQL database integration complete)

## Verified in the workspace
- Saved XGBoost + preprocessing pipeline (`backend/models/cred_scope_pipeline.joblib`), `model_config.json`, `input_features.json`, `model_columns.json`, and threshold `0.16866935789585114` remain intact and untouched.
- SHAP background (`(100, 15)`), global importance, 500-row validation SHAP sample (`(500, 15)`), plots, and validation waterfall example remain intact and untouched.
- `backend/requirements.txt` preserves all Phase 1 ML/FastAPI pins and adds `sqlalchemy==2.0.58`, `alembic==1.20.1`, `psycopg[binary]==3.3.9`, and `python-dotenv==1.2.4` installed in `backend/.venv`.
- SQLAlchemy 2.x database layer (`app/db/base.py`, `app/db/models.py`, `app/db/session.py`), repository (`app/repositories/prediction_repository.py`), history service (`app/services/history_service.py`), history schemas (`app/schemas/history.py`), and history routes (`app/api/history_routes.py`) implemented and verified.
- Alembic migrations (`backend/alembic.ini`, `backend/alembic/env.py`, `backend/alembic/versions/20261202_0001_create_prediction_records.py`) and root `docker-compose.yml` PostgreSQL service added with zero hardcoded credentials and zero seeded data.
- Privacy & resilience verified: borrower `input_snapshot` is `NULL` by default (`save_input_snapshot=False`) enforced both in service logic and by PostgreSQL check constraint `ck_prediction_records_opt_in_snapshot_consistency`; database outages return `503` on history routes and degraded `/health` without breaking `/predict`, `/predict/batch`, or `/explain`.

## Environment notes
- Local PostgreSQL 18 binaries (`/Library/PostgreSQL/18/bin/`) are installed on the host and system PostgreSQL on port `5432` requires user credentials via `backend/.env` (`DATABASE_URL`). `docker` CLI is not installed on this Mac, so automated tests and live verification used an isolated ephemeral PostgreSQL 18 cluster initialized via `initdb`/`pg_ctl` (or `TEST_DATABASE_URL` when set).

## Not yet implemented
- React/Vite frontend in `frontend/` (Phases 3–4).
- Frontend-backend integration and final end-to-end QA (Phases 4–5).

## Current phase
**Phase 2 — Complete. Ready for Phase 3 (Frontend foundation and visual system).**

## Next action for the coding agent
Implement Phase 3: scaffold React + TypeScript + Vite + Tailwind CSS in `frontend/`, build the application shell, navigation, reusable components, design tokens from `docs/DESIGN_SYSTEM.md`, and typed API client reading `VITE_API_BASE_URL` without mock prediction logic.

## Test log
- Phase 0/1 baseline: `python3 -m py_compile` (0), SHAP parity check (`max abs diff: 0.0`), Phase 1 `pytest -v` (38 passed).
- Phase 2 full suite (`cd backend && .venv/bin/pytest -v` against isolated PostgreSQL 18): **48 passed, 1 warning in 2.38s** (38 Phase 1 API/parity/SHAP/validation tests + 10 Phase 2 PostgreSQL tests covering `alembic downgrade base` / `upgrade head`, empty initial history, opt-out default, explicit opt-in snapshot, DB `CHECK` constraint invariant, PII/invalid field rejection, optional `?persist=true` and `/predictions/batch`, pagination/ordering/filtering, `GET`/`DELETE` lifecycle & `404`/`422`, and `503` DB-unavailable behavior preserving `/predict` and `/explain`). Note: the single warning is `StarletteDeprecationWarning` inside `fastapi/testclient.py`.
- Live PostgreSQL 18 + Alembic + `uvicorn` verification script: exited `0` (`alembic upgrade head` -> `20261202_0001`, `/health` `200 connected`, empty `GET /predictions` `0 []`, `POST /predictions` opt-out `snapshot: None`, `POST /predictions` opt-in `has_snapshot: True`, `GET /predictions` `total: 2`, `DELETE /predictions/{id}` `200`, `GET` deleted record `404`).
