# Project Status

Last updated: 2026-12-03 (public research website and demo complete)

## Public research website and opt-out demo — complete (2026-12-03)
- Added the public landing page, About and Methodology pages, and an interactive demo. The workspace now uses canonical `/workspace/...` routes; previous direct workspace URLs redirect to their canonical paths.
- The demo uses clearly labeled, editable synthetic presets, existing input validation, the real `/predict` response, and an individual `/explain` request for the same in-memory input. Its prediction request explicitly disables history, input-snapshot, and SHAP persistence; no history APIs are called by the demo.
- Verified a real synthetic lower-risk response: `/predict` returned HTTP 200 with `persisted=false`, Class 0, and a 1.13% uncalibrated score against the unchanged 16.87% threshold. `/explain` returned HTTP 200 with 15 individual factors. Saved-history statistics were 6,625 before and after the demo request.
- Browser smoke checks covered the ten public/canonical workspace routes at 1440×900, 768×1024, and 390×844 (30 route/viewport combinations), with no document-level horizontal overflow. The mobile navigation opened, navigated to Methodology, and closed; all five legacy workspace paths redirected correctly.
- Frontend checks: `cd frontend && npm run typecheck`, `cd frontend && npm run lint`, `cd frontend && npm test -- --run` (**34 passed across 8 files**), and `cd frontend && npm run build` passed. Final `git diff --check` is recorded in the QA addendum below.
- No backend route/schema, API contract, MongoDB behavior, model, preprocessing, threshold, feature order, SHAP artifact, or held-out evaluation metric was changed. No commit or deployment was performed.

## Website-wide typography and readability — complete (2026-12-02)
- Selected locally bundled Inter Variable through `@fontsource-variable/inter`, with Inter and system sans-serif fallbacks; no runtime font CDN dependency.
- Added centralized CSS typography tokens: page titles 28–32px, section headings 20px, card headings and explanation paragraphs 18px, body and controls 16px, labels 15px, and secondary/table/metadata text 14px. Prediction explanations use 18px text with 1.65 line-height.
- Applied the scale across the shared sidebar/navigation, page headings, dashboard metrics and cards, forms and hints, buttons/badges, history tables, charts, alerts/notices, individual and historical prediction explanations, and System Information. Increased chart-axis readability and refined muted-text/control contrast without changing the existing teal/emerald palette.
- Chrome responsive verification covered all six routes at exact 1440×900, 768×1024, and 390×844 device metrics (18 page/viewport combinations). The final PNGs were captured through DevTools Protocol with explicit device metrics, and every image has the exact target dimensions. This replaces an initial headless CLI capture that produced a 390px image from a 500px CSS viewport. The accurate matrix has no document-level horizontal overflow; the wide history table remains internally scrollable. All six corrected mobile captures were visually inspected in `../reports/qa/typography/`.
- A real, synthetic, unsaved assessment returned Class 0, score 3.53%, and the unchanged threshold 16.87%, followed by the individual `/explain` response. All three save-consent controls were off. The interpretation paragraph measured 18px/29.7px and wrapped comfortably on mobile.
- Frontend checks: `cd frontend && npm run typecheck`, `cd frontend && npm run lint`, `cd frontend && npm test -- --run` (**29 passed across 7 files**), and `cd frontend && npm run build` all passed. `git diff --check` passed.
- No prediction logic, API contract, consent behavior, backend, database, model, preprocessing, threshold, feature order, SHAP artifact, or evaluation metric was changed. No commit or deployment was performed.

