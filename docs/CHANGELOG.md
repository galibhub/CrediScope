# Changelog

## 2026-12-07 — Local showcase preparation
- Diagnosed current Atlas connectivity and database selection. Used the empty historical `crediscope_staging` database for synthetic live checks; preserved all records in `crediscope`.
- Added a secret-safe MongoDB preflight/CRUD checker, loopback local starter, placeholder environment template, synthetic batch CSV, and `SHOWCASE_LOCAL_SETUP.md`.
- Verified actual individual XGBoost/SHAP, history refresh, analytics, and mixed-validity batch persistence in the browser. Removed all three synthetic saved predictions afterward.
- Backend **58 passed / 2 URI-gated skips**, live MongoDB tests **2 passed**, frontend **58 passed across 15 files** plus typecheck/lint/build/audit. Starter readiness and Ctrl-C cleanup passed.

## 2026-12-07 — Full audit, readiness, and deployment integration review
- Audited the current source, data/model contract, MongoDB lifecycle, security posture, and fetched GitHub branches. Added explicit Vercel CORS support and quoted/whitespace-separated allowlist parsing without wildcard origins.
- Separated process liveness from full readiness. `/health` and `/health/ready` now return 503 when MongoDB is unconfigured/unavailable; prediction and SHAP remain usable, while history correctly remains unavailable.
- Verified backend **58 passed / 2 live-write skips**, frontend **58 passed across 15 files**, typecheck, lint, build, npm/pip dependency audits, and local synthetic API behavior. No live database writes or model/artifact changes.
- Documented external Render hostname inconsistency and timeout, unresolved live MongoDB cause, branch history comparison, and deployment steps in `reports/qa/`.
- Created tested integration merge `f91ce38` with both unrelated history tips as parents and the reviewed application tree. The isolated merged worktree passed the complete backend and frontend checks; non-force pushes and fetch/`git ls-remote` verification updated `origin/main` through `663bb70` and a final report-only commit.
- Fast-forwarded the original linked local `main` checkout after the push, preserving its pre-existing untracked development environment and helper script.

## 2026-12-04 — Final UI/UX implementation
- Refined contrast and type hierarchy, reduced persistent prototype/status wording, added first-use overview guidance, improved batch repair directions and history filter visibility, and moved intermediate-width workspace navigation to the accessible drawer.
- Landing CTAs now distinguish Open Workspace from Explore a Synthetic Example. System Information remains the detailed operational status destination; no API/model/data behavior changed.
- Verified 50 route/viewport combinations across five widths and ten routes at 720px; no document overflow. Keyboard focus, drawer navigation, browser history, form labels, screen-reader chart naming, and console/network state were checked. Frontend typecheck, lint, 55 tests and production build passed.
- Full report and visual comparison: `reports/qa/FINAL_UI_UX_IMPLEMENTATION_REPORT.md`. Screenshots: `reports/qa/ui-ux-final/`.

## 2026-12-04 — Website design/UX audit (documentation only)
- Added `reports/qa/WEBSITE_DESIGN_UX_AUDIT.md` with page inventory, product/design scorecard, measured contrast pairs, content classification, prioritized findings and future roadmap.
- Verified ten routes at five browser widths, landing HTTP 200 and healthy live `/health`. No application code, environment, model, API, or database content changed.

## 2026-12-04 — Plain-language predicted-class wording
- Replaced technical response labels in result surfaces with exact class-dependent titles and descriptions. Central mapping is used by new/demo assessment, history, overview recent activity, PDF, batch table/CSV, and scenario comparison.
- Actual score remains visible; class selection and threshold remain unchanged. Frontend **55 tests across 14 files**, typecheck and lint passed.

## 2026-12-04 — Human-friendly prediction explanation
- Reframed individual and historical SHAP around a simple plain-language summary, verified input values/meanings, explicit push-up/push-down directions, and a collapsible full technical view with raw class-1 log-odds and additivity residual.
- Shared summary generation across new assessments, saved history, scenario comparison and PDF; unknown engineered factors are explicitly unverified. No business risk bands or causal wording added.
- Frontend typecheck/lint/build passed; **53 tests across 13 files passed**. Model, API, database and stored records unchanged.

## 2026-12-03 — Correct Home navigation in active local app
- Found that port 5173 served the duplicate `/Users/galib/Downloads/CrediScope-main` checkout. Replaced it with the current repository's Vite server on port 5173.
- Moved visible Home navigation above the Workspace group, added a home icon and accessible label, and retained the logo link to `/`. Home and Overview remain separate routes.
- Verified desktop/mobile browser navigation, nested-route refresh, and back/forward; navigation tests **5 passed**, typecheck/lint passed. No backend or stored-data changes.

