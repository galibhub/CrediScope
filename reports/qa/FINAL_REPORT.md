# CrediScope Final Production-Preparedness QA

Date: 2026-12-02  
Result: Local API/UI QA passed; container runtime remains unverified because Docker is unavailable.

## Worktree and configuration safety

- Inspected Git status before work and preserved the pre-existing Phase 2–5 changes. No reset, revert, commit or deployment was performed.
- `backend/.env` exists, is Git-ignored, and is not tracked. A scan of Git-indexed and non-ignored candidate files found no MongoDB credential URI patterns. Values were never printed.
- Runtime services used the existing ignored backend environment file. FastAPI health reported API/model/SHAP ready and MongoDB connected.

## Backend checks

- Command: `cd backend && set -a && source .env && set +a && .venv/bin/python -m pytest -q --tb=no`
- Result: **45 passed, 0 failed, 0 skipped**, one existing Starlette `TestClient`/httpx deprecation warning; 74.86 seconds.
- Atlas connectivity had already been verified independently: PyMongo Async ping succeeded, `crediscope.predictions` exists, and all required index names/key order were verified.
- Browser/API cleanup left no temporary test records: 21 pagination records plus the UI-saved assessment were deleted, and each delete was followed by a 404 retrieval check.

## Frontend checks

- `npm ci`: passed; 279 packages installed, 0 reported vulnerabilities.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm test`: **12 passed across 4 files**.
- `npm run build`: passed; Vite production assets generated.
- `npm audit`: **0 vulnerabilities**.

## Running application

- Backend: `http://127.0.0.1:8000` (FastAPI, configured from `backend/.env`).
- Frontend: `http://127.0.0.1:5173` (`VITE_API_BASE_URL=http://127.0.0.1:8000`).
- Both local processes remain running. The live Atlas connection was not repeatedly retried.

## Chrome end-to-end verification

Chrome 158 headless was driven through DevTools Protocol against the actual Vite app and FastAPI backend. No application API mocks were used.

- Single synthetic assessment returned an actual model prediction. History saving was explicitly enabled; input snapshot consent remained off.
- On-demand individual SHAP returned actual feature contributions.
- A synthetic CSV with two valid rows and one invalid row was uploaded. The two valid rows received real batch predictions; the invalid row was retained as invalid. The downloaded results CSV contained actual API predictions.
- MongoDB history displayed the persisted assessment, opened its detail record, paginated from page 1 to page 2 and back, and deleted the assessment through the UI. The API then returned 404 for that record.
- Model Insights rendered exported evaluation/SHAP data; System Information showed live API, model, SHAP and MongoDB status.
- All six routes were checked at 1440×900, 768×1024 and 390×844 (**18 route/viewport combinations**). No body-level horizontal overflow remained. A tablet history table exposed document-level scroll propagation on the first pass; root horizontal overflow was clipped while preserving the table's own scroll, then the full browser run passed.
- Final browser audit: **0 console errors, 0 warnings, 0 uncaught exceptions, 0 failed network loads or HTTP error responses**. Basic DOM scan: 0 unlabeled controls, 0 unnamed buttons, 0 images missing alt, and main/h1 present on every route. This is not a full WCAG audit.
- Final capture set: **21 PNGs** in [`final-production/`](final-production/), covering each route at all three sizes, live history, assessment result/SHAP and batch results. The live-history captures contain temporary synthetic QA records; these records were removed after capture.

Representative screenshots: [Overview desktop](final-production/overview-desktop.png), [Assessment result](final-production/assessment-result-desktop.png), [Batch results](final-production/batch-results-desktop.png), [Live history](final-production/history-live-desktop.png), [Model Insights](final-production/insights-desktop.png), and [System Information](final-production/system-desktop.png). Tablet and mobile captures use the same page-name suffixes.

## Model integrity

- SHA-256 compared **29 tracked model, preprocessing, SHAP and report files** with `HEAD`; all matched.
- Saved threshold remains exactly `0.16866935789585114`.
- Saved 14-column model feature order was verified unchanged.
- Final metrics match `model_config.json` and `reports/final_test_metrics.csv`: ROC-AUC 0.8633827338250976, PR-AUC 0.3917615657295974, precision 0.3431413178615831, recall 0.5655737704918032, F1 0.4271343822543204, accuracy 0.9012845015334014, balanced accuracy 0.7451115821795835, Brier 0.04815761386759491, log loss 0.1752365622455912, MCC 0.3907601209758897. Confusion matrix remains `[[19450, 1585], [636, 828]]`.
- No model, preprocessing, threshold, SHAP artifact, feature order, or evaluation metric was modified.

## Docker preparation and limits