## Phase 7 — Unified prediction history and historical explainability — complete (2026-12-02)
- Added additive, backward-compatible history filters for ID search and creation-date range; list responses remain summary-only, while per-prediction snapshots and SHAP load only from the detail endpoint. Batch summaries and details have separate paginated/searchable endpoints.
- Each saved batch execution receives a unique `batch_id`; every valid CSV row is a UUID-addressable prediction with its original CSV row number. Batch parent metadata is stored in `prediction_batches`, separate from `predictions`, so operational statistics count individual predictions exactly once.
- Added independent default-off consent controls for prediction history, input snapshots and saved individual SHAP. SHAP persistence retains attribution/explanation metadata but omits transformed feature values; inference and immediate SHAP still work without saving history.
- History now offers All Predictions, Individual Assessments and Batch Assessments views, ID/date/class filters, pagination, individual and batch deletion, grouped batch children, and the same individual detail view for a prediction opened from a batch.
- Historical details show class, score, threshold, timestamp, horizon, interpretation, consented inputs and the same record's saved SHAP factors/top five when available. They clearly report missing SHAP and never recalculate from an input snapshot or substitute global SHAP.
- Added backend tests for unique batch and child IDs, row grouping/number preservation, batch statistics not double-counting parents, SHAP retrieval and minimization, missing/legacy fields, filtering/pagination, deletion and consent combinations. Frontend tests cover each consent, search/source filters, batch expansion, opening child detail, saved SHAP and unavailable explanations.
- Verification: `cd backend && .venv/bin/pytest -q` — **53 passed**, one existing Starlette `TestClient`/httpx deprecation warning. The two existing URI-gated MongoDB integration tests ran and cleaned their temporary records. `cd frontend && npm test -- --run` — **29 passed across 7 files**. `npm run typecheck`, `npm run lint`, `npm run build`, backend `compileall`, and `git diff --check` all passed.
- Isolated browser smoke test used loopback API/UI ports with `MONGODB_URI` empty: model and SHAP readiness were healthy; history correctly returned `503` and rendered the explicit unavailable state; all three views loaded and the 390px mobile history view had no horizontal overflow. No browser-driven Atlas call or database write occurred.
- The baseline regression first caught an outdated assertion that expected only three MongoDB indexes; the assertion now covers the new batch-row and batch-metadata indexes. The final full suite passes. Immutable model, preprocessing, threshold, SHAP artifacts and evaluation reports were not modified.

## Phase 6 — Dynamic human-readable individual prediction and SHAP — complete (2026-12-02)
- Single-assessment result now interprets the actual `/predict` response and the same submitted input: class, uncalibrated score, saved threshold (including exact stored float), above/below/at-threshold comparison, percentage-point distance, returned horizon, supplied-input count, and research/non-lending limitations.
- After every successful prediction, the UI automatically requests `/explain` for that exact in-memory input. This is independent of persistence consent. If SHAP fails, the prediction remains visible with a retry; if the API returns no factors, the UI states that it will not invent an explanation.
- Centralized feature dictionary maps raw and `other__`/`payment__` names. Submitted values come only from the original request; derived delay fields are computed only when all three delay inputs are present. Missing inputs and missingness features show “Not provided” and never display transformed/imputed values as user values.
- Individual UI separates score-increasing and score-decreasing factors, ranks the top five by absolute SHAP value in a centered direction-aware relative chart, warns about correlated/derived delay features, and places raw signed log-odds values in expandable technical details. It distinguishes per-assessment SHAP from evaluation-sample global SHAP.
- History detail now states that the original individual explanation cannot be reconstructed when historical SHAP values were not stored, even if a consented snapshot exists. No history or API contract changes were made.
- Live synthetic profiles through the running saved model and `/explain`: class 0 score **0.011443** (5 positive, 9 negative SHAP directions) and class 1 score **0.792018** (13 positive, 1 negative); unchanged threshold **0.16866935789585114**, 15 factors each. Both were sent with persistence disabled; saved-history aggregate count was unchanged.
- Frontend: `npm run typecheck`, `npm run lint`, `npm test` (**23 passed across 7 files**) and `npm run build` passed. Chrome CDP verified both classes, individual factors/chart/technical disclosure, and 390×844 layout with no horizontal overflow. Browser observed two `GET /health` HTTP 503 responses, while `GET /predictions/stats?range=all` succeeded and returned the same count before/after unsaved synthetic predictions; model prediction and SHAP also succeeded. No network connection failures occurred. Screenshots: `reports/phase6/`.
- No backend source/schema, model, preprocessing, feature order, threshold, SHAP artifact or held-out metric was modified. The exact next step is normal review of the frontend changes; no Atlas retry, persistence write, commit or deployment was performed.

