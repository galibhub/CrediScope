# MongoDB local showcase diagnosis and fix

Date: 2026-12-07

## Root cause

No MongoDB connectivity error reproduced from the current Mac: URI parsing, SRV/DNS, TLS, authenticated ping, collection reads, and required index access all succeeded. The verified configuration discrepancy is database selection:

- Local `backend/.env` selects `crediscope`, which contains existing prediction history.
- Historical Render configuration selected `crediscope_staging`.
- The two databases are distinct. `crediscope_staging` was empty when checked; the current `crediscope` database was not modified.

This mismatch can make history appear missing when environments are compared. It is not evidence that Atlas is currently down. The friend's laptop's Atlas access remains unverified and depends on its IP/network and credentials.

## Verified connectivity and privileges

- `mongodb+srv` URI parsed without exposing the URI or credentials.
- Three DNS seed records resolved; TLS was enabled.
- Authenticated ping succeeded to both databases.
- `predictions` and `prediction_batches` were readable in both databases.
- All required named indexes were readable in both databases.
- `DatabaseManager.initialize()` successfully ran against the staging database, exercising ping and idempotent index creation.
- The staging CRUD and stats tests passed. The unique temporary record and three stats fixtures were removed by cleanup.
- `scripts/check_showcase_db.py --crud` independently passed its staging-only UUID create/read/delete check. Running the same option with `MONGODB_DATABASE=crediscope` was refused before any database write.

## Showcase database choice

Use `crediscope_staging` for tomorrow's showcase. The launcher sets `MONGODB_DATABASE=crediscope_staging` for that process only; it does not edit `backend/.env` or copy existing `crediscope` history into staging. The staging database was empty again after testing. Any showcase history must come from actual assessments run through the saved model and is opt-in in the UI.

Do not run the diagnostic `--crud` option against `crediscope`. The checker refuses writes unless the target name ends in `_staging` or `_showcase`.

## Test evidence

- Read-only: URI parse, DNS, authenticated ping, list collections, read indexes for `crediscope` and `crediscope_staging` — all succeeded. No record values or IDs were displayed.
- `MONGODB_DATABASE=crediscope_staging .venv/bin/python -m pytest -q tests/test_mongodb.py::test_optional_live_mongodb_round_trip tests/test_mongodb.py::test_optional_live_prediction_stats_aggregation_and_cleanup --tb=short` — **2 passed**, one existing Starlette/httpx deprecation warning.
- Live API/browser: one opt-in-metadata-only individual assessment and a batch of two valid synthetic rows persisted; one invalid CSV row was rejected. History survived browser reload and Analytics counted three; records were deleted and staging returned to zero.
- `.env` values were not printed, copied, or changed. No writes/deletes were issued to `crediscope`.

## Friend's laptop limitation

Atlas connectivity is verified only from this Mac. Add the friend's current public IP to Atlas Network Access and confirm their route to the cluster. If their laptop cannot reach Atlas, use the documented local MongoDB Community fallback; Docker is not installed in this environment. The actual URI/password must be entered privately on the laptop in ignored `backend/.env`.
