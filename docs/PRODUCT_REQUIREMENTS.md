# Product Requirements — CrediScope

## Product definition
CrediScope is an academic web application that demonstrates an explainable ML workflow for estimating whether a borrower may experience serious delinquency (90+ days past due) within two years. It is not a bank, credit bureau, underwriting engine, or loan approval tool.

## Users and primary jobs
1. **Student/researcher:** inspect model evaluation, understand the dataset/model limits, and demonstrate how the model works.
2. **Demo user:** enter borrower attributes, receive a prediction, and inspect the factors contributing to that individual result.
3. **Researcher with a file:** upload a CSV and run batch predictions, then export the results.

No borrower account, name, email, national ID, phone, or real customer identity is required.

## Main navigation
- Overview
- New Assessment
- Batch Analysis
- Prediction History
- Model Insights
- Model & Project Information

## Required user flows
### Single assessment
1. User enters the ten model input fields.
2. Form explains units/meaning and which fields may be left unknown.
3. Client validates basic types and non-negative values; backend is authoritative.
4. API returns class, uncalibrated estimated probability, threshold, horizon and disclaimer.
5. User can request a SHAP explanation for the same input.
6. Explanation ranks influential inputs, indicates direction, and states that contributions are not causal.
7. Saving a record requires explicit opt-in. Do not collect identity information.

### Batch analysis
- Accept CSV with the exact ten input column names; document optional fields and the 96/98 restriction.
- Validate file type, size and row count; enforce API limit of 500 records per request or process safely in chunks with an explicit overall limit.
- Show row-level validation failures, results and a downloadable CSV.
- Do not fabricate a sample result table. Provide a downloadable template with headers only.
- Persist batch results only on explicit user action and explain what will be stored.

### Overview and model insights
- Use actual values from `reports/` and `backend/models/model_config.json`.
- Clearly label metrics as the **held-out offline test evaluation**, with n=22,499 and target prevalence 6.51%.
- Give priority to PR-AUC/AP, recall, precision and F1. Accuracy may be shown with class imbalance context.
- Show the actual confusion matrix and global SHAP importance from exported CSV/artifacts.
- Do not label test metrics as current production performance or live monitoring.

### Prediction history
- Empty state on first run.
- Show only real saved predictions, with timestamp, result, estimated score, model version and source.
- Provide All Predictions, Individual Assessments and Batch Assessments views with ID search, class/source/date filters, pagination, batch grouping and record deletion.
- A batch has one unique batch ID and one UUID prediction record for every valid CSV row, retaining that row's original CSV line number. Batch summaries and individual predictions must remain distinct.
- Prediction detail includes class, uncalibrated score, saved threshold, timestamp, horizon, human-readable interpretation, consented inputs and that record's saved individual SHAP explanation when available.
- No preloaded fictitious users or fabricated history.
- Independently default off: saving prediction history, an input snapshot, and individual SHAP data. Explain each choice and provide deletion controls. Do not recalculate a missing historical explanation or substitute global SHAP.

### Model monitoring
- Before records exist, show a clear no-data state.
- With real prediction records, monitoring may show prediction volume, predicted-class proportions and score distribution over time.
- Do not claim drift, accuracy, recall or calibration from predictions alone. Ground-truth labels are needed for performance monitoring; display that limitation.

## Functional requirements
- REST API for health, model info, single prediction, batch prediction, SHAP explanation, paginated/filterable prediction and batch history, detail retrieval and deletion.
- MongoDB for real history only; environment-based connection settings and truthful empty states.
- React + TypeScript + Vite + Tailwind frontend; reusable form, metric, table, chart, alert and empty-state components.
- Loading, validation, API failure, empty and success states for every major workflow.
- Accessible labels, keyboard navigation, focus states, contrast and responsive layouts.
- CSV download for batch results and an empty CSV template.

## Non-functional requirements
- Keep the implementation suitable for local Mac Mini M4 development.
- Keep model files local; no model retraining or external model API calls.
- Avoid unnecessary dependencies and oversized abstractions.
- Protect secrets; use `.env.example` and safe defaults.
- Do not expose the app publicly without a separate security/authentication/privacy review.
- Add tests for API validation, prediction output contract, SHAP response shape, persistence, and key frontend flows.

## Explicitly out of scope
- Real loan approval/denial or credit eligibility decisions.
- Real-time credit bureau integrations.
- User identity verification, payment, or multi-tenant banking infrastructure.
- Claims of model fairness, regulatory compliance, causal explanation, calibrated probability, or production validation unless separately established.
