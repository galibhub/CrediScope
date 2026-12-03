# CrediScope End-to-End QA Report

**Run date:** 2026-12-02  
**Scope:** Local database-disconnected application, browser workflows, responsive layout, regression suites, and model-artifact integrity.  
**Result:** Frontend/backend local workflows passed. Live MongoDB history CRUD is **BLOCKED** pending Atlas TLS connectivity.

## Runtime under test

- Backend: real FastAPI/Uvicorn at `http://127.0.0.1:8000`, started with `MONGODB_URI` explicitly empty. No credentials were printed.
- Frontend: real Vite dev server at `http://127.0.0.1:5173`, with `VITE_API_BASE_URL=http://127.0.0.1:8000`.
- Browser: Google Chrome 158 headless, automated over Chrome DevTools Protocol. Playwright/Selenium packages were not installed; the installed Chrome browser was used directly.
- Assessment and CSV data were synthetic. History remained empty/unavailable; no history records were fabricated or saved.

## Automated test results

| Check | Result |
|---|---|
| `cd backend && MONGODB_URI='' .venv/bin/python -m pytest -q` | **44 passed, 1 skipped**, 1 existing Starlette `TestClient`/httpx deprecation warning. The optional live MongoDB test was skipped. |
| `cd frontend && npm ci` | Passed; 0 vulnerabilities reported during installation. |
| `cd frontend && npm run typecheck` | Passed. |
| `cd frontend && npm run lint` | Passed. |
| `cd frontend && npm test` | **12 passed** across 4 test files. |
| `cd frontend && npm run build` | Passed; Vite production build completed. |
| `cd frontend && npm audit` | **0 vulnerabilities.** |

### Failed and skipped checks

- No backend regression or frontend automated test failed in the final database-disconnected runs.
- The optional live MongoDB test was skipped in the disconnected suite. Its previous URI-enabled attempt failed with `ServerSelectionTimeoutError` during a TLS handshake.
- A full-suite run with the live URI enabled exceeded the 20-second QA timeout. The complete disconnected backend regression then passed as shown above.
- Live history CRUD was not performed because the Atlas connection was already known to be blocked; this QA did not retry Atlas.

## Real API checks

These requests reached the running FastAPI process; the browser run also recorded real `/predict`, `/predict/batch`, and `/explain` requests.

| Request/check | Result |
|---|---|
| `GET /health` | HTTP 200; model and SHAP ready; MongoDB `not_configured`. |
| `GET /model-info` | HTTP 200; model info and saved threshold returned. |
| `POST /predict` | HTTP 200; synthetic input returned a prediction; `persisted=false`. |
| `POST /predict/batch` | HTTP 200; one valid synthetic row returned an actual prediction. |
| `POST /explain` | HTTP 200; actual per-input SHAP factors returned. |
| Invalid delay code `98` to `/predict` | HTTP 422. |
| `GET /predictions` without MongoDB | HTTP 503, as expected. |
| CORS preflight from `http://127.0.0.1:5173` to `/predict` | HTTP 200; origin and POST allowed. |

The running app used the environment-provided API base URL and issued no mock prediction responses. The prediction completed with history consent off, and the UI did not claim it was saved.

## Browser verification

All six pages loaded and were reachable through app navigation: Overview, New Assessment, Batch Assessment, Prediction History, Model Insights, and System Information. An invalid route redirected to Overview.

- Form validation blocked submission with required values missing.
- A synthetic single assessment returned an actual model result; the actual SHAP explanation rendered with log-odds direction and non-causal limitations.
- A synthetic CSV with one valid and one invalid row showed the invalid row and submitted only the valid row. The actual batch result downloaded as `reports/qa/downloads/crediscope-batch-results.csv`.
- Prediction History showed **MongoDB history unavailable** on HTTP 503. No history was displayed or fabricated.
- System Information showed live API/model/SHAP status and MongoDB as not configured for this run.
- Mobile navigation opened and navigated successfully.

### Responsive checks

Each page was checked at **1440 × 900**, **768 × 1024**, and **390 × 844**. All 18 page/viewport checks found no document-level horizontal overflow. The batch results table uses its intended local horizontal scroll on mobile. The assessment and batch result states were also captured at all three sizes.

### Screenshots

Overview: [desktop](screenshots/overview-desktop.png) · [tablet](screenshots/overview-tablet.png) · [mobile](screenshots/overview-mobile.png)  
Assessment form: [desktop](screenshots/assessment-desktop.png) · [tablet](screenshots/assessment-tablet.png) · [mobile](screenshots/assessment-mobile.png)  
Assessment result and SHAP: [desktop](screenshots/assessment-result-desktop.png) · [tablet](screenshots/assessment-result-tablet.png) · [mobile](screenshots/assessment-result-mobile.png)  
Batch upload: [desktop](screenshots/batch-desktop.png) · [tablet](screenshots/batch-tablet.png) · [mobile](screenshots/batch-mobile.png)  
Batch results: [desktop](screenshots/batch-results-desktop.png) · [tablet](screenshots/batch-results-tablet.png) · [mobile](screenshots/batch-results-mobile.png)  
Prediction History: [desktop](screenshots/history-desktop.png) · [tablet](screenshots/history-tablet.png) · [mobile](screenshots/history-mobile.png)  
Model Insights: [desktop](screenshots/insights-desktop.png) · [tablet](screenshots/insights-tablet.png) · [mobile](screenshots/insights-mobile.png)  
System Information: [desktop](screenshots/system-desktop.png) · [tablet](screenshots/system-tablet.png) · [mobile](screenshots/system-mobile.png)

