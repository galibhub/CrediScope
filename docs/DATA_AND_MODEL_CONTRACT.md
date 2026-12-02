# Data and Model Contract

## Source of truth
The immutable exported artifacts are in `backend/models/`, `backend/artifacts/shap/`, and `reports/`. `backend/models/model_config.json` is the authoritative machine-readable model configuration. CSV reports are authoritative for exported evaluation tables.

## Input schema
| API field | Meaning | Required? | Validation |
|---|---|---:|---|
| `credit_usage` | Unsecured credit utilization ratio | Yes | number >= 0; do not cap at 1 |
| `age` | Borrower's age in years | No | integer 18–120 when supplied |
| `late_30_59_count` | Number of 30–59 day payment delays | No | integer >= 0; reject 96 and 98 |
| `debt_burden` | Debt/financial-obligation ratio | Yes | number >= 0; do not invent a cap |
| `monthly_income` | Monthly income | No | number >= 0 |
| `active_credit_accounts` | Open credit lines and loans | Yes | integer >= 0 |
| `late_90_plus_count` | Number of 90+ day payment delays | No | integer >= 0; reject 96 and 98 |
| `property_loans` | Real-estate loans or lines | Yes | integer >= 0 |
| `late_60_89_count` | Number of 60–89 day payment delays | No | integer >= 0; reject 96 and 98 |
| `dependents` | Number of dependents | No | integer >= 0 |

The user interface should use plain labels and short helper text. Keep the underlying API names unchanged.

## Derived model columns
The pipeline input order is stored in `backend/models/model_columns.json`:
`credit_usage`, `age`, `late_30_59_count`, `debt_burden`, `monthly_income`, `active_credit_accounts`, `late_90_plus_count`, `property_loans`, `late_60_89_count`, `dependents`, `delay_code_96`, `delay_code_98`, `total_late_count`, `any_late_payment`.

- For all three late-count inputs known: `total_late_count = sum(counts)`; `any_late_payment = 1` if any count > 0 else 0.
- If any of the three inputs is null: both derived features are null.
- For inference, set `delay_code_96 = 0` and `delay_code_98 = 0`; these fields are not used by final preprocessing and must not be asked of users.
- Pass nulls through to the saved pipeline's imputer. Do not add duplicate imputation, scaling, clipping, or feature engineering in the frontend.

## Final evaluation snapshot
- Dataset: Give Me Some Credit, 150,000 records.
- Split: 105,000 train; 22,501 validation; 22,499 test, group-aware.
- Test default count: 1,464 / 22,499 (6.507%).
- Threshold: 0.16866935789585114, selected on validation F1.
- Accuracy 0.9013; Precision 0.3431; Recall 0.5656; F1 0.4271; ROC-AUC 0.8634; PR-AUC/AP 0.3918; Balanced Accuracy 0.7451; Brier 0.0482; Log Loss 0.1752; MCC 0.3908.
- Confusion matrix: [[19450, 1585], [636, 828]] for rows actual [no delinquency, delinquency] and columns predicted [no delinquency, delinquency].
- Probability calibration: none. Label probability output as uncalibrated.

## SHAP contract
- Use saved SHAP artifacts and same preprocessing as model inference.
- Explain positive-class model score. SHAP raw output is log-odds, not percentage points.
- Positive SHAP means pushes model score toward serious delinquency; negative means pushes away.
- SHAP is an explanation of model behavior, not a causal explanation or proof of why a borrower will default.
- Correlated late-payment variables overlap. Avoid adding their contributions as though independent.
- The saved waterfall is one validation-set example, not a live customer's explanation.

## Integrity rules
- Never retrain, replace or modify the model/pipeline.
- Never alter threshold or final test metrics to improve the UI.
- Never manufacture metric values, training rows, live users, prediction records, drift alerts or model-performance history.
- If a displayed field is unavailable, omit it or show a truthful no-data state.
