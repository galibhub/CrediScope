import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { ExplanationResponse, PredictionResponse } from '../lib/api'
import { api } from '../lib/api'
import App from '../App'
import { DemoPage } from './DemoPage'

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>()
  return {
    ...actual,
    api: {
      ...actual.api,
      predict: vi.fn(),
      explain: vi.fn(),
      history: vi.fn(),
    },
  }
})

const prediction: PredictionResponse = {
  prediction: 0,
  prediction_label: 'Serious Delinquency Not Predicted',
  estimated_probability: 0.0353,
  decision_threshold: 0.16866935789585114,
  prediction_period: 'Within 2 Years',
  calibration_status: 'Uncalibrated',
  model_version: '1.0.0',
  notice: 'Academic research prototype. Uncalibrated estimates within two years.',
  prediction_id: null,
  persisted: false,
  input_snapshot_saved: false,
  shap_explanation_saved: false,
  persistence_warning: null,
  batch_id: null,
  original_row_number: null,
}

const explanation: ExplanationResponse = {
  prediction: 0,
  prediction_label: prediction.prediction_label,
  estimated_probability: prediction.estimated_probability,
  decision_threshold: prediction.decision_threshold,
  prediction_period: prediction.prediction_period,
  calibration_status: 'Uncalibrated',
  base_value: -2.1,
  raw_model_output: -1.2,
  shap_sum_plus_base: -1.2,
  explanation_scale: 'Raw model output (log-odds)',
  top_factors: [],
  all_factors: [{
    feature: 'other__credit_usage',
    feature_label: 'Credit utilization',
    shap_value: -0.3,
    direction: 'decreases_default_score',
    preprocessed_value: 0.73,
  }],
  correlation_note: 'Late-payment variables can overlap.',
  notice: 'Academic estimate.',
}

beforeEach(() => vi.clearAllMocks())

describe('public website routes', () => {
  it('uses the landing page at / and offers a workspace route', async () => {
    render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: /Understand Credit Risk Through Explainable AI/i })).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Public navigation' })).getByRole('link', { name: /Open Workspace/i })).toHaveAttribute('href', '/workspace')
    expect(document.querySelector('.public-hero-actions a[href="/demo"]')).toHaveTextContent('Explore a Synthetic Example')
  })

  it.each([
    ['/about', 'A research workspace for understanding credit-risk models.'],
    ['/methodology', 'Trace the data, model, threshold, and explanation.'],
  ])('renders the public page at %s', async (path, title) => {
    render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
  })
})

describe('non-persistent interactive demo', () => {
  it('edits a synthetic profile and requests the actual prediction and same-input SHAP with saving disabled', async () => {
    const user = userEvent.setup()
    vi.mocked(api.predict).mockResolvedValue(prediction)
    vi.mocked(api.explain).mockResolvedValue(explanation)
    render(<MemoryRouter><DemoPage /></MemoryRouter>)

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Moderate-risk example/i }))
    const utilization = screen.getByLabelText(/Credit utilization/)
    expect(utilization).toHaveValue(0.68)
    await user.clear(utilization)
    await user.type(utilization, '0.73')
    await user.click(screen.getByRole('button', { name: /Run Analysis/i }))

    const input = {
      credit_usage: 0.73,
      age: 37,
      late_30_59_count: 2,
      debt_burden: 0.48,
      monthly_income: 4200,
      active_credit_accounts: 4,
      late_90_plus_count: 0,
      property_loans: 2,
      late_60_89_count: 1,
      dependents: 2,
    }
    expect(await screen.findByText('Predicted: No Serious Delinquency')).toBeInTheDocument()
    await waitFor(() => expect(api.explain).toHaveBeenCalledWith(input))
    expect(api.predict).toHaveBeenCalledWith(input, {
      persist: false,
      saveInputSnapshot: false,
      saveShapExplanation: false,
    })
    expect(screen.getByText('Why did the model make this prediction?')).toBeInTheDocument()
    expect(screen.getByText('Predicted: No Serious Delinquency')).toBeInTheDocument()
    expect(api.history).not.toHaveBeenCalled()
  })

  it('reports prediction API failures without requesting an explanation', async () => {
    const user = userEvent.setup()
    vi.mocked(api.predict).mockRejectedValue(new Error('API is temporarily unavailable.'))
    render(<MemoryRouter><DemoPage /></MemoryRouter>)
    await user.click(screen.getByRole('button', { name: /Lower-risk example/i }))
    await user.click(screen.getByRole('button', { name: /Run Analysis/i }))
    expect(await screen.findByText('API is temporarily unavailable.')).toBeInTheDocument()
    expect(api.explain).not.toHaveBeenCalled()
    expect(api.history).not.toHaveBeenCalled()
  })
})