## Dynamic Prediction Analytics Dashboard — complete (2026-12-02)
- Added `GET /predictions/stats?range=7d|30d|all`. PyMongo Async aggregation returns saved-history totals, class 0/1 counts and positive rate, UTC daily counts, single/batch counts, and ten estimated-probability buckets. Aggregation does not expose or load borrower snapshots; database-unavailable responses remain HTTP 503.
- Overview now displays four saved-history KPI cards and outcome, UTC trend, source and probability charts with date selection, manual refresh, last-updated time and 30-second polling. Single/batch save events and deletions refresh the stats. Unsaved inference requests do not contribute. Existing offline test metrics stay separately labeled.
- Live Atlas validation: the optional aggregation integration test inserted three synthetic records, validated class/source/date/bucket aggregation and delete-driven count changes, and deleted all temporary documents in `finally`. The live API returned HTTP 200 for the stats endpoint. Chrome CDP created a synthetic opt-out prediction; Overview refreshed from baseline 5,623 to 5,624, then refreshed back after deletion. Borrower input was not stored in this browser check.
- Backend: `compileall` passed; full suite with `backend/.env` loaded: **49 passed, 0 failed, 0 skipped**, one existing Starlette `TestClient`/httpx deprecation warning. The stats-focused live MongoDB module passed **11 tests**, including the Atlas aggregation test.
- Frontend: `npm run typecheck`, `npm run lint`, `npm test` (**15 passed across 5 files**) and `npm run build` passed.
- Responsive browser verification: 1440×900, 768×1024 and 390×844; 4 live KPI cards visible, no document horizontal overflow, zero console errors and zero failed network requests. Screenshots: `reports/qa/prediction-analytics/overview-live-{desktop,tablet,mobile}.png`.
- No model, threshold, preprocessing, SHAP artifact, metric, backend API contract other than the additive stats route, or frontend prediction logic was modified. Temporary browser prediction was deleted and the original aggregate total was restored.

## Verified in the workspace
- The immutable pipeline, preprocessing, model files, threshold `0.16866935789585114`, SHAP artifacts, input feature order, reports and held-out metrics are unchanged.
- FastAPI uses PyMongo `AsyncMongoClient` through an async lifespan. It configures `MONGODB_URI` and `MONGODB_DATABASE`, pings MongoDB, creates four prediction indexes plus the batch-summary index, and closes the client on shutdown.
- Prediction history uses separate `predictions` and `prediction_batches` collections, UUID identifiers, UTC timestamps, default-off history/snapshot/SHAP consent, ID/date/class/source filters, pagination, lazy detail, batch grouping and deletion.
- `/health` reports model, SHAP and MongoDB states separately. Prediction and explanation routes remain available when MongoDB is unconfigured or unavailable; history endpoints return `503`.
- `docker-compose.yml` now provides an optional local MongoDB service. No MongoDB URI or credentials are committed.
- PostgreSQL runtime code and dependencies have been removed. The Phase 3 React foundation is integrated with the existing FastAPI contracts in Phase 4.

## Test log
- `cd backend && .venv/bin/python -c "import pymongo; from pymongo import AsyncMongoClient; print(pymongo.version)"`: **4.20.2**.
- `cd backend && .venv/bin/pytest -q`: **44 passed, 1 skipped, 1 warning**. The skipped test is the opt-in live MongoDB round trip because `MONGODB_URI` is unset. The warning is the existing Starlette `TestClient`/httpx deprecation.
- Tests cover the 38 Phase 1 model/API/SHAP contracts plus mocked MongoDB lifespan/index setup, health status, opt-out and opt-in snapshots, pagination/filtering, record retrieval/deletion, batch persistence, invalid/PII input rejection, unconfigured and unreachable database behavior. `compileall` succeeded and OpenAPI verification found all nine expected paths.
- At Phase 2 completion, no live MongoDB/Atlas connection had been attempted or claimed.

