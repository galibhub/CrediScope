import { describe, expect, it } from 'vitest'
import type { AssessmentReportData } from './assessmentReport'
import { buildAssessmentPdf } from './assessmentReport'

const report: AssessmentReportData = {
  input: {
    credit_usage: 0.42,
    age: null,
    late_30_59_count: 2,
    debt_burden: 0.28,
    monthly_income: null,
    active_credit_accounts: 5,
    late_90_plus_count: 0,
    property_loans: 1,
    late_60_89_count: null,
    dependents: null,
  },
  prediction: {
    prediction: 1,
    prediction_label: 'Serious Delinquency Predicted',
    estimated_probability: 0.231234,
    decision_threshold: 0.16866935789585114,
    prediction_period: 'Within 2 Years',
    calibration_status: 'Uncalibrated',
    model_version: '1.0.0',
  },
  explanation: {
    prediction: 1,
    prediction_label: 'Serious Delinquency Predicted',
    estimated_probability: 0.231234,
    decision_threshold: 0.16866935789585114,
    prediction_period: 'Within 2 Years',
    calibration_status: 'Uncalibrated',
    base_value: -2.1,
    raw_model_output: -1.2,
    shap_sum_plus_base: -1.2,
    explanation_scale: 'Raw model output (log-odds)',
    top_factors: [],
    all_factors: [
      { feature: 'other__credit_usage', feature_label: 'Credit utilization', shap_value: 0.8, direction: 'increases_default_score' },
      { feature: 'payment__late_30_59_count', feature_label: '30–59 day delays', shap_value: -0.3, direction: 'decreases_default_score' },
    ],
    correlation_note: 'Late payment variables overlap.',
    notice: 'Academic estimate.',
  },
  reference: 'test-assessment-001',
  resultReceivedAt: new Date('2026-12-03T10:00:00Z'),
}

describe('assessment PDF report', () => {
  it('builds a valid PDF from the actual result and matching explanation', async () => {
    const pdf = await buildAssessmentPdf(report)
    const bytes = new Uint8Array(pdf.output('arraybuffer'))
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
    expect(bytes.length).toBeGreaterThan(2500)
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })

  it('builds a valid report when input snapshots or matching SHAP are unavailable', async () => {
    const pdf = await buildAssessmentPdf({ ...report, input: null, explanation: { ...report.explanation!, estimated_probability: 0.1 } })
    const bytes = new Uint8Array(pdf.output('arraybuffer'))
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
  })
})
