import modelConfig from '../../../backend/models/model_config.json'
import metricsCsv from '../../../reports/final_test_metrics.csv?raw'
import confusionCsv from '../../../reports/confusion_matrix.csv?raw'
import shapCsv from '../../../backend/artifacts/shap/global_feature_importance.csv?raw'

export type Metric = { label: string; value: number; format: 'percent' | 'decimal' }

function csvRows(text: string): string[][] {
  return text.trim().split(/\r?\n/).map((line) => line.split(','))
}

const metricsRows = csvRows(metricsCsv)
const metricKeys = metricsRows[0]
const metricValues = metricsRows[1]
const metricMap = Object.fromEntries(metricKeys.map((key, index) => [key, Number(metricValues[index])]))

export const evaluation = {
  model: modelConfig.model_name,
  version: modelConfig.model_version,
  threshold: modelConfig.threshold,
  horizon: modelConfig.prediction_period,
  calibration: modelConfig.probability_calibration.status,
  sampleSize: modelConfig.dataset.test_records,
  prevalence: 1464 / modelConfig.dataset.test_records,
  dataset: {
    name: modelConfig.dataset.name,
    originalRecords: modelConfig.dataset.original_records,
    trainingRecords: modelConfig.dataset.training_records,
    validationRecords: modelConfig.dataset.validation_records,
    testRecords: modelConfig.dataset.test_records,
  },
  publicMetrics: [
    { label: 'ROC-AUC', value: metricMap['ROC-AUC'], format: 'percent' },
    { label: 'PR-AUC', value: metricMap['PR-AUC (AP)'], format: 'percent' },
    { label: 'Precision', value: metricMap.Precision, format: 'percent' },
    { label: 'Recall', value: metricMap.Recall, format: 'percent' },
    { label: 'F1 score', value: metricMap['F1 Score'], format: 'percent' },
  ] satisfies Metric[],
  metrics: [
    { label: 'PR-AUC · Average precision', value: metricMap['PR-AUC (AP)'], format: 'percent' },
    { label: 'Recall', value: metricMap.Recall, format: 'percent' },
    { label: 'Precision', value: metricMap.Precision, format: 'percent' },
    { label: 'F1 score', value: metricMap['F1 Score'], format: 'percent' },
  ] satisfies Metric[],
  secondary: [
    { label: 'ROC-AUC', value: metricMap['ROC-AUC'] },
    { label: 'Accuracy', value: metricMap.Accuracy },
    { label: 'Balanced accuracy', value: metricMap['Balanced Accuracy'] },
    { label: 'Brier score', value: metricMap['Brier Score'] },
    { label: 'Log loss', value: metricMap['Log Loss'] },
    { label: 'MCC', value: metricMap.MCC },
  ],
}

const confusionRows = csvRows(confusionCsv)
export const confusionMatrix = [
  { actual: 'No serious delinquency', predictedNo: Number(confusionRows[1][1]), predictedYes: Number(confusionRows[1][2]) },
  { actual: 'Serious delinquency', predictedNo: Number(confusionRows[2][1]), predictedYes: Number(confusionRows[2][2]) },
]

const featureLabels: Record<string, string> = {
  credit_usage: 'Credit utilization',
  total_late_count: 'Total late payments',
  age: 'Age',
  active_credit_accounts: 'Active credit accounts',
  debt_burden: 'Debt burden',
  monthly_income: 'Monthly income',
  property_loans: 'Property loans',
  any_late_payment: 'Any late payment',
  late_30_59_count: '30–59 day delays',
  late_90_plus_count: '90+ day delays',
  dependents: 'Dependents',
  late_60_89_count: '60–89 day delays',
  missingindicator_monthly_income: 'Income missing indicator',
  missingindicator_dependents: 'Dependents missing indicator',
  missingindicator_age: 'Age missing indicator',
}

export const globalImportance = csvRows(shapCsv).slice(1).map(([rawFeature, rawValue]) => {
  const feature = rawFeature.split('__').at(-1) ?? rawFeature
  return { feature: featureLabels[feature] ?? feature, value: Number(rawValue) }
}).filter((item) => Number.isFinite(item.value))