## 2026-12-03 — Final product refinement
- Fixed CrediScope logo and explicit Home navigation to return to the public landing page; added mobile drawer Escape/focus support and route tests.
- Added client-generated PDF reports for new and saved assessments and a live what-if comparison that opts out of persistence. The report includes SHAP only when a matching individual explanation is available.
- Improved batch guidance, template/sample download choices, rejected-row export, and successful-result CSV coverage. Added a shared platform health/model-info provider and clarified the model card/methodology.
- Verification: backend 56 passed, 2 skipped; frontend typecheck/lint/build passed and 51 tests across 13 files passed. API/MongoDB/model/SHAP checks were read-only; synthetic prediction, 2-row batch, SHAP, and what-if used persistence off. 24 browser route/viewport combinations rendered without horizontal overflow.
- No model or data change; no user history write/delete, commit, push, or deployment. Full report: `reports/qa/FINAL_IMPLEMENTATION_REPORT.md`.

## 2026-12-03 — Workspace workflow refinement
- Added clear Workspace/Platform navigation labels and a current-page context strip to the application shell.
- Added valid-required-field progress and direct section navigation to individual assessment. Added batch workflow stage cues for file selection, validation, and results; current state is exposed accessibly.
- Verified backend suite (**58 passed**, one pre-existing deprecation warning), frontend typecheck/lint/build, **36 frontend tests**, read-only live API/MongoDB/model/SHAP checks, and desktop/mobile browser captures. No prediction history writes/deletes or model changes were made.
- Visual references and remaining limitations are documented in `reports/qa/PRODUCT_REFRESH.md`.

## 2026-12-03 — Full-stack audit and reliability fixes
- Fixed FastAPI's local CORS defaults for both localhost and loopback on ports 5173 and 5174; added regression coverage for those origins and for rejecting unknown origins. Live preflight requests now return 200 from the active Vite port 5174.
- Added best-effort cleanup and regression coverage for partial MongoDB batch inserts on reported write failures. Prevented stale live-statistics responses from overriding a newly selected date range, with a race regression test.
- Added screen-reader data summaries for saved-history outcome, daily trend, source and estimated-probability charts.
- Raised test-only pytest from 8.4.2 to 9.0.3 after pip-audit identified an advisory; `pip-audit` and `npm audit` now report zero known vulnerabilities.
- Verification: backend **56 passed, 2 optional live-write tests skipped**, compile and dependency checks passed; frontend typecheck/lint/build passed and **36 tests across 9 files** passed. Chrome checked 10 routes at desktop/mobile sizes; actual synthetic single prediction/SHAP and batch prediction used persistence off. MongoDB health and history/statistics read-only endpoints returned healthy/HTTP 200. No database writes, deletes, commits or deployments were performed.
- Full severity-ranked findings and limitations are in `reports/qa/COMPLETE_AUDIT.md`.

## 2026-12-03 — Local development environment loading
- Confirmed backend already loads ignored `backend/.env` via `python-dotenv` using an absolute backend-project path; retained the existing MongoDB lifespan/client implementation and dependency.
- Added ignored `frontend/.env.local` pointing the Vite API client at `http://127.0.0.1:8000`; configured Vite to prefer loopback port 5173 and use the next available port if occupied.
- Existing `.env` and `.venv` resources were present and ignored. Existing processes occupied ports 8000, 5173 and 5174 and were not stopped. A Python settings check from `/tmp` confirmed dotenv loading with URI variables removed from the process environment; Vite served transformed API code with the expected base URL on 5173 and 5174. Current `/health` reports model/SHAP ready and MongoDB unavailable; no retry or database write was made.
- `npm run dev` was attempted but Vite refused a second process due to its existing project lock. The exact backend startup could not run because port 8000 is already occupied. No application tests were run.

## 2026-12-03 — Public research website and interactive demo
- Added public landing, About, Methodology, and Demo routes with a responsive public shell; moved the workspace to canonical `/workspace/...` routes and retained redirects for previous paths.
- Added editable synthetic demo presets that use the existing validation, actual `/predict` and same-input individual `/explain` responses, with all persistence options disabled and no history API calls.
- Used only exported evaluation data for public metrics and documented model limitations, synthetic examples, route structure, privacy behavior, and verification.
- Checks passed: frontend typecheck, lint, **34 tests across 8 files**, production build, and browser checks for ten routes at desktop/tablet/mobile sizes. A real synthetic demo response returned `persisted=false`; the individual SHAP endpoint returned 15 factors and saved-history totals were unchanged.
- No backend/API contract, database, model, preprocessing, threshold, SHAP artifact, or evaluation metric was changed.