## Phase 3 frontend foundation — complete
- Scaffolded React 19 + TypeScript 6 + Vite 8 + Tailwind CSS 4, React Router 7, Lucide React and Recharts. TypeScript strict mode and ESLint flat config are enabled.
- Added responsive app shell, desktop/mobile navigation, route-level code splitting, accessible page headings, reusable buttons, fields, cards, badges, data table, metric cards, and loading/error/empty/pending states.
- Implemented Overview, New Assessment, Batch Assessment, Prediction History, Model Insights, and System Information page foundations. No page makes backend requests; pending states are explicit.
- Overview/Insights import the actual final test metrics, confusion matrix and global SHAP importance from repository artifacts. History and live monitoring remain empty. No customer or prediction examples were created.
- Added a typed centralized API client configured through `VITE_API_BASE_URL`; this contract is not used by pages until Phase 4.
- Responsive CSS includes tablet/mobile breakpoints and reduced-motion support. Browser automation was not available; route SSR/module smoke checks and responsive breakpoint checks were run instead.

## Frontend checks
- `cd frontend && npm install` (React, React DOM, React Router, Lucide React, Recharts, Vite, TypeScript, Tailwind, ESLint and types): completed; npm audit reported **0 vulnerabilities**.
- `cd frontend && npm run typecheck`: passed.
- `cd frontend && npm run lint`: passed.
- `cd frontend && npm run build`: passed; Vite production build emitted route chunks with no chunk-size warning.
- Dev-server smoke check on port 4178: all six routes returned the SPA shell; App, Overview, Insights, evaluation data and CSS modules returned HTTP 200.
- React server-render smoke check: all six page headings and shared shell rendered.
- Responsive source check: 1160px, 900px and 680px breakpoints plus reduced-motion rule present.
- An initial typecheck identified missing Node types for Vite config; `@types/node` was added and the final checks pass.

## Phase 4 frontend/API integration — complete
- Connected the typed client to actual `/health`, `/model-info`, `/predict`, `/predict/batch`, `/explain`, and paginated/filterable prediction history endpoints. The client reports HTTP/network errors and preserves structured `/health` data when the API returns `503`.
- Overview and System Information now report live API, model, SHAP, and MongoDB states independently. Model Insights displays the repository's verified offline metrics, confusion matrix, and global SHAP artifact; it does not turn them into live activity.
- Individual assessments validate all ten fields before submission, show actual predictions with the returned exact threshold and horizon, label probabilities uncalibrated, and request per-record SHAP only on user action. Saving history is opt-in; saving input snapshots is a separate opt-in.
- Batch Assessment validates CSV headers and row values, enforces the 500-row and 2 MB client limits, submits valid rows, retains invalid-row details, and downloads only API-returned predictions with source row numbers.
- Prediction History implements backend filters, pagination, record retrieval, and confirmed deletion. Empty history and unavailable MongoDB are distinct states.
- No backend changes were required: model-only inference and explanation already work without MongoDB. An actual `TestClient` smoke check with `mongodb_uri=None` returned HTTP 200 for health, model info, prediction, and explanation; prediction was not persisted; history returned HTTP 503. The prediction threshold matched `/model-info`.
- Frontend automated coverage includes typed API requests/errors, form validation, individual prediction/SHAP, CSV validation and batch submission, history empty/unavailable/retrieval/delete, and result CSV output. Test fixtures are isolated to automated tests.

