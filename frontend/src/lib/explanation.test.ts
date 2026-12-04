import { describe, expect, it } from 'vitest'
import type { BorrowerInput, PredictionResponse, ShapFactor } from './api'
import { FEATURE_DICTIONARY, buildPlainLanguageSummary, comparePredictionToThreshold, describeShapFeature, hasIndividualShapExplanation, rankTopShapFactors, splitShapFactors } from './explanation'

const input: BorrowerInput = {
  credit_usage: 0.42, age: null, late_30_59_count: 2, debt_burden: 0.28,
  monthly_income: null, active_credit_accounts: 5, late_90_plus_count: 0,
  property_loans: 1, late_60_89_count: 1, dependents: null,
}
const factor = (feature: string, shap_value: number, direction: ShapFactor['direction']): ShapFactor => ({
  feature, feature_label: feature, shap_value, direction, preprocessed_value: 987.65,
})
const prediction = (predictionClass: 0 | 1, score: number): PredictionResponse => ({
  prediction: predictionClass,
  prediction_label: predictionClass === 1 ? 'Serious Delinquency Predicted' : 'Serious Delinquency Not Predicted',
  estimated_probability: score, decision_threshold: 0.16866935789585114,
  prediction_period: 'Within 2 Years', calibration_status: 'Uncalibrated', model_version: '1.0.0',
  notice: 'Research use only.', prediction_id: null, persisted: false,
  input_snapshot_saved: false, shap_explanation_saved: false, persistence_warning: null,
  batch_id: null, original_row_number: null,
})

describe('individual explanation mapping and interpretation', () => {
  it('provides the documented human-readable labels', () => {
    expect(FEATURE_DICTIONARY).toMatchObject({
      credit_usage: 'Credit Utilization', total_late_count: 'Total Payment Delays',
      late_30_59_count: '30–59 Day Delays', late_60_89_count: '60–89 Day Delays',
      late_90_plus_count: '90+ Day Delays', any_late_payment: 'Previous Payment Delay Indicator',
      age: 'Borrower Age', debt_burden: 'Debt Burden Ratio', monthly_income: 'Monthly Income',
      active_credit_accounts: 'Active Credit Accounts', property_loans: 'Property Loans', dependents: 'Number of Dependents',
    })
  })

  it('maps transformer-prefixed raw features to submitted values, never to imputed SHAP values', () => {
    expect(describeShapFeature(factor('other__credit_usage', 0.1, 'increases_default_score'), input))
      .toMatchObject({ label: 'Credit Utilization', valueLabel: '0.42', submittedValue: 0.42, source: 'input' })
    expect(describeShapFeature(factor('payment__late_30_59_count', 0.1, 'increases_default_score'), input))
      .toMatchObject({ label: '30–59 Day Delays', valueLabel: '2', submittedValue: 2 })
    const missing = describeShapFeature(factor('other__monthly_income', 0.1, 'decreases_default_score'), input)
    expect(missing).toMatchObject({ label: 'Monthly Income', valueLabel: 'Not provided', submittedValue: null })
    expect(missing.valueLabel).not.toContain('987.65')
  })

  it('handles missingness indicators without showing transformed values as submitted data', () => {
    expect(describeShapFeature(factor('other__missingindicator_age', 0.2, 'increases_default_score'), input))
      .toMatchObject({ label: 'Borrower Age · Missingness Indicator', valueLabel: 'Not provided', source: 'missing-indicator' })
    expect(describeShapFeature(factor('other__missingindicator_credit_usage', 0.2, 'decreases_default_score'), input).valueLabel)
      .toBe('0.42')
  })

  it('derives total and any-delay features only when all three submitted counts exist', () => {
    expect(describeShapFeature(factor('payment__total_late_count', 0.2, 'increases_default_score'), input))
      .toMatchObject({ label: 'Total Payment Delays', submittedValue: 3, source: 'derived' })
    expect(describeShapFeature(factor('payment__any_late_payment', -0.2, 'decreases_default_score'), input))
      .toMatchObject({ label: 'Previous Payment Delay Indicator', submittedValue: 1, source: 'derived' })
    const incomplete = { ...input, late_90_plus_count: null }
    expect(describeShapFeature(factor('payment__total_late_count', 0.2, 'increases_default_score'), incomplete).valueLabel)
      .toContain('Not derived')
  })

  it('calculates class 0 and class 1 threshold comparisons in percentage points', () => {
    const above = comparePredictionToThreshold(prediction(1, 0.649), input)
    expect(above).toMatchObject({ relation: 'above', crossedThreshold: true, providedInputs: 7 })
    expect(above.distancePercentagePoints).toBeCloseTo((0.649 - 0.16866935789585114) * 100)
    const below = comparePredictionToThreshold(prediction(0, 0.05), input)
    expect(below).toMatchObject({ relation: 'below', crossedThreshold: false })
    const equal = comparePredictionToThreshold(prediction(1, 0.16866935789585114), input)
    expect(equal).toMatchObject({ relation: 'at', distancePercentagePoints: 0, crossedThreshold: true })
  })

  it('splits actual positive/negative SHAP directions and ranks by absolute magnitude', () => {
    const factors = [
      factor('other__credit_usage', 0.2, 'increases_default_score'),
      factor('payment__late_30_59_count', -0.7, 'decreases_default_score'),
      factor('other__age', 0.01, 'no_material_change'),
    ]
    expect(splitShapFactors(factors).increasing).toEqual([factors[0]])
    expect(splitShapFactors(factors).decreasing).toEqual([factors[1]])
    expect(rankTopShapFactors(factors, 2)).toEqual([factors[1], factors[0]])
    expect(hasIndividualShapExplanation({ all_factors: [] })).toBe(false)
  })

  it('builds a cautious summary from the strongest returned factors and verified input meanings', () => {
    const factors = [
      factor('other__credit_usage', 0.2, 'increases_default_score'),
      factor('payment__late_30_59_count', -0.7, 'decreases_default_score'),
      factor('other__age', 0.01, 'no_material_change'),
      factor('unknown__encoded_feature', 0.005, 'increases_default_score'),
    ]
    const summary = buildPlainLanguageSummary(factors, input, 2)
    expect(summary.strongest.map(({ descriptor }) => descriptor.label)).toEqual(['30–59 Day Delays', 'Credit Utilization'])
    expect(summary.increasing).toHaveLength(1)
    expect(summary.decreasing).toHaveLength(1)
    expect(summary.text).toContain('do not establish causes')
    expect(describeShapFeature(factors[3], input).meaning).toContain('not verified')
  })
})
