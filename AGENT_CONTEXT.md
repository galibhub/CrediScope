# CrediScope — Compact Project Context

## Goal
Build a polished, credible academic full-stack application for **explainable estimation of serious delinquency within two years**. It is a research/educational prototype, not a real lending decision system.

## Current repository state
- `backend/`: a starter FastAPI service, tests, pinned requirements, saved model and SHAP artifacts already exist. Audit and improve them; do not replace them blindly.
- `backend/models/`: exported full sklearn preprocessing + XGBoost pipeline, separate preprocessor/model files, JSON model config and input schema.
- `backend/artifacts/shap/`: TreeExplainer background, global importance, 500-row validation SHAP values, summary/bar plots and one validation waterfall example.
- `reports/`: actual offline evaluation reports and experiment comparisons.
- `frontend/`: React + TypeScript workspace and public research site are implemented. Public routes are `/`, `/about`, `/methodology`, and `/demo`; workspace routes are under `/workspace`. The demo uses real prediction/SHAP endpoints with all persistence options disabled. See `docs/STATUS.md` for current QA.
- MongoDB prediction-history persistence is implemented with PyMongo Async; live Atlas ping, indexes, CRUD, snapshot consent behavior, cleanup and frontend history integration were verified on 2026-12-02. See `docs/STATUS.md` for the current QA state.
- `notebooks/` contains only a README placeholder. The original Colab `.ipynb` is not in this ZIP; copy it here separately if needed.
- Raw dataset is not included. Inference uses the saved pipeline and does not require retraining or the raw dataset.

## Final model — immutable contract
- Dataset: Give Me Some Credit; 150,000 original records.
- Target: `default_2_years` = serious delinquency within the next two years.
- Final model: no-class-weight XGBoost with the special-code indicator features excluded from final preprocessing.
- Selected decision threshold: **0.16866935789585114**, selected using validation F1. Keep unchanged.
- Probabilities are **uncalibrated**. Never label them calibrated or guaranteed.
- Held-out test set: 22,499 records; default prevalence 6.507%.
- Test metrics: Accuracy 0.9013, Precision 0.3431, Recall 0.5656, F1 0.4271, ROC-AUC 0.8634, PR-AUC/AP 0.3918, Balanced Accuracy 0.7451, Brier 0.0482, Log Loss 0.1752, MCC 0.3908.
- Confusion matrix: TN 19,450; FP 1,585; FN 636; TP 828.
- Do not headline 90.1% accuracy alone because the target is imbalanced. Show PR-AUC, recall, precision, F1 and prevalence with sample size.

## Ten user inputs, exact API field names
`credit_usage`, `age`, `late_30_59_count`, `debt_burden`, `monthly_income`, `active_credit_accounts`, `late_90_plus_count`, `property_loans`, `late_60_89_count`, `dependents`.

Optional/nullable inputs in the current API: `age`, all three late-count fields, `monthly_income`, `dependents`. `credit_usage`, `debt_burden`, `active_credit_accounts`, and `property_loans` are required. Values 96 and 98 in the late-count fields are special codes and must be rejected; the user should submit null for unknown values.

The saved model expects the original 10 inputs plus derived columns in `model_columns.json`. Derive:
- `total_late_count`: sum the three late-count fields only when all three are known; otherwise missing.
- `any_late_payment`: 1 if any known count is greater than zero, 0 if all three are known and zero; otherwise missing.
- `delay_code_96` and `delay_code_98` are required in the saved dataframe schema but final preprocessing does not use them; set them to zero for inference. Never expose them as user inputs.
- Let the saved preprocessing pipeline impute missing values. Do not impute or scale manually in the API/frontend.

## Explainability
- SHAP TreeExplainer uses interventional perturbation and a saved training-only background sample of 100 records.
- Global validation explanations use 500 validation records.
- SHAP values are on raw model-output/log-odds scale. Positive contributions increase the model score; negative contributions decrease it. These are not causal effects.
- `total_late_count` and its component late-count variables are correlated/overlapping; avoid presenting their SHAP values as independent causal effects.
- `shap_waterfall_example.png` is a validation-set example, not a current customer prediction.

## Product principles
- Backend and MongoDB persistence are implemented; frontend/API integration and local browser QA are complete. Atlas connectivity and history CRUD have been live-verified; do not repeat unnecessary live operations.
- UI must look like a serious financial analytics/research product: restrained, clean, information-dense, accessible, responsive. No generic AI gradients, neon colors, fake activity, decorative charts, or made-up customers.
- Dashboard uses actual report files for offline test evaluation. Live history and monitoring panels stay empty until actual records exist.
- Explain that this is an academic estimate, within a two-year horizon, with uncalibrated probability output. Never imply loan approval/denial.

## Read next
See `docs/PRODUCT_REQUIREMENTS.md`, `docs/DATA_AND_MODEL_CONTRACT.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, and `docs/IMPLEMENTATION_ROADMAP.md` as needed. The current state is in `docs/STATUS.md`.
