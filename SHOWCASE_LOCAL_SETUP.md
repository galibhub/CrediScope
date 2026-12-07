# CrediScope local showcase setup

This guide prepares the existing React/Vite frontend, FastAPI API, saved XGBoost/SHAP artifacts, and MongoDB history for a local academic showcase. It does not deploy the application or seed fake prediction history.

## What this checkout found

- The current local `backend/.env` is already present and must not be overwritten. Its `MONGODB_URI` is configured; its selected database is `crediscope`.
- Read-only inspection found existing history in `crediscope`. This is treated as user data and was never written to or deleted.
- The separate `crediscope_staging` database, which matches the historical staging configuration, has the required collections/indexes and was empty before tests. The checked-in launcher deliberately targets this database by default so showcase writes cannot mix with the existing `crediscope` history.
- Atlas DNS, TLS URI parsing, authenticated ping, collection reads, and index access succeeded from the current Mac. The friend's laptop IP/network has not been tested; see Atlas access below.
- Docker and `mongod` are not installed in this environment. Atlas is the selected path here. A macOS Homebrew MongoDB fallback is listed below.

## Requirements

- macOS or Linux for `scripts/start_showcase.sh`; Windows users can use the two-terminal PowerShell commands below.
- Python 3.13 recommended (the local backend virtualenv runs Python 3.13); Python 3.12 also matches the earlier deployment runtime.
- Node.js 24 and npm, or a supported current Node release.
- A reachable MongoDB Atlas cluster and a database user with read/write access and permission to create the application's named indexes.
- Internet access from the showcase laptop for Atlas. No Docker is needed when Atlas is reachable.

## Atlas configuration

1. Confirm the laptop's current public IP is allowed by the Atlas project's Network Access list. Atlas sees a different IP for your friend's laptop than for this Mac. Add that IP before the showcase, or use the local MongoDB fallback.
2. Confirm the database user can ping the cluster, read/write `predictions` and `prediction_batches`, and create indexes.
3. Keep the URI in the ignored `backend/.env`. Do not paste it into chat, source files, screenshots, or command history.
4. The example template is [backend/showcase.env.example](backend/showcase.env.example). If `backend/.env` does not exist, copy it and fill in the URI. If it already exists, edit it carefully; do not overwrite it.
5. The starter script selects `crediscope_staging` by default for this showcase. This is an explicit per-process override; it does not edit `.env`. Choose another name ending in `_staging` or `_showcase` only after confirming that database is safe for tests.

The current `crediscope` database contains existing records; do not use `--crud` or save showcase records there. The staging database was verified empty after cleanup. No assessment rows are automatically seeded.

## Install dependencies

From the repository root, preserve any existing virtualenv and frontend dependencies:

```bash
if [ ! -x backend/.venv/bin/python ]; then python3.13 -m venv backend/.venv; fi
backend/.venv/bin/python -m pip install --upgrade pip
backend/.venv/bin/python -m pip install -r backend/requirements.txt

cd frontend
npm ci
cd ..
```

On a friend’s Windows laptop, create the backend environment with `py -3.13 -m venv backend\.venv`, then install with `backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt`; run `npm ci` from `frontend`.

## Verify Atlas safely

The connectivity check validates the URI without printing it, resolves DNS seeds, pings MongoDB, reads the required collections/indexes, and checks access. Add `--crud` only for the dedicated staging/showcase database; it writes one UUID-tagged diagnostic record and deletes that record in a `finally` cleanup.

```bash
MONGODB_DATABASE=crediscope_staging backend/.venv/bin/python scripts/check_showcase_db.py
MONGODB_DATABASE=crediscope_staging backend/.venv/bin/python scripts/check_showcase_db.py --crud
```

The script refuses diagnostic writes unless the selected database name ends in `_staging` or `_showcase`.

## Start the local application

```bash
SHOWCASE_DATABASE=crediscope_staging scripts/start_showcase.sh
```

The script checks dependencies, `.env` presence, free ports, and MongoDB readiness before it starts either service. It never prints the URI. It binds both services to loopback and stops both when you press Ctrl-C.

Open:

- Frontend: <http://127.0.0.1:5173>
- API docs: <http://127.0.0.1:8000/docs>
- Process liveness: <http://127.0.0.1:8000/health/live>
- Full readiness: <http://127.0.0.1:8000/health/ready>

