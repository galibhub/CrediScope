# CrediScope

**Explainable Credit Risk Assessment and Serious Delinquency Prediction System**

CrediScope is an academic full-stack prototype that estimates serious delinquency (90+ days past due) within the next two years using a saved XGBoost pipeline and SHAP explanations. It is not a real loan approval or rejection system.

## Start here
1. Read [`AGENTS.md`](AGENTS.md) and [`AGENT_CONTEXT.md`](AGENT_CONTEXT.md) before using a coding agent.
2. Follow [`ANTIGRAVITY_PROMPTS.md`](ANTIGRAVITY_PROMPTS.md) one phase at a time.
3. Check [`docs/STATUS.md`](docs/STATUS.md) to resume work with any agent/tool.

## Repository map
- `backend/` — FastAPI API, PyMongo Async history persistence, tests, saved model pipeline and SHAP artifacts.
- `frontend/` — React + TypeScript + Vite application connected to the FastAPI API.
- `reports/` — actual offline experiment and held-out test reports.
- `docs/` — model card, product requirements, model/data contract, architecture, design system, roadmap and agent status.
- `notebooks/` — place the original Colab `.ipynb` here separately; it was not included in this ZIP.

## Public research website
- `/` is the public landing page, with project details at `/about` and `/methodology`.
- `/demo` runs editable synthetic examples through the actual saved model and individual SHAP endpoint. Prediction history, input snapshots, and SHAP persistence are explicitly disabled.
- The full research workspace is available at `/workspace`; older direct workspace paths redirect there.

## Model snapshot
- Dataset: Give Me Some Credit (150,000 records).
- Target: `default_2_years` — serious delinquency within two years.
- Final model: no-weight XGBoost with special-code indicators excluded from final preprocessing.
- Validation-selected threshold: `0.16866935789585114`.
- Held-out test set: 22,499 records; PR-AUC/AP `0.3918`, ROC-AUC `0.8634`, precision `0.3431`, recall `0.5656`, F1 `0.4271`.
- Probability output is uncalibrated. Read `docs/DATA_AND_MODEL_CONTRACT.md` before changing model-facing code.

## Backend local setup
Use the pinned dependencies first; serialized scikit-learn/XGBoost artifacts can be version-sensitive.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API docs: `http://127.0.0.1:8000/docs`

Run backend tests from `backend/`:

```bash
pytest -q
```

## Frontend local setup

```bash
cd frontend
npm ci
npm run dev
```

Set `VITE_API_BASE_URL` in `frontend/.env.local` when the API is not at `http://127.0.0.1:8000`. Use the ignored `backend/.env` for MongoDB settings; never put database credentials in frontend configuration.

## Local container run (Apple Silicon)

Docker Desktop must be installed and running. Compose targets native `linux/arm64` images by default, publishes services only on loopback, and reads backend settings from `backend/.env` (Git-ignored and excluded from the image build context).

```bash
docker compose up --build
```

Open the frontend at `http://127.0.0.1:4173` and API docs at `http://127.0.0.1:8000/docs`. Stop containers without deleting the local MongoDB volume with `docker compose down`. The optional local MongoDB service is under the `local-db` profile; Atlas remains the configured database when `backend/.env` contains its URI.

For local MongoDB instead of Atlas, start it with `docker compose --profile local-db up --build` and set `MONGODB_URI=mongodb://mongodb:27017/crediscope` in the ignored `backend/.env` before starting the backend container.

The backend container healthcheck probes `/model-info`, which checks model/artifact startup independently of MongoDB. Use `/health` for the separate API, model, SHAP and MongoDB connectivity states.

## Important limitations
Historical data may not generalize to current populations. The probability output is uncalibrated. SHAP explains model behavior, not causality. Offline test metrics are not live production monitoring. Do not use this prototype to approve or reject real loans.