## 2026-12-02 — Website-wide typography and readability
- Added locally bundled Inter Variable with a system fallback stack and centralized typography tokens spanning 14px metadata/secondary text through 28–32px page titles.
- Applied readable sizes and line spacing across all six pages and shared navigation, forms, cards, tables, buttons, badges, charts, notices, system panels, and prediction/SHAP explanations; retained the existing deep-teal and emerald design.
- Improved chart-label readability and muted-text/control contrast. Preserved responsive navigation and layout; the history table scrolls within its container instead of widening the page.
- Chrome checked every route at desktop (1440×900), tablet (768×1024), and mobile (390×844); 18 final captures with exact pixel dimensions are stored in `../reports/qa/typography/`. Captures use explicit DevTools device metrics to avoid headless CLI viewport/crop mismatches. A real synthetic model response and individual SHAP explanation were verified with all persistence consents off.
- Checks passed: TypeScript, ESLint, 29 frontend tests across 7 files, production build, and `git diff --check`. No model or prediction behavior changed.

## 2026-12-02 — Unified Prediction History and Historical Explainability
- Completed the three history views (All Predictions, Individual Assessments and Batch Assessments), with ID search, class/date filtering, pagination, batch expansion and individual/batch deletion.
- Added batch parent metadata in a separate MongoDB collection and one unique prediction record per valid CSV row; each child retains a unique UUID, batch ID and original row number. Statistics continue to aggregate individual records only.
- Added separate default-off history, input-snapshot and individual-SHAP consent controls. Saved SHAP contains attribution/explanation metadata but excludes transformed feature values; list endpoints omit snapshots and explanations.
- History detail now shows the actual saved interpretation and consented inputs, renders saved individual SHAP factors and top five when present, and explicitly states when historical SHAP cannot be reconstructed. Global SHAP is never substituted or recalculated from saved snapshots.
- Regression coverage: legacy/missing fields, independent consent combinations, batch IDs/grouping, CSV row associations, filters/pagination/deletion, statistics, and saved/missing SHAP.
- Checks: backend full suite **53 passed** (one existing Starlette deprecation warning); frontend **29 passed**, TypeScript, ESLint, production build, backend compile and diff checks passed. Isolated browser check confirmed MongoDB-unavailable remains distinct from empty history and mobile layout has no horizontal overflow.
- No model, preprocessing, feature order, threshold, SHAP reference artifact or evaluation metric was changed. The required backend suite ran its existing URI-gated MongoDB tests with temporary-record cleanup; no extra browser/manual persistence, commit or deployment was performed.

## 2026-12-02 — Phase 6 Human-readable individual prediction and SHAP explanation
- Reworked single-assessment results around the actual `/predict` response: dynamic class/score/threshold/horizon interpretation, threshold distance in percentage points, exact threshold value, submitted-input coverage, and explicit research/non-lending limitations.
- After each successful prediction, the frontend now automatically requests individual SHAP from `/explain`, independent of history persistence and input-snapshot consent. Failed requests can be retried without rerunning or saving the prediction.
- Added reusable feature mapping for `other__`/`payment__` transformed names, ten input fields, derived late-payment fields, and missingness indicators. Missing values stay “Not provided”; imputed/preprocessed values are not described as submitted inputs.
- Added separate score-increasing and score-decreasing factor lists, a top-five centered contribution chart ranked by absolute SHAP magnitude, correlation/derived-feature warnings, and expandable technical raw log-odds details. Global SHAP is explicitly labeled as evaluation-wide, not individual.
- Historical detail now explains that unsaved SHAP values cannot be reconstructed, including when an input snapshot was saved. No historical prediction is re-explained or fabricated.
- Verification: real saved-model synthetic profiles produced class 0 (score 0.011443) and class 1 (score 0.792018) against the unchanged threshold 0.16866935789585114, each with 15 live SHAP factors. Frontend checks: TypeScript, ESLint, **23 tests across 7 files**, and production build passed. Chrome verified both result classes, individual explanations, raw details and mobile layout; the two observed `/health` HTTP 503 responses were MongoDB-degraded health results while prediction and SHAP succeeded. Screenshots are in `reports/phase6/`.
- No backend schema/route, model, threshold, preprocessing, SHAP artifact or evaluation metric was changed.

