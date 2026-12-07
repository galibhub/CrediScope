# Local showcase test report

Date: 2026-12-07

## Backend and dependency checks

- `MONGODB_URI='' .venv/bin/python -m compileall -q app tests` — passed.
- `MONGODB_URI='' .venv/bin/python -m pytest -q --tb=short` — **58 passed, 2 URI-gated live MongoDB tests skipped**, one existing Starlette/httpx deprecation warning.
- `uv pip check --python .venv/bin/python` — all 44 installed packages compatible.
- Live staging tests with `MONGODB_DATABASE=crediscope_staging`: `test_optional_live_mongodb_round_trip` and `test_optional_live_prediction_stats_aggregation_and_cleanup` — **2 passed**, one existing deprecation warning.

## Frontend checks

- `npm ci` — passed; 302 packages added, zero vulnerabilities reported.
- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test -- --run` — **58 passed across 15 files**.
- `npm run build` — passed.
- `npm audit --audit-level=low` — zero vulnerabilities.
- `bash -n scripts/start_showcase.sh` — passed. `git diff --check` — passed.
- `MONGODB_DATABASE=crediscope_staging backend/.venv/bin/python scripts/check_showcase_db.py --crud` — authenticated ping, reads/index checks, unique diagnostic write/read/delete — passed. The equivalent `--crud` command targeting `crediscope` was refused before any write.

## Actual Atlas and application workflow

- Existing env URI parsed as `mongodb+srv`; three DNS seeds resolved; TLS enabled; authenticated ping succeeded. No URI, password, username, or host was printed.
- `crediscope` had existing records and was read-only. `crediscope_staging` was empty before and after the test and had both expected collections and all required named indexes.
- FastAPI started on `127.0.0.1:8000` with the process-only database override `crediscope_staging`. Startup loaded the saved model/XGBoost and SHAP artifacts; `/health/ready` reported healthy and MongoDB connected. `/health/live` also responded.
- Browser used the real Vite app on `127.0.0.1:5173` and actual local API. Individual synthetic assessment returned a real model class/score; same-input `/explain` matched class/probability and returned **15 factors**. UI consent saved prediction metadata only; input snapshot and historical SHAP were not persisted.
- History showed the saved individual prediction. A hard refresh kept it visible. Overview Analytics increased from 0 to 1.
- Browser uploaded `samples/synthetic_showcase_batch.csv`: three inputs, two valid and one invalid age. The API produced and persisted two actual predictions, UI identified the rejected row, batch detail retained source rows 2 and 3, and batch history reflected one invalid row. Analytics increased from 1 to 3.
- Cleanup removed the individual and batch with API delete endpoints; final staging count returned to 0 and record/batch retrieval returned 404. No existing user data was changed.
- Desktop Chrome screenshots are under `reports/qa/local-showcase/`.

## Repeatable launcher verification

- `SHOWCASE_DATABASE=crediscope_staging scripts/start_showcase.sh` passed its DB preflight, loaded model and SHAP artifacts, and started FastAPI and Vite on loopback.
- `/health/ready`, `/predictions/stats`, and `/` returned HTTP 200; readiness reported MongoDB connected and analytics total was zero after synthetic cleanup.
- Ctrl-C shut down both child services. Ports 8000 and 5173 were free afterward.
- For handoff, the launcher was left stopped; run the command above from the repository root to start the showcase.

## Limits

- The friend's laptop has not been tested. Atlas must allow its current public IP and its URI/database user must be configured privately.
- No Atlas dashboard setting was modified.
- No fake prediction output or prepopulated history was used.