## Phase 4 checks
- `cd frontend && npm ci`: completed; **0 vulnerabilities**.
- `cd frontend && npm run typecheck`: passed.
- `cd frontend && npm run lint`: passed.
- `cd frontend && npm test`: **12 tests passed** across 4 files.
- `cd frontend && npm run build`: passed; production Vite bundle generated.
- `cd backend && .venv/bin/python -m pytest -q`: **44 passed, 1 skipped, 1 warning** (optional live MongoDB test skipped; existing Starlette TestClient/httpx deprecation warning).
- Backend no-database smoke script: passed for `/health`, `/model-info`, `/predict`, `/explain`, and `/predictions` unavailable behavior. No Atlas URI was supplied; no live database connection or browser verification is claimed.

## Production and deployment limits
- Dockerfiles and Apple Silicon Compose configuration are prepared and statically validated; Docker is not installed in this workspace, so image builds, container startup and runtime behavior are unverified.
- Public deployment is out of scope and was not attempted. Deployment security/configuration has not been reviewed.

## Current status and next action
Phases 7–8 and the website-wide typography improvement are complete; no additional implementation phase is defined. Review the public pages and final typography captures in `../reports/qa/typography/` as part of normal handoff. Docker runtime validation remains pending Docker Desktop. No commit or deployment was performed; never commit `.env`.

## Atlas connection verification — 2026-12-02
- `test -f backend/.env`: passed. `git check-ignore -q backend/.env`: passed. The file contents and setting values were not printed.
- `Settings.from_env()` compared against `dotenv_values('.env')`: `MONGODB_URI` and `MONGODB_DATABASE` were both non-empty and both matched the file. Only booleans were printed; no values were exposed.
- Real `DatabaseManager.initialize()` (PyMongo `AsyncMongoClient`) attempted `await client.admin.command("ping")`: failed with `ServerSelectionTimeoutError`. Safe classification found a TLS handshake alert; certificate verification failure, peer-close, and wrong-protocol indicators were absent. The server did not respond to ping, so `crediscope`, `predictions`, required indexes, and temporary CRUD could not be verified. No temporary record was written.
- URI-gated live test `tests/test_mongodb.py::test_optional_live_mongodb_round_trip`: **1 failed** with the same error category; output was captured and credentials were not printed.
- Full backend suite with the live URI enabled did not complete within 20 seconds; output was suppressed. With live URI opt-in disabled, the MongoDB test module was **6 passed, 1 skipped, 1 warning**, and the full backend suite was **44 passed, 1 skipped, 1 warning**. The skip is the live round-trip test. The warning is the existing Starlette `TestClient`/httpx deprecation.
- Diagnosis: the connection fails during TLS negotiation before MongoDB returns a ping response. Review the Atlas endpoint/cluster state, network access allowlist, and any outbound firewall or TLS-inspecting proxy. This result does not identify which of those caused the handshake alert.
- No ML artifacts or model configuration were changed. No Atlas connectivity, index verification, or CRUD success is claimed.

## Phase 5 local end-to-end QA — 2026-12-02
- Ran backend regression database-disconnected: **44 passed, 1 skipped**, one existing Starlette `TestClient`/httpx deprecation warning. The skip is the optional live MongoDB test.
- Ran `npm ci`, TypeScript, ESLint, all frontend tests (**12 passed across 4 files**), production build, and full `npm audit` (**0 vulnerabilities**).
- Started real FastAPI and Vite processes on loopback with MongoDB disabled and `VITE_API_BASE_URL` explicitly set to the running API origin. Verified real health/model-info/predict/batch/explain/validation/history behavior and CORS.
- Chrome 158 headless browser automation verified all six routes, navigation, unknown-route redirect, required-field validation, actual synthetic single prediction and SHAP explanation, CSV validation/batch prediction/download, history unavailable, and live system health. No mock API responses were used in the running app.
- Responsive browser checks at 1440×900, 768×1024, and 390×844: all 18 page/viewport combinations had no document-level horizontal overflow. Captured 24 screenshots under `reports/qa/screenshots/`.
- Console/network audit: zero console errors, uncaught exceptions, warnings, failed asset loads, or unexpected HTTP errors. Expected `/predictions` HTTP 503 responses were shown as unavailable. Basic DOM accessibility scan found no unlabeled controls, unnamed buttons, or missing image alt attributes.
- Fixed stale global API status copy, stale System Information MongoDB copy, and the missing favicon found during browser QA.
- Compared 29 tracked model, preprocessing, SHAP, and report files byte-for-byte against `HEAD`: no differences. Threshold remains `0.16866935789585114`; feature order and held-out metrics/confusion matrix remain unchanged.
- Live Atlas history CRUD is **BLOCKED** pending TLS/network resolution. No repeated Atlas attempt, database write, deployment, or cloud resource creation occurred during this QA.

