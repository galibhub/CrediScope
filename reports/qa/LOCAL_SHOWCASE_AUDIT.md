# Local showcase audit

Date: 2026-12-07
Checkout: `main` at `e864d1d75d848f719a7d8232100c7d737c1fd23e` before these local showcase documents/scripts. No branch merge or production setting change was performed.

## Local environment and database selection

- Existing `backend/.env` and `backend/.venv` are symlinks into the sibling `CrediScope` checkout. They and the untracked `backend/run_local.sh` were preserved. Secret values were not printed or changed.
- `MONGODB_URI` is configured. The URI parsed successfully as `mongodb+srv`, three DNS seed hosts resolved, and TLS was enabled.
- The current local env selects `MONGODB_DATABASE=crediscope`. Authenticated ping, collection read, and index read succeeded there. Both required collections contain records; this DB was treated as existing user data and was not written to or deleted.
- `crediscope_staging`, the historical Render staging name, is a separate database. It has the required collections/indexes but no existing prediction records. It was selected for showcase checks using a process-only environment override. No `.env` database value was silently changed.
- Authenticated ping, index initialization/access, and live CRUD/aggregation checks succeeded against staging. No Atlas DNS, TLS, authentication, or permission failure reproduced from this Mac.
- The difference between local `crediscope` and historical `crediscope_staging` explains why history views can show different records between environments. It is a database-selection mismatch, not a current connection failure on this Mac.

## Product and execution audit

- API is FastAPI with one PyMongo Async client in lifespan, bounded connection/server-selection timeouts, readiness checks, and named indexes. Prediction and batch history writes use the same manager/read path as history and analytics.
- Saved model and SHAP artifacts load successfully at startup; threshold remains `0.16866935789585114`. The frontend calls the local API via `VITE_API_BASE_URL`; local Vite port 5173 is explicitly allowed by CORS.
- MongoDB/Atlas access from the friend's laptop is not established by this test. Their current public IP may need to be added to the Atlas access list; credentials and dashboard state remain private/manual.
- Docker and local `mongod` are not installed here. Atlas is selected for this Mac. A documented native macOS Homebrew fallback is provided if the friend's laptop cannot reach Atlas.
- Created a staging-only checker and local launcher. The launcher guards the database name, validates MongoDB readiness before starting, binds both processes to loopback, and does not print secrets or stop pre-existing processes.
- End-to-end launcher verification passed on this Mac: readiness was healthy, MongoDB was connected, UI and API returned HTTP 200, staging analytics remained zero after cleanup, and Ctrl-C stopped both services and freed their ports.

## Safety

- No data in `crediscope` was modified. Staging began empty.
- Temporary diagnostics created exactly one individual prediction and two valid batch children using synthetic input; the batch had one invalid input row. The browser confirmed history after reload and Analytics reflected three saved predictions. All three were deleted by ID; final staging Analytics returned to zero and history lookups returned 404.
- The synthetic CSV is input only; all outputs came from the actual XGBoost/SHAP services. No fake history was seeded.
- No model, API schema, feature engineering/order, threshold, SHAP reference, or held-out metric changed.
