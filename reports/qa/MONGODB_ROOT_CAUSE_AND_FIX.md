# MongoDB root-cause investigation and fix

Date: 2026-12-07

## Finding

The current recurring Atlas failure could not be attributed to a code defect from this checkout. The external API path was not reachable reliably during this audit: the Render hostname written with a hyphen returned HTTP 404, while the alternate hostname without a hyphen timed out twice. As a result, this audit could not observe the deployed process's MongoDB ping result or inspect its Render/Atlas configuration.

Historical project evidence records a TLS handshake failure on 2026-12-02 followed later that day by a successful PyMongo Async ping, index verification, and synthetic CRUD round trip against `crediscope`; temporary records were deleted. That recovery happened without a code/schema/model change. It is consistent with a transient network/DNS/TLS path issue, but does not prove the cause of the present report. The exact current Atlas-side cause remains unconfirmed.

## Code-path audit

- `backend/app/core/config.py` explicitly loads `backend/.env` without overriding shell environment variables; it reads `MONGODB_URI` and `MONGODB_DATABASE` consistently. Empty URI is normalized to unconfigured. The default database remains `crediscope`; no database name was changed by this audit.
- `backend/app/main.py` creates one `DatabaseManager` and initializes/closes it in FastAPI lifespan.
- `backend/app/db/session.py` uses the official PyMongo Async client with 3-second connection/server-selection timeouts, pings before creating named indexes, and closes/reset handles on initialization failure.
- Repository and history service accesses use that same manager and the `predictions` / `prediction_batches` collections. UUID and datetime serialization, pagination, cleanup after partial batch insert, and unavailable-database handling have automated coverage.
- `GET /health` and `GET /health/ready` now report 503 with `mongodb_status=not_configured` or `unavailable`; `GET /health/live` reports only that the process is serving. Prediction and SHAP remain usable without history storage, and history endpoints return controlled 503 responses.
- Logs report connection failure type and request metadata, not URI, credentials, or borrower fields.

## Changes made

1. Added independent `/health/live` and `/health/ready` routes while preserving `/health`.
2. Changed `/health` to return degraded/503 when MongoDB is unconfigured as well as when configured MongoDB is unreachable. The response still distinguishes MongoDB, model, and SHAP state.
3. Added regression coverage for configured/unconfigured readiness, liveness, CORS parsing, and the exact Vercel origin.
4. Added `https://credi-scope-mu.vercel.app` to the exact-origin CORS allowlist; no wildcard was added.

## Tests and data safety

- `MONGODB_URI='' .venv/bin/python -m compileall -q app tests`: passed.
- `MONGODB_URI='' .venv/bin/python -m pytest -q --tb=short`: **58 passed, 2 skipped**, one existing Starlette/httpx deprecation warning. The two URI-gated live MongoDB tests were skipped.
- Local live API check used synthetic inputs with persistence disabled: readiness 503, liveness 200, prediction/SHAP parity, two-row batch, validation 422, and history 503 all behaved as expected.
- No Atlas write, delete, migration, or credential-bearing connection attempt was made. Existing assessment/history data was not read or modified by this audit. The environment target was not confirmed as staging, so live write tests were intentionally not run.
- No URI, username, password, or environment value is recorded here.

## Remaining external actions

- Confirm which Render hostname is the current service and restore/verify service health.
- In Render, verify `MONGODB_URI` is a current secret, `MONGODB_DATABASE` names the intended environment, and `CORS_ORIGINS` contains the exact Vercel origin without quotes or wildcard.
- In Atlas, verify DNS/network access list, TLS compatibility, authentication, database role with the needed read/write/index permissions, and the target database. Do not change the database name silently.
- Rotate the previously exposed credential if rotation has not already been completed.
- After the backend is reachable and a dedicated staging database is confirmed, rerun the URI-gated round-trip/statistics tests; their cleanup is limited to test-created UUID records.