## 2026-12-02 — Dynamic Prediction Analytics Dashboard
- Added `GET /predictions/stats` with `7d`, `30d` and `all` windows. MongoDB `$facet` aggregation returns class counts and positive rate, UTC daily totals, source counts and a ten-bin estimated-probability distribution without projecting borrower input snapshots.
- Added typed frontend statistics contracts and an Overview analytics workspace with dynamic saved-history KPIs, outcome/trend/source/probability charts, range selection, manual refresh and a 30-second refresh interval.
- Connected successful persisted single/batch predictions and history deletions to Overview refresh events; unsaved requests do not change saved-history statistics. Unavailable MongoDB remains an error state rather than zero counts.
- Added mock aggregation, empty/class 0/class 1/mixed/date-range/delete/privacy/unavailable coverage, frontend API and refresh-hook tests, and an opt-in live Atlas aggregation test with synthetic records and guaranteed cleanup.
- Verification: backend full suite with Atlas configured — 49 passed; frontend typecheck/lint/build passed and 15 tests passed. Chrome CDP verified live update after synthetic save and delete at 1440×900, 768×1024 and 390×844; no console errors, failed requests or document overflow. Screenshots: `reports/qa/prediction-analytics/`.
- The existing model, threshold, preprocessing, SHAP artifacts and evaluation metrics were not changed.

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

## 2026-12-02 — PostgreSQL-to-MongoDB Migration
- Replaced SQLAlchemy persistence with PyMongo `AsyncMongoClient`, initialized/closed through FastAPI lifespan and configured through `MONGODB_URI` / `MONGODB_DATABASE`.
- Added `predictions` collection initialization with timestamp, predicted-class, and source indexes; retained UUID API identifiers and the existing history endpoints/response contract.
- Preserved default opt-out borrower snapshots, explicit consent storage, history pagination/filtering/retrieval/deletion, and inference availability during MongoDB outages.
- Updated `/health` with separate model, SHAP, and MongoDB readiness; added mock-driven tests and an optional live MongoDB round-trip test gated by `MONGODB_URI`.
- Replaced the PostgreSQL Compose service with optional local MongoDB, updated `.env.example`, and removed PostgreSQL runtime dependencies and Alembic implementation files.
- Verification: `cd backend && .venv/bin/pytest -q` — 43 passed, 1 skipped (live MongoDB URI not supplied), 1 existing Starlette deprecation warning. No live connection was attempted.

## 2026-12-02 — Phase 3 Professional Frontend Foundation
- Scaffolded React 19, TypeScript 6 strict mode, Vite 8, Tailwind CSS 4, React Router 7, Lucide React, Recharts and ESLint; configured `VITE_API_BASE_URL` and a typed centralized API client without connecting pages to the backend.
- Implemented the responsive app shell and six page foundations: Overview, New Assessment, Batch Assessment, Prediction History, Model Insights and System Information.
- Added reusable accessible fields, buttons, cards, badges, page headings, tables, metric cards, loading/error/empty/pending states, responsive mobile navigation and route-level code splitting.
- Imported actual final test metrics, confusion matrix and global SHAP importance directly from repository artifacts. Kept live history and monitoring empty; no fake customer activity or predictions.
- Checks: npm install completed with 0 audit vulnerabilities; TypeScript, ESLint and production build passed; all six routes rendered in SSR smoke checks and returned the SPA shell in dev-server checks; responsive breakpoints/reduced-motion rules verified. No backend, model or report artifacts were changed.

## 2026-12-02 — Phase 4 Frontend and Backend API Integration
- Connected the centralized TypeScript API client to the existing FastAPI health, model info, prediction, batch, SHAP, history, retrieval and deletion routes.
- Replaced pending page foundations with live overview/system health, validated individual assessments, on-demand SHAP explanations, validated CSV batch processing with downloadable actual results, and paginated/filterable history with detail and confirmed deletion.
- Kept persistence opt-in and input snapshots behind a separate opt-in. Added explicit MongoDB-unavailable handling; model inference and explanations remain usable without an Atlas URI.
- Added API-client, validation, CSV, prediction/SHAP, batch and history tests. No backend source, model, threshold, reports or SHAP artifact was changed.
- Checks: frontend typecheck and lint passed; `npm test` — 12 passed; production build passed. Backend regression — 44 passed, 1 skipped, 1 existing warning. A no-database FastAPI TestClient smoke check verified health/model-info/predict/explain success and history HTTP 503. No live Atlas connection or browser verification was performed.