## Phase 3.5 Premium UI Refinement — complete
- Refined the shared React visual system in `frontend/src/styles.css`: warmer off-white canvas, deep navy hierarchy, restrained teal accents, larger readable typography, aligned surfaces, more legible tables/forms, refined responsive navigation, focus/hover states, and reduced-motion support. No frontend behavior, API contract, data, or model code changed.
- Visually reviewed all six routes in Chrome 158 through DevTools Protocol at 1440×900 and 390×844. Also checked 768×1024. Browser captures: 24 screenshots in `reports/ui-review/` including the twelve requested page/viewport captures, tablet references, and the actual assessment result and batch result states.
- Browser workflows used synthetic input against the running local FastAPI app with MongoDB unset: required-field validation, actual prediction, individual SHAP explanation, CSV validation, actual batch prediction/download, mobile navigation, history unavailable state, and model/system status all passed. The prediction result displayed the complete threshold without wrapping after a final visual correction.
- Responsive check: all 18 page/viewport combinations (six pages × three sizes) had no document-level horizontal overflow. Console audit: 0 errors, 0 warnings, 0 uncaught exceptions, 0 failed asset loads, and 0 unexpected HTTP errors. Expected history `503` responses were handled as unavailable.
- Frontend checks after final styling: `npm run typecheck` passed; `npm run lint` passed; `npm test` — 12 passed across 4 files; `npm run build` passed.
- Live MongoDB history remains unavailable and was not retried. No real borrower data, persistence, backend changes, or model/artifact changes were involved.

## Final local run — 2026-12-02
- Backend compilation: `MONGODB_URI='' .venv/bin/python -m compileall -q app tests` passed. Full backend suite: `MONGODB_URI='' .venv/bin/python -m pytest -q` — **44 passed, 1 skipped, 1 existing Starlette/httpx deprecation warning**; optional live MongoDB test skipped.
- Backend startup verified artifact loading (XGBoost v1.0.0, threshold `0.16866935789585114`, expected SHAP background). Direct HTTP checks passed: `/health` 200 with model/SHAP ready and MongoDB `not_configured`; `/model-info` 200; synthetic `/predict`, `/explain` (15 contributions), and `/predict/batch` 200; invalid delay code 98 returned 422; `/predictions` returned the expected 503. `POST /predict?persist=true` returned `persisted=false` with a persistence warning. CORS preflight from `http://127.0.0.1:5173` returned 200 for the real API origin.
- Frontend dependency verification: `npm ci` passed. `npm run typecheck`, `npm run lint`, `npm test` (**12 passed, 4 files**), `npm run build`, and `npm audit` (**0 vulnerabilities**) passed.
- Started FastAPI at `http://127.0.0.1:8000` with `MONGODB_URI` empty and Vite at `http://127.0.0.1:5173` with `VITE_API_BASE_URL=http://127.0.0.1:8000`. Both processes remain running.
- Chrome 158 CDP browser verification: all six routes and navigation passed; actual synthetic prediction/SHAP, CSV validation/batch prediction/download, history-unavailable state, and live model/system information passed. Checked 18 page/viewport combinations at 1440×900, 768×1024, and 390×844; **0 horizontal overflows**. Console errors/warnings/exceptions, failed asset loads, and unexpected HTTP errors: **0**. Expected history 503 responses were handled explicitly.
- Captured 24 final screenshots under `reports/final-run/`, including all six pages at desktop and mobile, tablet references, and assessment/batch result states. No backend, database architecture, model, threshold, SHAP, or metric changes were made.
- Remaining limitation: live Atlas connectivity/history CRUD remains blocked by the prior TLS handshake failure. Atlas was not attempted in this run. Full evidence is in [`reports/qa/FINAL_RUN_REPORT.md`](../reports/qa/FINAL_RUN_REPORT.md).