- Added `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, Docker ignore files, and a Compose stack targeting native `linux/arm64` by default (overridable with `CREDISCOPE_PLATFORM`). App ports bind to loopback; backend env is injected from ignored `backend/.env`; an optional local MongoDB runs only with the `local-db` profile.
- Static YAML/build wiring and env-file exclusions passed Python YAML validation.
- `docker --version` returned `command not found`. Docker image builds, Compose startup, and container runtime behavior were therefore **not tested**.

## Unified history and explainability verification — 2026-12-02

- Backend: `cd backend && .venv/bin/pytest -q` — **53 passed**, one existing Starlette `TestClient`/httpx deprecation warning. `cd backend && .venv/bin/python -m compileall -q app tests` passed.
- Frontend: `cd frontend && npm test -- --run` — **29 passed across 7 files**. `npm run typecheck`, `npm run lint`, and `npm run build` all passed.
- `git diff --check` passed. The first regression attempt exposed a stale assertion expecting only three MongoDB indexes; it was updated to include the batch-row and separate batch-summary indexes, and the final full backend suite passed.
- Mock-backed integration tests verified three independent default-off consent choices, saved SHAP retrieval without transformed input values, missing SHAP/snapshot and backward-compatible records, unique batch and prediction IDs, original CSV row numbers, batch grouping, search/pagination/deletion, and that dashboard counts exclude separate batch metadata.
- The full backend suite reported no skips, so its two existing `MONGODB_URI`-gated round-trip/statistics checks also ran and cleaned their temporary documents. No separate browser/manual Atlas persistence was performed.
- Browser smoke test ran against an isolated FastAPI server on `127.0.0.1:8001` with `MONGODB_URI` empty and Vite on `127.0.0.1:5180`. `/health` confirmed model/SHAP ready and MongoDB not configured; history returned the expected `503` unavailable state rather than a false empty state. All Predictions/Individual/Batch views loaded; mobile document width was 375px at a 390px viewport. The browser test did not write records or contact Atlas.
- The smoke-test API initially rejected the temporary Vite origin under the project's default CORS allowlist; restarting that isolated process with the temporary origin resolved it. No repository CORS defaults were changed.
- No model, preprocessing, threshold, SHAP reference artifact, feature order or held-out evaluation metric was changed. No deployment or commit was performed.

## Interim findings and remaining limitations

- An early browser runner had a test-harness CSV download polling error; its temporary records were identified by their synthetic test signature and deleted. A subsequent full rerun passed and independently confirmed cleanup. This did not alter application records outside that test batch.
- Docker Desktop must be installed on the Mac Mini before validating ARM64 image builds or container startup.
- No public deployment was attempted. A full assistive-technology/WCAG audit and production security review are still out of scope.

## Website-wide typography and responsive verification — 2026-12-02

- Added self-hosted Inter Variable via `@fontsource-variable/inter`; the application uses an Inter-first system fallback stack and does not request fonts from a runtime CDN.
- Central CSS scale: page titles 28–32px; section headings 20px; card headings and prediction explanations 18px; body and controls 16px; form labels 15px; secondary, table, and metadata text 14px. Long explanations use 1.65 line-height.
- Updated the shared application shell/navigation, page headings, forms, cards, tables, controls, badges, notices, charts, current and historical prediction explanations, and system panels. Chart labels and muted-text contrast were improved without changing the established teal/emerald design.
- Chrome 158 checked all six routes at exact 1440×900, 768×1024, and 390×844 device metrics. The final 18 PNGs were captured with DevTools Protocol metrics overrides and individually verified at the requested pixel dimensions. This replaced an initial headless CLI capture where `--window-size=390,844` yielded a 390px output crop while the CSS viewport was 500px. The accurate 18-route matrix had no document-level horizontal overflow; the history table's wider content stays in its internal scroller. All six corrected mobile screenshots were visually inspected and show wrapped, unclipped headings, descriptions, cards and controls. Captures are in `typography/`.
- Live result check used synthetic inputs with all three consent checkboxes off. The actual FastAPI model returned Class 0, score 3.53%, and threshold 16.87%; `/explain` returned individual factors. On mobile, the interpretation paragraph rendered at 18px with 29.7px line-height and wrapped naturally. No history was saved.
- Frontend checks: `cd frontend && npm run typecheck` passed; `cd frontend && npm run lint` passed; `cd frontend && npm test -- --run` — **29 passed across 7 files**; `cd frontend && npm run build` passed; `git diff --check` passed.
- A targeted visible-text contrast scan across the six routes found no sampled foreground/background pair below 4.5:1. This was not a full WCAG audit.
- No backend, API, database, consent behavior, prediction logic, model, preprocessing, threshold, SHAP artifact, or evaluation metric changed. No commit or deployment was performed.