## 2026-12-02 — Phase 5 Local End-to-End QA
- Ran complete local backend regression with MongoDB disabled, frontend dependency install/typecheck/lint/tests/build/audit, real API/CORS checks, and Chrome 158 headless browser workflows at desktop/tablet/mobile sizes.
- Captured 24 screenshots in `reports/qa/screenshots/` and added `reports/qa/QA_REPORT.md` with detailed results and blockers.
- Browser QA identified and fixed stale API integration status copy, stale System Information database copy, and a missing favicon. Verified actual synthetic prediction, SHAP, batch results and CSV download without persistence.
- Compared all 29 tracked model, preprocessing, SHAP, and report files byte-for-byte against `HEAD`; no changes. No deployment or Atlas retry occurred during this QA.
- Live Atlas history CRUD remains blocked: prior live attempt failed during TLS handshake before ping; no indexes or live record operations are claimed.

## 2026-12-02 — Phase 3.5 Premium UI Refinement
- Refined the shared visual system across all six React pages with a warm-neutral canvas, navy typography/navigation, restrained teal accents, clearer typography and spacing, polished form/result/table/chart states, and responsive desktop/tablet/mobile layouts.
- Preserved all API integrations, TypeScript contracts, validation, prediction/SHAP behavior, and actual exported visualization data. Added no dependencies and made no backend or model changes.
- Verified in headless Chrome 158 at 1440×900, 768×1024, and 390×844; all routes loaded with no horizontal overflow. Captured 24 screenshots in `reports/ui-review/`.
- Checks: typecheck, ESLint, production build passed; frontend tests — 12 passed. Browser workflow confirmed actual synthetic prediction, SHAP, batch output/download, and disconnected-history state; no console errors, warnings, exceptions, failed assets, or unexpected HTTP errors.

## 2026-12-02 — Final Local Test and Run
- Re-ran backend compile and regression with MongoDB unset: 44 passed, 1 skipped (optional live test), and one existing Starlette/httpx deprecation warning. Direct live API checks verified health, model info, synthetic prediction, SHAP, batch prediction, invalid input, CORS, and history 503 behavior.
- Ran `npm ci`, TypeScript, ESLint, 12 frontend tests, production build, and `npm audit` (0 vulnerabilities); all passed.
- Started FastAPI and Vite on loopback and kept both processes running. Chrome 158 verified all six pages and actual synthetic workflows at desktop/tablet/mobile sizes; 18 responsive checks had no horizontal overflow and browser/network error counts were zero.
- Saved 24 captures to `reports/final-run/` and recorded evidence in `reports/qa/FINAL_RUN_REPORT.md`. Atlas was not retried; no model or backend architecture changes were made.

## 2026-12-02 — Green Financial Dashboard Transformation
- Replaced the prior visual framework with the supplied deep-teal/emerald dashboard language across all six pages: fixed sidebar, active navigation state, shared headers, compact metric cards, aligned analytics panels, and paired lower sections.
- Rebuilt Overview and Model Insights composition around actual exported evaluation metrics, confusion matrix, SHAP data, and real service status; history remains explicitly unavailable without MongoDB.
- Preserved all existing prediction, SHAP, CSV batch, history, consent, API and validation workflows. No backend, model, threshold, SHAP artifact, or evaluation data changes.
- Verified Chrome desktop/tablet/mobile layouts, all six routes and synthetic workflows; saved 24 screenshots in `reports/final-design/`. TypeScript, ESLint, 12 tests, production build, and npm audit (0 vulnerabilities) passed.

## 2026-12-02 — Final Production-Preparedness QA
- Ran backend regression with Atlas configured (45 passed, no skips) and frontend install, typecheck, ESLint, 12 tests, build and audit (0 vulnerabilities).
- Completed Chrome 158 end-to-end prediction, SHAP, batch CSV/download, live MongoDB persistence/history pagination/retrieval/deletion, model insights and system health. All six pages were checked at desktop/tablet/mobile sizes; fixed tablet document-level horizontal scroll and verified no browser/network errors.
- Added ARM64-oriented backend/frontend Dockerfiles, nginx SPA configuration, secret-excluding build ignores, and loopback-only Compose app services with optional local MongoDB and CORS origins for the container UI. Docker runtime was unavailable, so only static YAML/build wiring was checked.
- Recorded the complete evidence in `reports/qa/FINAL_REPORT.md`; saved 20 screenshots in `reports/qa/final-production/`. Verified `.env` ignore status and immutable model/artifact hashes.