## Green financial dashboard visual transformation — complete (2026-12-02)
- Replaced the previous navy visual framework with the new user-supplied reference: 232px deep-teal desktop sidebar, emerald active state, off-white canvas, white softly-shadowed panels, compact green KPI cards, and consistent two-column analytics/lower content layout across all six pages.
- Overview shows actual exported ROC-AUC, PR-AUC, recall and F1, the held-out metric comparison and confusion matrix, honest recent-history unavailable state, and actual API/model/SHAP/MongoDB health. Insights uses exported evaluation and SHAP artifacts only. No fake activity or metrics were introduced.
- Refined shared assessment, batch, history and system layouts while preserving all typed API calls, form/CSV validation, consent defaults, prediction and SHAP workflows, history CRUD controls, and download behavior. No backend, model, threshold, SHAP artifact or evaluation metric was modified.
- Chrome 158 automation against the real local API with MongoDB disabled: all six pages passed at 1440×900, 768×1024 and 390×844 (18 combinations); 0 document overflow, console errors/warnings, uncaught exceptions, failed loads, or unexpected HTTP errors. DOM scan found 0 unlabeled form controls, unnamed buttons, or images missing alt text.
- Verified navigation and invalid-route redirect; required-field validation; synthetic live prediction and on-demand SHAP; default-off persistence consent; real CSV batch predictions with invalid-row feedback and CSV download; MongoDB unavailable history; live API/model/system information.
- Frontend checks: `npm run typecheck`, `npm run lint`, `npm test` (**12 passed across 4 files**), `npm run build`, and `npm audit` (**0 vulnerabilities**) all passed. Existing FastAPI and Vite processes remain on `http://127.0.0.1:8000` and `http://127.0.0.1:5173`.
- Captures: 24 screenshots in `reports/final-design/`, including every page at all three sizes and actual assessment/batch results. Overview dimensions verified: desktop 1440×900, tablet 768×1024, mobile 390×844.
- MongoDB remains unconfigured in the running app; live history CRUD is blocked by the previously recorded Atlas TLS handshake. No Atlas retry, database write, deployment, or commit occurred.

## Live MongoDB Atlas integration verification — passed (2026-12-02)
- Loaded the existing ignored `backend/.env` into the backend process without displaying its contents. The local FastAPI server was restarted with that configuration. `/health` reports `mongodb_configured=true`, `mongodb_connected=true`, `mongodb_status=connected`; model and SHAP report ready.
- PyMongo Async `ping` succeeded against database `crediscope`. The `predictions` collection was present. Verified all required index names and ordered keys: `(created_at DESC, _id DESC)`, `(predicted_class ASC, created_at DESC)`, and `(source ASC, created_at DESC)`.
- The URI-gated live integration test `tests/test_mongodb.py::test_optional_live_mongodb_round_trip` passed (**1 passed**, one existing Starlette/httpx deprecation warning). Its temporary marker record is removed in a `finally` block.
- Against the live API, created two synthetic predictions through `POST /predictions`, retrieved both by ID, found both via paginated `GET /predictions`, and inspected raw MongoDB documents. Default opt-out stored `save_input_snapshot=false` and `input_snapshot=null`; explicit opt-in stored exactly the ten synthetic input features. Deleted both and verified each subsequent retrieval returned 404. Cleanup was in `finally` and completed for both records.
- Verified the actual React Prediction History page in headless Chrome 158 against the live API: the temporary record appeared, detail retrieval showed metadata-only opt-out, deletion refreshed the page, and backend retrieval returned 404. The UI verification record was also cleaned up in `finally`.
- Complete backend suite with the existing `.env` loaded: **45 passed, 0 failed, 0 skipped**, one pre-existing Starlette `TestClient`/httpx deprecation warning (`83.78s`). No credentials were printed.
- The earlier TLS-handshake blocker is superseded by this successful ping and CRUD verification. All temporary records from these checks were deleted. No model, preprocessing, threshold, SHAP artifact, metric, or API contract changed. The frontend/API processes remain available locally; no commit or deployment was performed.

