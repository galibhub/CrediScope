import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { api, type BorrowerInput, type ExplanationResponse, type PredictionResponse } from '../../lib/api'
import { ScenarioComparison } from './ScenarioComparison'

vi.mock('../../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/api')>()
  return { ...actual, api: { ...actual.api, predict: vi.fn(), explain: vi.fn() } }
})

const baselineInput: BorrowerInput = {
  credit_usage: 0.42, age: 42, late_30_59_count: 1, debt_burden: 0.28,
  monthly_income: 5200, active_credit_accounts: 5, late_90_plus_count: 0,
  property_loans: 1, late_60_89_count: 0, dependents: 1,
}
const basePrediction: PredictionResponse = {
  prediction: 0, prediction_label: 'Serious Delinquency Not Predicted', estimated_probability: 0.1,
  decision_threshold: 0.16866935789585114, prediction_period: 'Within 2 Years',
  calibration_status: 'Uncalibrated', model_version: '1.0.0', notice: 'Academic research prototype.',
  prediction_id: null, persisted: false, input_snapshot_saved: false, shap_explanation_saved: false,
  persistence_warning: null, batch_id: null, original_row_number: null,
}
const scenarioPrediction: PredictionResponse = { ...basePrediction, prediction: 1, prediction_label: 'Serious Delinquency Predicted', estimated_probability: 0.2 }
const scenarioExplanation: ExplanationResponse = {
  prediction: 1, prediction_label: scenarioPrediction.prediction_label,
  estimated_probability: scenarioPrediction.estimated_probability,
  decision_threshold: scenarioPrediction.decision_threshold,
  prediction_period: scenarioPrediction.prediction_period, calibration_status: 'Uncalibrated',
  base_value: -2.1, raw_model_output: -1.2, shap_sum_plus_base: -1.2,
  explanation_scale: 'Raw model output (log-odds)', top_factors: [],
  all_factors: [{ feature: 'other__credit_usage', feature_label: 'Credit utilization', shap_value: 0.4, direction: 'increases_default_score' }],
  correlation_note: 'Features may overlap.', notice: 'Academic estimate.',
}

beforeEach(() => vi.clearAllMocks())

describe('hypothetical scenario comparison', () => {
  it('uses actual model APIs, disables all persistence, and compares matching scores and explanations', async () => {
    const user = userEvent.setup()
    vi.mocked(api.predict).mockResolvedValue(scenarioPrediction)
    vi.mocked(api.explain).mockResolvedValue(scenarioExplanation)
    render(<ScenarioComparison baselineInput={baselineInput} baselinePrediction={basePrediction} baselineExplanation={null} />)

    await user.click(screen.getByRole('button', { name: 'Compare scenario' }))
    const utilization = screen.getByLabelText(/Credit utilization/)
    await user.clear(utilization)
    await user.type(utilization, '0.8')
    await user.click(screen.getByRole('button', { name: /Run unsaved comparison/i }))

    expect(await screen.findByText('+10.00 pp')).toBeInTheDocument()
    expect(screen.getAllByText('Credit utilization').length).toBeGreaterThan(0)
    expect(screen.getByText('0.42 → 0.8')).toBeInTheDocument()
    expect(await screen.findByText('Features may overlap.')).toBeInTheDocument()
    expect(api.predict).toHaveBeenCalledWith({ ...baselineInput, credit_usage: 0.8 }, {
      persist: false, saveInputSnapshot: false, saveShapExplanation: false,
    })
    await waitFor(() => expect(api.explain).toHaveBeenCalledWith({ ...baselineInput, credit_usage: 0.8 }))
  })

  it('does not show an explanation that fails to match the hypothetical prediction', async () => {
    const user = userEvent.setup()
    vi.mocked(api.predict).mockResolvedValue(scenarioPrediction)
    vi.mocked(api.explain).mockResolvedValue({ ...scenarioExplanation, estimated_probability: 0.25 })
    render(<ScenarioComparison baselineInput={baselineInput} baselinePrediction={basePrediction} baselineExplanation={null} />)
    await user.click(screen.getByRole('button', { name: 'Compare scenario' }))
    await user.click(screen.getByRole('button', { name: /Run unsaved comparison/i }))
    expect(await screen.findByText(/did not match the hypothetical prediction/i)).toBeInTheDocument()
    expect(screen.queryByText('Features may overlap.')).not.toBeInTheDocument()
  })
})
