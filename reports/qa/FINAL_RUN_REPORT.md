# CrediScope Final Local Run Report

**Run date:** 2026-12-02  
**Result:** Local backend/frontend checks and browser workflows passed. Atlas history remains blocked and was not contacted in this run.

## Runtime

- FastAPI/Uvicorn: `http://127.0.0.1:8000`
- React/Vite: `http://127.0.0.1:5173`
- Browser: Google Chrome 158 headless, driven using Chrome DevTools Protocol.
- Backend was started with `MONGODB_URI` explicitly empty; no Atlas connection was attempted. Frontend used `VITE_API_BASE_URL=http://127.0.0.1:8000`.
- Both local development processes were left running after verification.
- Only synthetic inputs were used. No history was persisted or fabricated.

## Backend checks

| Check | Result |
|---|---|
| `MONGODB_URI='' .venv/bin/python -m compileall -q app tests` | Passed |
| `MONGODB_URI='' .venv/bin/python -m pytest -q` | **44 passed, 1 skipped, 1 warning** |
| Skipped test | Optional live MongoDB integration test; skipped because URI was deliberately unset |
| Existing warning | Starlette `TestClient`/httpx deprecation warning |
| Model artifact startup verification | Passed; XGBoost v1.0.0 and SHAP artifacts loaded; threshold `0.16866935789585114` |

Direct HTTP requests to the running backend passed:

| Endpoint/check | Result |
|---|---|
| `GET /health` | 200; model and SHAP ready; MongoDB `not_configured` |
| `GET /model-info` | 200; saved model configuration and held-out metrics returned |
| Synthetic `POST /predict` | 200; prediction returned with `persisted=false` |
| Synthetic `POST /predict?persist=true` | 200; `persisted=false` plus a persistence warning, with no silent save claim |
| Synthetic `POST /explain` | 200; actual 15-feature SHAP contributions returned |
| Synthetic `POST /predict/batch` | 200; one actual prediction returned |
| Invalid delay code `98` to `/predict` | 422 |
| `GET /predictions` | 503, correctly reporting unavailable persistence |
| CORS preflight from Vite origin | 200; allowed origin was `http://127.0.0.1:5173` |

## Frontend checks

| Command | Result |
|---|---|
| `npm ci` | Passed; dependencies installed, 0 vulnerabilities reported |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | **12 passed** across 4 files |
| `npm run build` | Passed; production Vite bundle generated |
| `npm audit` | **0 vulnerabilities** |

## Browser verification

Chrome verified Overview, New Assessment, Batch Assessment, Prediction History, Model Insights, and System Information, including route navigation and invalid-route redirect.

- Overview displayed actual project metrics and API health.
- New Assessment rejected missing required fields, accepted synthetic input, returned a real saved-model prediction, and rendered the real SHAP explanation. The exact saved threshold was present; history consent was off and the prediction was not reported as saved.
- Batch Assessment validated a synthetic CSV with one valid and one invalid row, submitted the valid row to the actual batch endpoint, displayed its result, and downloaded the returned results CSV.
- Prediction History displayed the real MongoDB-unavailable state; no records were fabricated.
- Model Insights displayed the exported metrics and actual SHAP importance information.
- System Information reflected live `/health` and `/model-info` responses, with MongoDB `not_configured`.
- Responsive checks: all 18 page/viewport combinations (six routes × 1440×900, 768×1024, and 390×844) had no document-level horizontal overflow.
- Browser audit: 0 console errors, 0 warnings, 0 uncaught exceptions, 0 failed asset loads, and 0 unexpected HTTP errors. Expected history 503 responses were handled as unavailable.
- Basic DOM audit found no unlabeled form controls, unnamed buttons, or images missing alt attributes.

## Screenshots

All final captures are under `reports/final-run/` (24 PNGs):

- Overview: `overview-desktop.png`, `overview-tablet.png`, `overview-mobile.png`
- New Assessment: `assessment-desktop.png`, `assessment-tablet.png`, `assessment-mobile.png`
- Assessment result and SHAP: `assessment-result-desktop.png`, `assessment-result-tablet.png`, `assessment-result-mobile.png`
- Batch Assessment: `batch-desktop.png`, `batch-tablet.png`, `batch-mobile.png`
- Batch results: `batch-results-desktop.png`, `batch-results-tablet.png`, `batch-results-mobile.png`
- Prediction History: `history-desktop.png`, `history-tablet.png`, `history-mobile.png`
- Model Insights: `insights-desktop.png`, `insights-tablet.png`, `insights-mobile.png`
- System Information: `system-desktop.png`, `system-tablet.png`, `system-mobile.png`

Desktop captures are 1440×900 and mobile captures are 390×844.

## Limitations and remaining blockers

- Live Atlas connection, indexes, and history CRUD remain unverified. A previous Atlas attempt failed during TLS handshake before ping; per instruction, Atlas was not retried here.
- History-dependent actions correctly remain unavailable while MongoDB is unset. Model-only prediction and explanation work normally.
- One existing Starlette `TestClient`/httpx deprecation warning remains. No other test failures or local application bugs were found.
- No deployment was attempted. No backend/database architecture, model, threshold, SHAP artifact, or final metric was changed.