## Final production-preparedness QA — complete (2026-12-02)
- Git status was inspected first; all pre-existing working-tree changes were preserved. No commit, reset, revert or deployment was performed.
- Full backend suite with `backend/.env` loaded: `backend/.venv/bin/python -m pytest -q --tb=no` — **45 passed, 0 failed, 0 skipped**, one existing Starlette `TestClient`/httpx deprecation warning (74.86s).
- Frontend: `npm ci` passed; `npm run typecheck`, `npm run lint`, `npm test` (**12 passed across 4 files**), `npm run build`, and `npm audit` (**0 vulnerabilities**) passed. The responsive CSS fix was followed by another full frontend check run.
- Started/restarted real FastAPI and Vite services with Atlas configuration loaded only in backend environment and `VITE_API_BASE_URL=http://127.0.0.1:8000`. Current URLs: API `http://127.0.0.1:8000`, UI `http://127.0.0.1:5173`; both remain running.
- Chrome 158 CDP end-to-end pass: actual single prediction with explicit history opt-in; input snapshot stayed opted out; individual SHAP; synthetic CSV with two valid rows and one invalid row; real batch prediction and downloaded CSV; MongoDB create/list pagination/detail/delete; Model Insights; System Information and live health. All checks passed. Temporary pagination and prediction records were deleted (22 records); post-delete retrieval returned 404. CSV/download test files were removed.
- Chrome layout checks covered all six routes at 1440×900, 768×1024 and 390×844 (**18 combinations**). An initial history-table check exposed document horizontal scrolling at tablet width; `html { overflow-x: clip }` now contains that scroll to the table region. Re-run: body width fits all viewports; no page-level overflow. Browser reported **0 console errors, 0 warnings, 0 uncaught exceptions, 0 failed network requests or HTTP error responses**.
- Basic accessibility scan across all routes/viewports: **0 unlabeled controls, 0 unnamed buttons, 0 images missing alt**, and each page had a main landmark and h1. This was a DOM scan, not a full WCAG audit.
- Final screenshots: 21 PNGs in `reports/qa/final-production/`; includes each of six routes at desktop/tablet/mobile plus live history and assessment/batch result captures. The live history capture shows temporary synthetic QA rows; all were removed after capture.
- Secret/artifact checks: `backend/.env` exists, is Git-ignored and is not tracked; no MongoDB credential URI pattern was found in Git-indexed or non-ignored candidate files. SHA-256 comparison against `HEAD` found all **29 tracked model, preprocessing, SHAP and report artifacts unchanged**. Threshold remains `0.16866935789585114`; all 14 model columns remain in saved order; final metrics match `model_config.json` and exported metric CSV.
- Added ARM64 Dockerfiles for backend/frontend, nginx SPA config, `.dockerignore` secret exclusions, and Compose services bound to loopback with an optional `local-db` profile. YAML/build wiring validated statically. `docker` is not installed (`command not found`), so image build, Compose startup, and container runtime checks are **not run**.
- Remaining limitation: container runtime verification requires Docker Desktop on the Mac Mini. Public deployment remains out of scope. See [`reports/qa/FINAL_REPORT.md`](../reports/qa/FINAL_REPORT.md).
