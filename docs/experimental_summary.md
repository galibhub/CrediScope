# CrediScope – Experimental Summary

## Final Model
No Weight XGBoost without special-code indicators.

## Selected Threshold: 0.168669

## Final Test Metrics

 Accuracy  Precision  Recall  F1 Score  ROC-AUC  PR-AUC (AP)  Balanced Accuracy  Brier Score  Log Loss   MCC
    0.901      0.343   0.566     0.427    0.863        0.392              0.745        0.048     0.175 0.391

## Confusion Matrix

                   Predicted No Default  Predicted Default
Actual No Default                 19450               1585
Actual Default                      636                828

## Data Split

   Dataset  Records  Default_Count  Default_Rate_Percent
  Training   105000           6987                 6.654
Validation    22501           1575                 7.000
   Testing    22499           1464                 6.507

## Main SHAP Features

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

## Probability Calibration

Sigmoid calibration was evaluated but not selected because
Brier Score and Log Loss were worse than original XGBoost.