`/health/ready` must report `status: healthy` and `mongodb_status: connected` before using history. If MongoDB is unavailable, the launcher exits instead of silently starting a showcase that cannot persist history.

## Showcase flow

1. Open **New Assessment** and enter a synthetic example (for example: utilization `0.15`, debt burden `0.30`, monthly income `5000`, property loans `1`, delay counts `0`, age `45`, active accounts `8`, dependents `1`). These are test inputs, not a stored customer profile.
2. Select **Save this prediction to history** only if you want to demonstrate persistence. Keep input-snapshot and saved-SHAP consent off unless you specifically want those fields retained.
3. Confirm the actual model prediction and its same-input SHAP explanation render.
4. Open Prediction History and Overview. History shows saved MongoDB records; Overview counts persisted records only.
5. Open Batch Assessment and upload [samples/synthetic_showcase_batch.csv](samples/synthetic_showcase_batch.csv). It contains three clearly synthetic input rows: two valid and one invalid age. The actual model should produce two results and the UI should identify the rejected row. Select batch history consent only if you want those two actual predictions saved.

The CSV contains input examples only. It has no precomputed/fabricated prediction output; results always come from the loaded XGBoost pipeline.

## Windows manual startup

Use two PowerShell terminals after installing dependencies and confirming Atlas access. Run the backend first:

```powershell
$env:MONGODB_DATABASE = "crediscope_staging"
$env:CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Then start Vite in the second terminal:

```powershell
$env:VITE_API_BASE_URL = "http://127.0.0.1:8000"
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open <http://127.0.0.1:5173> and confirm `/health/ready` before the demo.

## If Atlas cannot be reached

First ask the Atlas project owner to allow the friend's current public IP and verify the database user's permissions. From this Mac, Atlas currently resolves and authenticates successfully; a friend's laptop/network has not been verified.

If the laptop is macOS 15 or later, MongoDB's official Homebrew instructions support Community Server on Intel and Apple Silicon. Install and start it with the official MongoDB tap:

```bash
brew tap mongodb/brew
brew install mongodb-community@8.0
brew services start mongodb-community@8.0
```

Then intentionally configure the local ignored `backend/.env` with `MONGODB_URI=mongodb://127.0.0.1:27017/?directConnection=true`. Keep the app's showcase database on `crediscope_showcase` (or another `_showcase` name). Do not overwrite the existing URI without saving it securely first. See [MongoDB Community on macOS](https://www.mongodb.com/docs/v8.0/tutorial/install-mongodb-on-os-x/) and [MongoDB Homebrew services](https://www.mongodb.com/docs/manual/administration/run-mongodb-brew/). For Windows/Linux, follow the official installation page for that OS rather than assuming Docker is available.

## Common problems

- **Database name unexpectedly shows `crediscope`:** launch with `SHOWCASE_DATABASE=crediscope_staging`; the script overrides the process setting without editing `.env`.
- **DNS/SRV failure:** retry on a network that permits Atlas DNS lookups; run the DB check to get a categorized error without exposing the URI.
- **Server-selection timeout:** confirm the laptop's Atlas IP access-list entry, outbound network access, cluster status, and that the URI points at the intended cluster.
- **Authentication/authorization failure:** verify the database user's current password and read/write/index permissions. Do not print the URI while diagnosing.
- **Port already occupied:** the launcher will stop before starting and will not kill the existing process. Identify the owner of port 8000 or 5173 and stop only the process you recognize.
- **MongoDB not ready:** do not continue with history persistence. The API can calculate without MongoDB, but the showcase launcher requires ready history storage.
- **`.env` missing on the friend's laptop:** copy the placeholder template and add the URI securely. The secret is not part of Git and cannot be supplied by this repository.

## Verified here

On 2026-12-07, the actual local API and Vite frontend were run together against `crediscope_staging`. A browser submitted a real individual XGBoost assessment with individual SHAP, refreshed History, checked Overview analytics, and uploaded the synthetic three-row CSV. One individual and two valid batch predictions were persisted, observed through history/analytics, then the three diagnostic records were deleted; staging returned to zero. Exact results are in [reports/qa/LOCAL_SHOWCASE_TEST_REPORT.md](reports/qa/LOCAL_SHOWCASE_TEST_REPORT.md).
