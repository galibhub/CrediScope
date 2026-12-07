# CrediScope model card

## Summary

CrediScope is an academic research and educational prototype for inspecting an exported binary classifier for the `default_2_years` target. It is not a lending, approval, rejection, underwriting, or production credit decision system.

## Data and target

- **Documented source:** Give Me Some Credit, the Kaggle competition dataset ([competition data page](https://www.kaggle.com/c/GiveMeSomeCredit/data)).
- **Original records:** 150,000.
- **Target:** `default_2_years`; class 1 denotes serious delinquency within two years.
- **Documented split:** 105,000 training, 22,501 validation, and 22,499 held-out test records; group-aware splitting is recorded in `backend/models/model_config.json`.
- **Held-out prevalence:** 1,464 of 22,499 records (6.507%). This class imbalance means accuracy alone is not an adequate summary.

## Model and input contract

- **Model:** XGBoost binary classifier, version 1.0.0; unweighted (`scale_pos_weight=1`).
- **Inference:** The exported preprocessing and classifier are used together from `backend/models/cred_scope_pipeline.joblib`.
- **Public API input:** 10 documented borrower attributes, with required and optional values specified in `docs/DATA_AND_MODEL_CONTRACT.md`.
- **Pipeline columns:** 14 ordered columns, including two special-code fields that are set to zero at inference and are not used by the final preprocessing.
- **SHAP columns:** 15 transformed names in the exported SHAP contract, including missingness indicators. The 10 API fields, 14 pipeline columns, and 15 SHAP names describe different stages and are not interchangeable counts.
- Ratios are not capped in the frontend. Missing values are passed to the saved pipeline's imputer. The three delay counts produce derived values only according to the documented model contract.

## Classification and calibration

- **Saved threshold:** `0.16866935789585114`.
- **Threshold selection:** Validation-set F1 maximization. The threshold is fixed during inference and was not selected on the held-out test set.
- **Probability calibration:** None. The original XGBoost probability output is uncalibrated. The documented sigmoid calibration experiment was not selected because Brier score and log loss were worse.
- Class 1 is returned when the model score meets or exceeds the threshold. The score is not a calibrated real-world probability or a lending decision.

## Held-out test results

These exact values are sourced from `backend/models/model_config.json` and `reports/final_test_metrics.csv` and are offline evaluation metrics, not live operating statistics.

| Metric | Value |
|---|---:|
| Test records | 22,499 |
| ROC-AUC | 0.8633827338250976 (86.34%) |
| PR-AUC / Average precision | 0.3917615657295974 (39.18%) |
| Precision | 0.3431413178615831 (34.31%) |
| Recall | 0.5655737704918032 (56.56%) |
| F1 | 0.4271343822543204 (42.71%) |
| Accuracy | 0.9012845015334014 (90.13%) |
| Balanced accuracy | 0.7451115821795835 (74.51%) |
| Brier score | 0.04815761386759491 |
| Log loss | 0.1752365622455912 |
| MCC | 0.3907601209758897 |

Confusion matrix, with actual classes in rows and predicted classes in columns: `[[19450, 1585], [636, 828]]`.

## Explainability

- The app's individual `/explain` response uses the same submitted input and reports SHAP contributions on raw model output (log-odds).
- Saved global explanations use a 100-row training background; exported global validation explanations use 500 validation records.
- Positive SHAP values push this model's raw output toward class 1; negative values push it away. SHAP does not establish causality.
- Correlated late-payment features overlap; their contributions must not be treated as independent effects.
- A saved validation waterfall is an illustration, not an explanation of a live assessment.

## Intended use and limitations

Use this project only for academic exploration, software demonstration, and research discussion. Historical data may not represent current populations or other settings. The score is uncalibrated, the classes depend on a fixed threshold, and the model can be wrong. Do not use it to make or automate decisions about real people, loans, creditworthiness, approvals, or rejections.

## Integrity and artifacts

The exported XGBoost model, preprocessing pipeline, feature ordering, threshold, SHAP artifacts, and final held-out metrics are treated as immutable project inputs. UI and API work must not be described as improving predictive performance.
