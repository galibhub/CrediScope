import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { BorrowerInput, ExplanationResponse, PredictionResponse } from '../../lib/api'
import { IndividualPredictionExplanation } from './IndividualPredictionExplanation'

const input: BorrowerInput = {
  credit_usage: 0.2, age: null, late_30_59_count: 0, debt_burden: 0.1,
  monthly_income: 4000, active_credit_accounts: 3, late_90_plus_count: 0,
  property_loans: 1, late_60_89_count: 0, dependents: null,
}
const prediction: PredictionResponse = {
  prediction: 0, prediction_label: 'Serious Delinquency Not Predicted', estimated_probability: 0.055,
  decision_threshold: 0.16866935789585114, prediction_period: 'Within 2 Years',
  calibration_status: 'Uncalibrated', model_version: '1.0.0', notice: 'Academic research only.',
  prediction_id: null, persisted: false, input_snapshot_saved: false, shap_explanation_saved: false,
  persistence_warning: null, batch_id: null, original_row_number: null,
}
const emptyExplanation: ExplanationResponse = {
  prediction: 0, prediction_label: prediction.prediction_label, estimated_probability: prediction.estimated_probability,
  decision_threshold: prediction.decision_threshold, prediction_period: prediction.prediction_period,
  calibration_status: 'Uncalibrated', base_value: -2, raw_model_output: -2.8, shap_sum_plus_base: -2.8,
  explanation_scale: 'Raw model output (log-odds)', top_factors: [], all_factors: [],
  correlation_note: 'Derived delay features overlap with component delay counts.', notice: 'Research prototype.',
}

describe('individual prediction explanation panels', () => {
  it('explains a class 0 score below threshold and reports an empty SHAP response honestly', () => {
    render(<IndividualPredictionExplanation prediction={prediction} input={input} explanation={emptyExplanation} loading={false} error={null} onRetry={vi.fn()} />)
    expect(screen.getByText('Class 0 · Serious Delinquency Not Predicted')).toBeInTheDocument()
    expect(screen.getByText(/below the decision threshold/i)).toBeInTheDocument()
    expect(screen.getByText(/11.37 percentage points/i)).toBeInTheDocument()
    expect(screen.getByText('No individual SHAP factors returned')).toBeInTheDocument()
    expect(screen.getByText(/will not infer or substitute an explanation/i)).toBeInTheDocument()
    expect(screen.getByText(/not a guaranteed real-world outcome/i)).toBeInTheDocument()
  })

  it('shows a loading state while the actual SHAP endpoint is working', () => {
    render(<IndividualPredictionExplanation prediction={prediction} input={input} explanation={null} loading error={null} onRetry={vi.fn()} />)
    expect(screen.getByText('Generating individual SHAP explanation from the submitted assessment')).toBeInTheDocument()
  })
})
