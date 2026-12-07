# CrediScope

**Explainable Credit Risk Assessment and Serious Delinquency Prediction System**

CrediScope is an academic full-stack machine-learning prototype that estimates serious delinquency within two years using a saved XGBoost pipeline and provides individual SHAP explanations. It is an educational research project—not a real loan approval, rejection, or underwriting system.

[Repository](https://github.com/galibhub/CrediScope) · [Architecture](docs/ARCHITECTURE.md) · [Model contract](docs/DATA_AND_MODEL_CONTRACT.md) · [Project status](docs/STATUS.md)

## Screenshots

The images below are genuine captures of the application. History is optional; its screenshot shows the unavailable state when MongoDB cannot be reached.

| Overview dashboard | Individual assessment and SHAP |
|---|---|
| ![Overview dashboard showing held-out metrics and system status](docs/images/overview-dashboard.png) | ![Individual model result with per-assessment SHAP explanation](docs/images/assessment-result-shap.png) |

| Batch assessment results | Prediction history |
|---|---|
| ![CSV batch assessment with actual row-level results](docs/images/batch-assessment.png) | ![Prediction history empty state when the database is unavailable](docs/images/prediction-history.png) |

| Model insights |
|---|
| ![Model insights showing held-out evaluation and global feature importance](docs/images/model-insights.png) |

## Features

- Individual predictions from the saved XGBoost pipeline, with the configured threshold and two-year horizon.
- Per-assessment SHAP explanations, including positive and negative contributions and a top-five view.
- CSV batch assessment with row-level results and downloadable output.
- Consent-based prediction history with searchable, filterable individual and batch records, lazy-loaded details, and deletion.
- Optional input snapshots and saved individual SHAP explanations, each controlled by separate opt-in consent.
- Model insights using exported held-out evaluation metrics and global validation-sample feature importance.
- Responsive React interface, public project pages, and an interactive demo using editable synthetic inputs. The demo calls the real prediction and explanation APIs with all persistence options disabled.

## Application

### Public website

| Page | Route |
|---|---|
| Home | `/` |
| About | `/about` |
| Methodology | `/methodology` |
| Interactive demo | `/demo` |

The demo's presets are synthetic examples, not customer records or predetermined outcomes. It uses the actual model response and requests an individual SHAP explanation for the same submitted values without saving prediction history, input snapshots, or explanations.

### Research workspace

| Page | Route |
|---|---|
| Overview | `/workspace` |
| New Assessment | `/workspace/assessments/new` |
| Batch Assessment | `/workspace/assessments/batch` |
| Prediction History | `/workspace/history` |
| Model Insights | `/workspace/insights` |
| System Information | `/workspace/system` |

Previous direct workspace paths redirect to their canonical `/workspace/...` routes.

## How it works

```mermaid
flowchart LR
    UI[React and TypeScript frontend] --> API[FastAPI backend]
    API --> MODEL[Saved preprocessing and XGBoost pipeline]
    MODEL --> RESULT[Prediction score, threshold, and class]
    API --> SHAP[Individual SHAP explanation]
    RESULT --> VIEW[Assessment result]
    SHAP --> VIEW
    API -. Optional, consent-based history .-> DB[(MongoDB)]
```

## Model and evaluation

The saved model uses the Give Me Some Credit dataset (`default_2_years`) to estimate serious delinquency within two years. The final model is no-weight XGBoost; special-code indicator fields are excluded from final preprocessing. Its saved threshold is **0.16866935789585114**. Model scores are **uncalibrated**.

| Held-out test metric | Value |
|---|---:|
| Test records | 22,499 |
| Target prevalence | 6.51% |
| ROC-AUC | 0.8634 |
| PR-AUC (average precision) | 0.3918 |
| Precision | 0.3431 |
| Recall | 0.5656 |
| F1 | 0.4271 |

These are offline test-set results, not live operational or production performance. SHAP describes how features contribute to this model's output; it does not establish causality or explain what will happen to an individual.

## Technology

| Area | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide React |
| API | Python, FastAPI, Pydantic |
| Machine learning | XGBoost, SHAP, scikit-learn, pandas, NumPy, joblib |
| Persistence | MongoDB with PyMongo Async |
| Local/container serving | Docker, Docker Compose, Nginx |

## Project structure

```text
CrediScope/
├── backend/
│   ├── app/                 # API, configuration, database, schemas, services
│   ├── artifacts/shap/      # Saved SHAP references and validation artifacts
│   ├── models/              # Exported model, preprocessing, and configuration
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── public/
│   └── src/                 # Components, pages, hooks, data, and API client
├── docs/
│   └── images/              # Selected application screenshots
├── notebooks/               # Notebook documentation; original notebook not included
├── reports/                 # Evaluation reports and QA captures
├── docker-compose.yml
└── README.md
```

## Local setup

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
[ -e .env ] || cp .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Configure MongoDB, if needed, in your ignored `backend/.env`; never commit credentials. Model inference and SHAP do not require MongoDB. Prediction history requires a configured, reachable MongoDB instance.

### Frontend

```bash
cd frontend
npm ci
[ -e .env.local ] || cp .env.example .env.local  # optional; defaults to http://localhost:8000
npm run dev
```

Vite prefers `http://127.0.0.1:5173` and uses the next available port if it is occupied. Set `VITE_API_BASE_URL` in `frontend/.env.local` if the API runs at another address. FastAPI's local default is `http://127.0.0.1:8000`; interactive API documentation is at `http://127.0.0.1:8000/docs`. The backend CORS allowlist includes localhost and loopback frontend origins on ports 5173 and 5174 plus the known Vercel production origin; `CORS_ORIGINS` can specify a deployment-specific comma-separated allowlist.

## Tests

```bash
cd backend
pytest -q
```

```bash
cd frontend
npm run typecheck
npm run lint
npm test -- --run
npm run build
```

## Responsible use

CrediScope is a research and educational prototype, not an approved lending or loan-decision system. Its estimated probabilities are uncalibrated; SHAP contributions are explanatory, not causal. Historical test performance does not guarantee future generalization, and offline metrics are not live production monitoring.

## Project documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Data and model contract](docs/DATA_AND_MODEL_CONTRACT.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Product requirements](docs/PRODUCT_REQUIREMENTS.md)
- [Implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Project status](docs/STATUS.md)
