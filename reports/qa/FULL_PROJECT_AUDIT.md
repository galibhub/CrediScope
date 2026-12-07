# CrediScope full project audit

Date: 2026-12-07
Scope: current `master` tree, local/remote Git branches, FastAPI and React/Vite source, MongoDB lifecycle, saved model/SHAP contract, deployment configuration, and available verification.

## Summary

The checked-out application is a React 19/TypeScript/Vite frontend and FastAPI backend using PyMongo Async, a saved preprocessing/XGBoost pipeline, and SHAP. The codebase contains individual and batch inference, consent-controlled history, analytics, historical detail, and public research pages. No model, preprocessing, feature order, threshold, SHAP reference artifact, held-out metric, or customer record was changed.

The highest-priority finding is deployment reachability/configuration: the supplied backend URL with `credi-scope-api` returned HTTP 404; the alternate host used by the frontend example, `crediscope-api`, timed out twice during this audit. The Vercel site returned HTTP 200. Therefore current Render runtime variables, Atlas access, and production CORS could not be verified. The source now explicitly permits the known Vercel origin and exposes liveness separately from readiness.

## Findings

| Severity | Evidence and root cause | Disposition |
|---|---|---|
| High, external deployment | The request lists two different Render hosts: `https://credi-scope-api.onrender.com` and `https://crediscope-api.onrender.com`. The first returned 404; the second timed out. The Vercel homepage returned 200. No Render/Vercel dashboard configuration is present in the repository. | Documented for dashboard verification; no deployment settings were changed. Use the no-hyphen hostname consistently only after confirming it is the Render service URL. |
| High if externally reachable | The backend has no authentication or authorization, while history endpoints include record deletion. Repository operations and local Docker ports are loopback-oriented, but external reachability could not be verified. | Keep this research prototype private/loopback-only until an authentication and authorization design is reviewed. |
| Medium, MongoDB operations | `Settings.from_env()` reads `MONGODB_URI` and `MONGODB_DATABASE`; one `AsyncMongoClient` is initialized in FastAPI lifespan, pinged, used for index creation, and closed on shutdown. The same manager serves repositories and health. No duplicate client or collection-name mismatch was found. | No database-name change or migration. Current Atlas endpoint/configuration remains unverified due Render timeout. Details are in `MONGODB_ROOT_CAUSE_AND_FIX.md`. |
| Medium, readiness semantics | `/health` previously returned HTTP 200 when MongoDB was not configured, despite history returning 503. This could imply the full application was ready when history was unavailable. | Fixed: `/health` and `/health/ready` now return 503 with separate component states when MongoDB is absent/unavailable; `/health/live` reports process liveness independently. |
| Medium, production CORS | Default CORS origins covered local Vite ports only. A missing or malformed Render `CORS_ORIGINS` could reject the known Vercel origin. Quoted CSV values were not normalized. | Fixed in source: exact Vercel origin added; whitespace and surrounding quotes are parsed; `*` is excluded. The deployed setting still needs a read-only dashboard check and external preflight after Render is reachable. |
| Medium, test coverage boundary | The full backend suite skips two live MongoDB write tests when `MONGODB_URI` is empty. This audit deliberately used that mode because the configured target was not confirmed as staging. | Mocked/unconfigured behavior and actual API inference were tested. Live Atlas CRUD is not claimed for this audit. |
| Medium, deployment verification gap | No `render.yaml` or Vercel project configuration is checked in. Docker is not installed in this environment. | Manual hosting checklist is in `PRODUCTION_DEPLOYMENT_CHECKLIST.md`; container runtime was not run. |
| Low, frontend error diagnosis | The API client has distinct HTTP and network error paths and preserves structured health responses on HTTP 503. Browser-level current production console/network inspection was unavailable because no browser executable/tool is installed. | Existing frontend behavior retained; lockfile install, tests, lint, typecheck, build, and dependency audit passed. |

## Source audit and data contract

- Routes are registered in `backend/app/main.py` through `backend/app/api/`; OpenAPI includes health, model metadata, prediction, batch, explanation, individual history, batch history, and stats paths.
- MongoDB stores `predictions` and `prediction_batches`. UUID IDs, UTC timestamps, indexes, paginated summaries, lazy detail, and opt-in snapshots/SHAP are implemented. List responses omit snapshots and explanations. No identity fields are accepted by the prediction input schema.
- MongoDB startup creates named indexes after ping. The current health/readiness response reports the MongoDB component separately and does not expose the URI. Connection errors log their type, not connection credentials or borrower input.
- Input validation and CSV parsing cap batch rows at 500 and CSV size at 2 MB. Batch inserts have best-effort compensating cleanup; cross-collection deletion is not transactional on a standalone-compatible database.
- Frontend API URL is centralized in `frontend/src/lib/api.ts`, sourced from `VITE_API_BASE_URL`; the example defaults to loopback. No `vercel.json`/Render blueprint is present.
- `.env*`, `.vercel`, and Python environments are ignored; `.env.example` remains explicitly unignored. A tracked-file scan found no MongoDB credential URI pattern. Secret values were not printed or copied.
- A binary diff check against the pre-audit `master` HEAD confirmed model, SHAP, and held-out metric artifacts were unchanged.

## Verification performed

- Backend compile and full tests: **58 passed, 2 skipped**, one existing Starlette/httpx deprecation warning. The skips are URI-gated live-write MongoDB cases.
- Backend dependency consistency: `uv pip check` passed; `pip-audit` found no known vulnerabilities.
- Frontend: `npm ci`, typecheck, lint, **58 tests across 15 files**, production build, and `npm audit --audit-level=low` passed; npm reported zero vulnerabilities.
- Isolated FastAPI process with `MONGODB_URI=''`: model/SHAP loaded at threshold `0.16866935789585114`; synthetic individual prediction matched same-input SHAP class/probability and returned 15 factors; two-row batch succeeded with persistence off; invalid special code returned 422; history returned 503; live endpoint returned 200 while readiness returned 503; Vercel-origin preflight returned 200 and an unknown origin returned 400.
- Vite dev server started with the loopback API URL; all 11 public, canonical workspace, and legacy route paths returned the SPA shell with HTTP 200. This does not substitute for interactive browser verification.
- Remote checks: Vercel homepage HTTP 200; hyphenated Render host HTTP 404; no-hyphen Render health endpoint timed out on two bounded read-only requests. Remote CORS and MongoDB state are consequently unknown.
- Chrome/browser execution was not available in this environment (`google-chrome`, Chromium binaries, and browser MCP tools were absent). Existing browser evidence from 2026-12-04 remains in `docs/STATUS.md` and the referenced UI reports; it is not represented as a new browser run.
- `git diff --check` passed after final edits.

## Remaining risks

1. Verify the Render service hostname and dashboard environment before relying on production API/database functionality.
2. Keep access private until authentication/authorization is implemented and reviewed.
3. Rotate the previously exposed MongoDB credential if that has not already been completed; repository inspection cannot establish rotation state.
4. Confirm the intended database is a dedicated staging target before running the optional live write tests.
5. Run Docker and browser checks on the target Mac Mini when those tools are available.
