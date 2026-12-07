# CrediScope full-stack audit

Date: 2026-12-03  
Scope: repository, application, model/API, MongoDB, security, accessibility, performance, and local browser workflows.

## Executive summary

CrediScope is a local research application built from a React/TypeScript/Vite frontend, a FastAPI service, PyMongo Async persistence, and an immutable scikit-learn/XGBoost pipeline with SHAP explanations. There is no separate Node.js backend. The existing public site, six-page workspace, prediction flows, history, statistics, model insights, and health reporting are implemented and use actual project artifacts or API responses.

No critical defects were found. This audit fixed a live CORS failure on the active Vite port, a best-effort cleanup gap after partial batch writes, stale analytics responses after range changes, a test-runner vulnerability, and missing text alternatives for live charts. The model, threshold, preprocessing, feature order, SHAP artifacts, API schemas, and held-out metrics were preserved.

## Repository and preservation audit

- Workspace: `/Users/galib/Downloads/CrediScope`; branch `master`; `HEAD` was `a4fa883` (`docs: create professional CrediScope project README`). No staged changes were present at the start of this audit.
- The worktree already contained substantial uncommitted implementation/documentation work, including MongoDB migration changes, deleted PostgreSQL/Alembic files, frontend implementation, and untracked reports/screenshots. Those changes were preserved. No reset, clean, checkout, commit, or push was performed.
- Environment files are ignored and untracked: `backend/.env`, `backend/.venv`, and `frontend/.env.local`. A scan of tracked files found no MongoDB credential URI. Existing Docker contexts exclude environment files.
- The saved pipeline, model configuration, SHAP artifacts, and exported final test metrics had no diff from `HEAD`. Metadata and API verification confirmed model XGBoost 1.0.0, threshold `0.16866935789585114`, 10 API input fields, 14 pipeline input columns, 15 transformed/SHAP features, and a 100 × 15 SHAP background.

## Architecture and route inventory

```mermaid
flowchart LR
  Browser[React + TypeScript + Vite] --> API[FastAPI]
  API --> Pipeline[Saved preprocessing + XGBoost pipeline]
  API --> Explain[Saved SHAP TreeExplainer]
  API -. opt-in persistence .-> Mongo[(MongoDB predictions + batch metadata)]
```

Public routes are `/`, `/about`, `/methodology`, and `/demo`. Workspace routes are `/workspace`, `/workspace/assessments/new`, `/workspace/assessments/batch`, `/workspace/history`, `/workspace/insights`, and `/workspace/system`. Legacy direct workspace paths redirect to canonical workspace routes.

OpenAPI exposes: `GET /`, `GET /health`, `GET /model-info`, `POST /predict`, `POST /predict/batch`, `POST /explain`, `POST/GET /predictions`, `POST /predictions/batch`, `GET /predictions/stats`, `GET /predictions/batches`, `GET/DELETE /predictions/batches/{batch_id}`, and `GET/DELETE /predictions/{prediction_id}`.

## Findings and disposition

