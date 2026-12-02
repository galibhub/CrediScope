# CrediScope

**Explainable Credit Risk Assessment and Serious Delinquency Prediction System**

CrediScope is an academic full-stack prototype that estimates serious delinquency (90+ days past due) within the next two years using a saved XGBoost pipeline and SHAP explanations. It is not a real loan approval or rejection system.

## Start here
1. Read [`AGENTS.md`](AGENTS.md) and [`AGENT_CONTEXT.md`](AGENT_CONTEXT.md) before using a coding agent.
2. Follow [`ANTIGRAVITY_PROMPTS.md`](ANTIGRAVITY_PROMPTS.md) one phase at a time.
3. Check [`docs/STATUS.md`](docs/STATUS.md) to resume work with any agent/tool.

## Repository map
- `backend/` — FastAPI starter, tests, model pipeline, config and SHAP artifacts.
- `frontend/` — placeholder for React + TypeScript + Vite + Tailwind.
- `reports/` — actual offline experiment and held-out test reports.
- `docs/` — model card, product requirements, model/data contract, architecture, design system, roadmap and agent status.
- `notebooks/` — place the original Colab `.ipynb` here separately; it was not included in this ZIP.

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

## Important limitations
Historical data may not generalize to current populations. The probability output is uncalibrated. SHAP explains model behavior, not causality. Offline test metrics are not live production monitoring. Do not use this prototype to approve or reject real loans.
