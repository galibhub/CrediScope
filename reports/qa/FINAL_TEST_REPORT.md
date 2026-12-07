# Final test report

Date: 2026-12-07

## Results

| Check | Result |
|---|---|
| Backend `MONGODB_URI='' .venv/bin/python -m compileall -q app tests` | Passed |
| Backend `MONGODB_URI='' .venv/bin/python -m pytest -q --tb=short` | **58 passed, 2 skipped**, 1 existing Starlette/httpx deprecation warning |
| `uv pip check --python backend/.venv/bin/python` | Passed; installed packages compatible |
| `uv tool run --from pip-audit pip-audit --requirement backend/requirements.txt` | No known vulnerabilities |
| Frontend `npm ci` | Passed; 309 packages audited, zero vulnerabilities |
| Frontend `npm run typecheck` | Passed |
| Frontend `npm run lint` | Passed |
| Frontend `npm test -- --run` | **58 passed across 15 files** |
| Frontend `npm run build` | Passed; Vite production bundle generated |
| Frontend `npm audit --audit-level=low` | Zero vulnerabilities |
| `git diff --check` | Passed |

The frontend dev server also started on `127.0.0.1:5185` with `VITE_API_BASE_URL=http://127.0.0.1:8010`; all 11 public, canonical workspace, and legacy route paths returned the Vite SPA shell with HTTP 200. This is an HTTP route fallback check, not browser rendering or interaction testing.

The two backend skips are explicitly URI-gated live MongoDB write/aggregation tests. They were not run because the current database target could not be confirmed as a dedicated test/staging database. The single warning is the existing Starlette/httpx TestClient deprecation warning.

The full checks were repeated from the integrated `main` tree at `663bb7068c27efb90c451a7d578a2806ec3d9577`; a later report-only commit did not change application code.

## Local FastAPI smoke

Started the actual application on `127.0.0.1:8010` with `MONGODB_URI` empty and model/SHAP artifacts loaded.

- `/health/live`: HTTP 200; `/health` and `/health/ready`: HTTP 503, model and SHAP ready, MongoDB `not_configured`.
- `/model-info`: HTTP 200; threshold remained `0.16866935789585114`.
- Synthetic individual prediction and `/explain`: HTTP 200; same prediction class and probability; 15 explanation factors; not persisted.
- Two-row synthetic batch: HTTP 200; both results not persisted.
- Invalid special delay code: HTTP 422.
- History with database unconfigured: HTTP 503.
- CORS preflight from the configured production Vercel origin: HTTP 200; unknown origin: HTTP 400.

No real borrower data or database write was used.

## External and browser limits

- `https://credi-scope-mu.vercel.app/`: HTTP 200.
- `https://credi-scope-api.onrender.com/health`: HTTP 404.
- `https://crediscope-api.onrender.com/health`: read timed out twice. Production health and preflight could not be verified.
- No browser executable or browser automation tool is available in this environment; this report does not claim a new browser run. Prior browser work is documented in `docs/STATUS.md` and `reports/qa/FINAL_UI_UX_IMPLEMENTATION_REPORT.md`.
- Docker is not installed; no container build/runtime claim is made.