| Area | Current condition | Issue | Severity | Recommendation / disposition |
|---|---|---|---|---|
| Local CORS | The active UI ran on port 5174. Backend defaults allowed only 5173. | Browser preflight from both `localhost:5174` and `127.0.0.1:5174` returned HTTP 400, blocking API calls from the active frontend. | High | **Fixed.** Defaults and `.env.example` now allow only the four explicit loopback origins on 5173/5174. Unknown-origin rejection remains tested. `CORS_ORIGINS` still overrides defaults. Live preflight returned HTTP 200 for all four. |
| Batch persistence | Child rows are inserted in a multi-document write, then batch metadata is created. | An ordered MongoDB insert can write some children before reporting a failure; the API could report `persisted=false` while partial rows remained. | Medium | **Fixed with best-effort compensation.** The service attempts to delete all generated UUIDs on reported child-write failure and logs cleanup failure without logging input values. A simulated partial insert regression test verifies rows are removed. A network outage can also prevent the compensating delete; MongoDB transactions are not enabled for standalone/local Mongo. |
| Batch deletion | Child records and parent metadata live in separate collections. | Deletion spans two documents/collections and cannot be atomic on the current standalone-compatible design; a mid-operation outage can leave an orphaned summary or children. | Medium | Keep local standalone compatibility. If stronger atomic guarantees become necessary, use a replica set/transaction or an idempotent reconciliation job. No migration or destructive operation was introduced. |
| Saved-statistics range changes | A request was deduplicated with one global in-flight flag. | A slow previous-range request could suppress the newly selected range request and leave the view loading until the next poll. | Low | **Fixed.** Request generations allow the new range to load and ignore stale responses. Added a pending-request race test. |
| Test dependencies | `pytest==8.4.2` was pinned. | `pip-audit` reported `PYSEC-2026-1845`, fixed in pytest 9.0.3. Upstream release notes document the 9.0.3 security fix for an insecure temporary-directory issue. | Medium (test-only) | **Fixed.** Pinned and installed `pytest==9.0.3`; tests pass. [Upstream pytest 9.0.3 release](https://github.com/pytest-dev/pytest/releases/tag/9.0.3). |
| Live charts and accessibility | Chart containers had labels; exported model charts already provided screen-reader lists. | Live daily, source, outcome, and probability chart values were not individually available as text. | Low | **Fixed.** Added screen-reader summaries based on the same API response and tests for the displayed values. |
| Authentication and authorization | No authentication is implemented; history delete endpoints are available. FastAPI and Docker Compose bind host ports to loopback for local use. | Anyone who can reach the service can use prediction/history operations and delete records. | High if exposed; acceptable for local-only prototype | Keep loopback-only. Add authentication/authorization before any LAN or public exposure; public deployment remains out of scope. |
| API request duplication | `AppShell` and Overview/System each call the platform-data hook. | Overview and System can request `/health` and `/model-info` twice on initial render. | Low | Consider a shared context if request volume becomes material. Current endpoints are small, and changing state ownership would add complexity without affecting local usability. |
| Synchronous inference | XGBoost/SHAP computations are invoked from async routes. | Large batches or concurrent SHAP calls can occupy the event loop. Current batch size is capped at 500 and local research usage is the target. | Low/Medium at higher concurrency | If deployed for concurrent use, measure latency and move CPU-bound work to a bounded worker pool; first verify SHAP explainer concurrency safety. No speculative concurrency refactor was made. |
| Docker runtime | Dockerfiles and Compose configuration exist; ports bind to loopback. | Docker is unavailable in the workspace, so images and container runtime could not be exercised. | Medium (verification gap) | Validate with Docker Desktop on the target Mac Mini before relying on the container path. |
| Formal security/compliance review | No authentication, penetration test, formal privacy review, regulatory review, or production readiness assessment exists. | The academic prototype is not suitable for public or lending decisions. | High if used beyond scope | Retain the current local research framing and disclaimers. Do not claim regulatory compliance or production lending suitability. |

## Functional and product review

- **Overview:** Actual saved MongoDB activity is separate from offline held-out evaluation. Date ranges, refresh events, empty/error states, and health states are implemented. A read-only live stats request returned HTTP 200 during this audit.
- **Individual assessment:** The browser completed a synthetic, unsaved assessment. Actual `/predict` and same-input `/explain` responses agreed on class and probability; 15 SHAP factors were returned. History and snapshot consent remained off.
- **Batch assessment:** Browser upload contained two valid and one invalid row. The invalid row remained visible with the age validation error; the two valid rows received actual API predictions. Persistence controls remained off.
- **History:** The frontend uses real MongoDB-backed paginated history and separate batch summaries/details; list responses omit input snapshots and SHAP payloads. Read-only `/predictions` returned HTTP 200. Existing QA evidence in `reports/qa/FINAL_REPORT.md` covers history CRUD and cleanup; this audit did not create or delete records.
- **Model Insights:** Evaluation and global SHAP visualizations read exported repository artifacts. The validation waterfall is labeled as a validation example, not a live assessment.
- **System Information:** API reachability, model, SHAP, MongoDB, artifact state, API origin, and threshold are shown without exposing URI values.
- **Public experience:** Landing, About, Methodology, and Demo pages explain the research use, uncalibrated estimates, threshold, and non-causal SHAP interpretation. Demo uses synthetic editable inputs and real APIs with persistence disabled.
- **Batch validation:** CSV size is capped at 2 MB, rows at 500, headers are checked, required and optional fields are explicit, and invalid rows are reported rather than silently discarded. Only actual API results are exported.

## Live and browser verification

Read-only service checks at `127.0.0.1:8000` during this audit:

- `/health`: HTTP 200, healthy; model and SHAP loaded; MongoDB connected.
- `/model-info`: HTTP 200; XGBoost 1.0.0, unchanged threshold, 14 pipeline columns.
- Synthetic `/predict`: HTTP 200, class 0, uncalibrated score `0.011442580260336399`, `persisted=false`.
- Same-input `/explain`: HTTP 200, 15 factors; predicted class and probability exactly matched `/predict`.
- Synthetic two-row `/predict/batch`: HTTP 200; two results, both unsaved.
- `/predictions` and `/predictions/stats?range=7d`: HTTP 200. No create, delete, or database write was issued during these checks.
- CORS `OPTIONS /predict`: HTTP 200 and matching `Access-Control-Allow-Origin` for all four supported loopback origins.

Chrome 158 used the actual Vite app and FastAPI service. Ten routes were checked at 1440×900 and 390×844 (20 page/viewport combinations). Each rendered an `h1`; there was no document-level horizontal overflow, unlabeled input/select/textarea, unnamed button, console warning/error, failed request, or unexpected HTTP error. Browser exercise of individual prediction/SHAP and mixed-validity batch completed with persistence disabled. Existing final-production captures were visually reviewed; the charts and mobile layouts remain consistent with the shared design system.

## Dependency, model, privacy, and build checks

- Backend suite: `MONGODB_URI='' .venv/bin/python -m pytest -q` — **56 passed, 2 skipped**, one existing Starlette `TestClient`/httpx deprecation warning. The skipped tests are optional live-write MongoDB tests; live database access was checked separately with read-only calls.
- Backend compilation: `.venv/bin/python -m compileall -q app tests` — passed.
- Python environment consistency: `uv pip check --python backend/.venv/bin/python` — all installed packages compatible.
- Python dependency security: `uv tool run --from pip-audit pip-audit --requirement backend/requirements.txt` — no known vulnerabilities after the pytest update.
- Frontend: `npm run typecheck`, `npm run lint`, `npm test -- --run` — **36 passed across 9 files**, and `npm run build` all passed.
- JavaScript dependency security: `npm audit --audit-level=low` — zero vulnerabilities.
- `git diff --check` — passed. `.env`, `.env.local`, and `.venv` are ignored and untracked. Scan of Git-tracked files found no MongoDB credential URI.
- `git diff --quiet HEAD -- backend/models backend/artifacts/shap reports/final_test_metrics.csv` — passed; immutable files were unchanged.
- Docker verification was not run because the `docker` command is unavailable.

## Remaining work

1. Keep this app bound to loopback and continue treating it as an academic research prototype.
2. Validate Docker build/runtime on Docker Desktop if the container setup will be used.
3. Consider shared platform-health state and bounded CPU work only if local request counts or measured latency justify those changes.
4. Use a replica set/transaction or reconciliation strategy only if atomic multi-collection history operations become a requirement.

No commit, push, deployment, model retraining, database write, or destructive database operation was performed during this audit.
