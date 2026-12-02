# CrediScope – Model Card

## Project
Explainable Credit Risk Assessment and Serious Delinquency Prediction.

## Dataset
Give Me Some Credit – Kaggle Competition.
https://www.kaggle.com/c/GiveMeSomeCredit/data

## Target
`default_2_years`

- 0: No serious delinquency
- 1: Serious delinquency within two years

## Final Model
No-weight XGBoost without special-code indicators.

## Validation-selected threshold: 0.168669

## Probability Calibration
Uncalibrated original XGBoost probability output.

## Final Test Metrics

 Accuracy  Precision  Recall  F1 Score  ROC-AUC  PR-AUC (AP)  Balanced Accuracy  Brier Score  Log Loss   MCC
    0.901      0.343   0.566     0.427    0.863        0.392              0.745        0.048     0.175 0.391

## SHAP Top Features

                      Feature  Mean_Absolute_SHAP
          other__credit_usage               0.581
    payment__total_late_count               0.372
                   other__age               0.249
other__active_credit_accounts               0.214
           other__debt_burden               0.137
        other__monthly_income               0.113
        other__property_loans               0.071
    payment__any_late_payment               0.051
    payment__late_30_59_count               0.030
  payment__late_90_plus_count               0.022

## Important Limitations

- Historical data may not generalize to modern populations.
- This is an academic prototype, not a real loan approval system.
- Predictions are estimates, not guaranteed outcomes.
- Probabilities have not been calibrated.
- Special code indicators are not used by the final model.
- The model should not independently approve or reject loans.