## Console, network, and accessibility audit

- Browser console errors: **0**; uncaught exceptions: **0**; console warnings/React warnings: **0**.
- Failed asset loads: **0**; unexpected HTTP errors: **0**. The 16 HTTP 503 responses to `/predictions` were expected database-disconnected history responses.
- The first pass found a missing favicon (404); a local SVG favicon was added and the final browser pass had no failed asset.
- Browser DOM checks across all six pages found no unlabeled form controls, unnamed buttons, or images missing `alt` attributes. Main landmark and page heading were present. This is a basic DOM audit, not a formal WCAG/contrast certification.

## Model integrity

- Compared all 29 tracked files under `backend/models/`, `backend/artifacts/shap/`, and `reports/` byte-for-byte with `HEAD`: **no mismatches**.
- `model_config.json` remains XGBoost v1.0.0 with threshold **0.16866935789585114** and the unchanged ten-feature input order.
- Held-out set remains **22,499** records. Exported metrics and confusion matrix files match `HEAD` (including ROC-AUC 0.8633827, PR-AUC/AP 0.3917616, precision 0.3431413, recall 0.5655738, F1 0.4271344; TN 19,450, FP 1,585, FN 636, TP 828).
- No model, preprocessing, SHAP, threshold, or evaluation artifact was modified.

## Failures, skips, and blockers

- **Live MongoDB history CRUD: BLOCKED.** The previous direct Atlas check failed with `ServerSelectionTimeoutError` containing a TLS handshake alert, before MongoDB replied to ping. Per instruction, Atlas was not retried during this QA. Indexes and live create/retrieve/delete remain unverified.
- The live MongoDB integration test was **skipped** in the disconnected backend regression suite. A previous URI-enabled test attempt failed during the TLS handshake; this is not a successful integration test.
- A full suite attempt with the URI enabled did not finish within the 20-second QA timeout; the disconnected full regression suite completed normally as reported above.
- One existing Starlette `TestClient`/httpx deprecation warning remains.
- Public deployment was not attempted. Atlas connectivity, authentication/network access, production secrets, and deployment security configuration remain blockers for any later deployment work.

## Remaining actions

1. Resolve the Atlas TLS handshake problem and verify `/health` reports MongoDB connected.
2. Run the gated live integration test and confirm the `predictions` collection/indexes plus temporary create/retrieve/delete.
3. Re-run the backend regression with live integration enabled after connectivity succeeds.
4. Treat deployment as a separate, explicitly scoped task; this QA did not deploy or create cloud resources.

## Addendum — Public research website and interactive demo (2026-12-03)

The public landing page, About, Methodology, and opt-out Demo pages were added alongside the existing workspace. The workspace uses `/workspace/...`; previous direct workspace URLs redirect to canonical paths. The demo uses synthetic, editable inputs and the real prediction and per-input explanation APIs, without creating history.

### Frontend checks

The first attempt to run npm scripts from the repository root failed because the scripts are defined in `frontend/package.json`; no project tests ran from that directory. The correct commands, run from `frontend/`, all passed:

| Command | Result |
|---|---|
| `cd frontend && npm run typecheck` | Passed. |
| `cd frontend && npm run lint` | Passed. |
| `cd frontend && npm test -- --run` | **34 passed** across 8 test files. |
| `cd frontend && npm run build` | Passed; Vite production assets generated, including self-hosted Inter font files. |
| `git diff --check` | Passed after documentation changes. |

### Browser and API verification

- The ten public/canonical workspace routes rendered at 1440×900, 768×1024, and 390×844 (30 route/viewport combinations), with no document-level horizontal overflow.
- At 390×844, the public menu opened, navigated to Methodology, and closed after navigation. All five legacy workspace URLs redirected to their canonical paths.
- A real synthetic lower-risk preset returned `/predict` HTTP 200, Class 0, and a 1.13% uncalibrated score against the unchanged 16.87% threshold; the response reported `persisted=false`. The same submitted input was sent to `/explain`, which returned HTTP 200 and 15 individual factors.
- Prediction-history statistics remained at 6,625 before and after the demo. Those two stats requests were explicit verification checks; the demo itself did not call a history endpoint. The demo code disables history, snapshot, and SHAP persistence.
- No fake outcomes or customer records were used. No backend route/schema, database, model, preprocessing, threshold, feature order, SHAP artifact, or held-out metric was changed. No commit or deployment was performed.
