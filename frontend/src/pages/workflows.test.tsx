import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { ExplanationResponse, PredictionHistoryItem, PredictionResponse } from '../lib/api'
import { ApiError, api } from '../lib/api'
import { AssessmentPage } from './AssessmentPage'
import { BatchAssessmentPage } from './BatchAssessmentPage'
import { HistoryPage } from './HistoryPage'
import { downloadAssessmentPdf } from '../lib/assessmentReport'
import { MAX_CSV_BYTES } from '../lib/csv'

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>()
  return {
    ...actual,
    api: {
      predict: vi.fn(),
      predictBatch: vi.fn(),
      explain: vi.fn(),
      history: vi.fn(),
      batchHistory: vi.fn(),
      getBatch: vi.fn(),
      deleteBatch: vi.fn(),
      getPrediction: vi.fn(),
      deletePrediction: vi.fn(),
    },
  }
})

vi.mock('../lib/assessmentReport', () => ({ downloadAssessmentPdf: vi.fn().mockResolvedValue(undefined) }))

const prediction: PredictionResponse = {
  prediction: 1,
  prediction_label: 'Serious Delinquency Predicted',
  estimated_probability: 0.231234,
  decision_threshold: 0.16866935789585114,
  prediction_period: 'Within 2 Years',
  calibration_status: 'Uncalibrated',
  model_version: '1.0.0',
  notice: 'Academic research prototype. Uncalibrated estimates within two years.',
  prediction_id: '123e4567-e89b-12d3-a456-426614174000',
  persisted: true,
  input_snapshot_saved: false,
  shap_explanation_saved: false,
  persistence_warning: null,
  batch_id: null,
  original_row_number: null,
}

const historyItem: PredictionHistoryItem = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  created_at: '2026-12-02T10:00:00Z',
  predicted_class: 1,
  prediction_label: 'Serious Delinquency Predicted',
  estimated_probability: 0.231234,
  decision_threshold: 0.16866935789585114,
  model_name: 'XGBoost',
  model_version: '1.0.0',
  calibration_status: 'Uncalibrated',
  prediction_period: 'Within 2 Years',
  source: 'single',
  save_input_snapshot: false,
  save_shap_explanation: false,
  batch_id: null,
  original_row_number: null,
  input_snapshot: null,
  individual_shap: null,
}

const emptyHistory = { items: [], total: 0, page: 1, page_size: 20, total_pages: 0, privacy_notice: 'Metadata only by default.' }

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.restoreAllMocks())

describe('assessment workflow', () => {
  it('validates before submitting, then generates an actual individual SHAP explanation', async () => {
    const user = userEvent.setup()
    const predictMock = vi.mocked(api.predict)
    const explainMock = vi.mocked(api.explain)
    predictMock.mockResolvedValue(prediction)
    const explanation: ExplanationResponse = {
      prediction: 1,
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
      all_factors: [
        { feature: 'other__credit_usage', feature_label: 'Credit utilization', shap_value: 0.8, direction: 'increases_default_score', preprocessed_value: 1.2 },
        { feature: 'payment__late_30_59_count', feature_label: 'Delay count', shap_value: -0.3, direction: 'decreases_default_score', preprocessed_value: 0.8 },
        { feature: 'payment__total_late_count', feature_label: 'Total delay count', shap_value: 0.15, direction: 'increases_default_score', preprocessed_value: 3.8 },
      ],
      correlation_note: 'Late payment variables overlap.',
      notice: 'Academic estimate.',
    }
    explainMock.mockResolvedValue(explanation)
    render(<MemoryRouter><AssessmentPage /></MemoryRouter>)
    expect(screen.getByRole('progressbar', { name: 'Required fields completed' })).toHaveAttribute('aria-valuenow', '0')
    await user.type(screen.getByLabelText(/Credit utilization/), '0.42')
    expect(screen.getByRole('progressbar', { name: 'Required fields completed' })).toHaveAttribute('aria-valuenow', '1')

    await user.click(screen.getByRole('button', { name: /Run assessment/i }))
    expect(await screen.findByText('Review the highlighted fields')).toBeInTheDocument()
    expect(predictMock).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Debt burden/), '0.28')
    await user.type(screen.getByLabelText(/Active credit accounts/), '5')
    await user.type(screen.getByLabelText(/Property loans or lines/), '1')
    await user.type(screen.getByLabelText(/30–59 day delays/), '2')
    const saveHistory = screen.getByRole('checkbox', { name: /Save this prediction to history/ })
    await user.click(saveHistory)
    expect(screen.getByRole('checkbox', { name: /Also save the ten input values/ })).not.toBeChecked()
    const saveShap = screen.getByRole('checkbox', { name: /Save this assessment’s individual SHAP explanation/ })
    await user.click(saveShap)

    await user.click(screen.getByRole('button', { name: /Run assessment/i }))
    await screen.findByText('Predicted: Serious Delinquency')
    expect(predictMock).toHaveBeenCalledWith({
      credit_usage: 0.42, age: null, late_30_59_count: 2, debt_burden: 0.28,
      monthly_income: null, active_credit_accounts: 5, late_90_plus_count: null,
      property_loans: 1, late_60_89_count: null, dependents: null,
    }, { persist: true, saveInputSnapshot: false, saveShapExplanation: true })
    expect(screen.getAllByText('23.12%').length).toBeGreaterThan(0)
    expect(screen.getAllByText('16.87%').length).toBeGreaterThan(0)
    expect(screen.getByText(/No borrower input snapshot was saved/)).toBeInTheDocument()
    expect(screen.getByText(/above the decision threshold/i)).toBeInTheDocument()
    expect(screen.getByText(/0.800000/)).toBeInTheDocument()
    expect((await screen.findAllByText('Credit Utilization', { selector: 'strong' })).length).toBeGreaterThan(0)
    expect(explainMock).toHaveBeenCalledWith(expect.objectContaining({ credit_usage: 0.42 }))
    expect(screen.getByText(/not probability changes or causes/i)).toBeInTheDocument()
    expect(screen.getByText('Factors increasing the score')).toBeInTheDocument()
    expect(screen.getByText('Factors decreasing the score')).toBeInTheDocument()
    expect(screen.getByText('Late payment variables overlap.')).toBeInTheDocument()
    expect(screen.getByText('Individual vs global explanation')).toBeInTheDocument()
    expect(screen.getAllByText(/Not derived · one or more delay inputs were not provided/).length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Download PDF' }))
    await waitFor(() => expect(downloadAssessmentPdf).toHaveBeenCalledWith(expect.objectContaining({
      input: expect.objectContaining({ credit_usage: 0.42 }),
      prediction,
      explanation,
    })))
  })
})

describe('batch workflow', () => {
  it('rejects empty and over-limit uploads before parsing or submitting', async () => {
    const user = userEvent.setup()
    render(<BatchAssessmentPage />)
    expect(screen.getByText('Batch service')).toBeInTheDocument()
    const filePicker = screen.getByLabelText('Choose CSV file')
    await user.upload(filePicker, new File([], 'empty.csv', { type: 'text/csv' }))
    expect(await screen.findByText('The selected CSV file is empty.')).toBeInTheDocument()
    await user.upload(filePicker, new File([new Uint8Array(MAX_CSV_BYTES + 1)], 'too-large.csv', { type: 'text/csv' }))
    expect(await screen.findByText('CSV files must be 2 MB or smaller.')).toBeInTheDocument()
    expect(api.predictBatch).not.toHaveBeenCalled()
  })

  it('validates CSV rows and submits only valid rows to the batch endpoint', async () => {
    const user = userEvent.setup()
    vi.mocked(api.predictBatch).mockResolvedValue({ total_customers: 1, results: [{ ...prediction, persisted: false, prediction_id: null }], batch_id: null })
    render(<BatchAssessmentPage />)
    expect(screen.getByText('Select file').closest('li')).toHaveAttribute('aria-current', 'step')
    const file = new File([
      'credit_usage,debt_burden,active_credit_accounts,property_loans\n0.4,0.2,5,1\n-1,0.3,4,0',
    ], 'assessment.csv', { type: 'text/csv' })
    await user.upload(screen.getByLabelText('Choose CSV file'), file)

    expect(await screen.findByText('assessment.csv')).toBeInTheDocument()
    expect(screen.getByText('Validate rows').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('1 invalid')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Run 1 valid assessment/i }))
    expect(await screen.findByText(/1 prediction completed/)).toBeInTheDocument()
    expect(api.predictBatch).toHaveBeenCalledWith([{
      credit_usage: 0.4, age: null, late_30_59_count: null, debt_burden: 0.2,
      monthly_income: null, active_credit_accounts: 5, late_90_plus_count: null,
      property_loans: 1, late_60_89_count: null, dependents: null,
    }], { persist: false, saveInputSnapshot: false, saveShapExplanation: false, originalRowNumbers: [2], submittedRows: 2, invalidRows: 1 })
    expect(screen.getByText('Predicted: Serious Delinquency')).toBeInTheDocument()
    expect(screen.getByText(/Rejected · credit_usage/)).toBeInTheDocument()
  })

  it('rejects CSV headers outside the backend input contract', async () => {
    const user = userEvent.setup()
    render(<BatchAssessmentPage />)
    await user.upload(screen.getByLabelText('Choose CSV file'), new File([
      'credit_usage,debt_burden,active_credit_accounts,property_loans,email\n0.4,0.2,5,1,x@example.test',
    ], 'unknown-column.csv', { type: 'text/csv' }))
    expect((await screen.findAllByText(/Unknown column: email/)).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Run 1 valid assessment/i })).toBeDisabled()
    expect(api.predictBatch).not.toHaveBeenCalled()
  })

  it('lets batch history, input snapshot, and SHAP consent remain separate choices', async () => {
    const user = userEvent.setup()
    const savedPrediction = {
      ...prediction,
      prediction_id: '423e4567-e89b-12d3-a456-426614174000',
      persisted: true,
      shap_explanation_saved: true,
    }
    vi.mocked(api.predictBatch).mockResolvedValue({
      total_customers: 1,
      results: [savedPrediction],
      batch_id: '523e4567-e89b-12d3-a456-426614174000',
    })
    render(<BatchAssessmentPage />)
    await user.upload(screen.getByLabelText('Choose CSV file'), new File([
      'credit_usage,debt_burden,active_credit_accounts,property_loans\n0.4,0.2,5,1',
    ], 'batch.csv', { type: 'text/csv' }))
    await screen.findByText('batch.csv')
    const historyConsent = screen.getByRole('checkbox', { name: /Save these predictions to history/ })
    const snapshotConsent = screen.getByRole('checkbox', { name: /Also save borrower input snapshots/ })
    const shapConsent = screen.getByRole('checkbox', { name: /Save individual SHAP explanations/ })
    expect(historyConsent).not.toBeChecked()
    expect(snapshotConsent).not.toBeChecked()
    expect(shapConsent).not.toBeChecked()
    await user.click(historyConsent)
    await user.click(shapConsent)
    expect(snapshotConsent).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: /Run 1 valid assessment/i }))
    await screen.findByText(/All results were saved to history/)
    expect(api.predictBatch).toHaveBeenCalledWith(expect.any(Array), expect.objectContaining({
      persist: true,
      saveInputSnapshot: false,
      saveShapExplanation: true,
      originalRowNumbers: [2],
      submittedRows: 1,
      invalidRows: 0,
    }))
  })
})

describe('prediction history states', () => {
  it('shows empty state, retrieves a record, and confirms deletion', async () => {
    const user = userEvent.setup()
    vi.mocked(api.history).mockResolvedValueOnce({ ...emptyHistory, items: [historyItem], total: 1, total_pages: 1 })
      .mockResolvedValue({ ...emptyHistory })
    vi.mocked(api.getPrediction).mockResolvedValue(historyItem)
    vi.mocked(api.deletePrediction).mockResolvedValue({ deleted: true, id: historyItem.id })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<MemoryRouter><HistoryPage /></MemoryRouter>)

    await screen.findByText('23.12%', { selector: 'td' })
    await user.click(screen.getByRole('button', { name: `View record ${historyItem.id}` }))
    expect(await screen.findByText('Prediction record details')).toBeInTheDocument()
    expect(screen.getByText('Individual explanation unavailable')).toBeInTheDocument()
    expect(screen.getByText(/neither an input snapshot nor an individual SHAP explanation was saved/i)).toBeInTheDocument()
    expect(api.getPrediction).toHaveBeenCalledWith(historyItem.id)
    await user.click(screen.getByRole('button', { name: 'Download PDF' }))
    await waitFor(() => expect(downloadAssessmentPdf).toHaveBeenCalledWith(expect.objectContaining({
      input: null,
      reference: historyItem.id,
      explanation: null,
    })))
    await user.click(screen.getByRole('button', { name: `Delete record ${historyItem.id}` }))
    await waitFor(() => expect(api.deletePrediction).toHaveBeenCalledWith(historyItem.id))
    expect(await screen.findByText('Prediction record deleted.')).toBeInTheDocument()
    expect(window.confirm).toHaveBeenCalled()
    expect(screen.queryByText(historyItem.prediction_label)).not.toBeInTheDocument()
  })

  it('distinguishes an empty history from a database unavailable response', async () => {
    vi.mocked(api.history).mockResolvedValueOnce(emptyHistory)
    const { unmount } = render(<MemoryRouter><HistoryPage /></MemoryRouter>)
    expect(await screen.findByText('No saved predictions yet')).toBeInTheDocument()
    unmount()

    vi.mocked(api.history).mockRejectedValueOnce(new ApiError('Prediction history database is not configured.', 503))
    render(<MemoryRouter><HistoryPage /></MemoryRouter>)
    expect(await screen.findByText('MongoDB history unavailable')).toBeInTheDocument()
    expect(screen.getByText(/not configured or cannot be reached/i)).toBeInTheDocument()
  })

  it('searches and filters actual individual history records', async () => {
    const user = userEvent.setup()
    vi.mocked(api.history).mockResolvedValue(emptyHistory)
    render(<MemoryRouter><HistoryPage /></MemoryRouter>)
    await screen.findByText('No saved predictions yet')
    await user.type(screen.getByLabelText('Search record or batch ID'), '123e4567')
    await user.click(screen.getByRole('button', { name: /Apply filters/i }))
    await waitFor(() => expect(api.history).toHaveBeenLastCalledWith(expect.objectContaining({
      search: '123e4567',
      page: 1,
      pageSize: 20,
    })))
    await user.click(screen.getByRole('button', { name: 'Individual assessments' }))
    await waitFor(() => expect(api.history).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'single' })))
  })

  it('shows opted-in inputs without rebuilding a missing historical explanation', async () => {
    const user = userEvent.setup()
    const snapshotRecord = {
      ...historyItem,
      save_input_snapshot: true,
      input_snapshot: {
        credit_usage: 0.3, age: 48, late_30_59_count: 0, debt_burden: 0.2,
        monthly_income: 4000, active_credit_accounts: 4, late_90_plus_count: 0,
        property_loans: 1, late_60_89_count: 0, dependents: 0,
      },
    }
    vi.mocked(api.history).mockResolvedValue({
      ...emptyHistory, items: [snapshotRecord], total: 1, total_pages: 1,
    })
    vi.mocked(api.getPrediction).mockResolvedValue({ ...snapshotRecord, individual_shap: null })
    render(<MemoryRouter><HistoryPage /></MemoryRouter>)
    await screen.findByText('23.12%', { selector: 'td' })
    await user.click(screen.getByRole('button', { name: `View record ${historyItem.id}` }))
    expect(await screen.findByText('Individual explanation unavailable')).toBeInTheDocument()
    expect(screen.getByText('0.3')).toBeInTheDocument()
    expect(screen.getByText(/original individual SHAP response was not/i)).toBeInTheDocument()
    expect(api.explain).not.toHaveBeenCalled()
  })

  it('expands a batch summary and opens the same saved individual detail with SHAP', async () => {
    const user = userEvent.setup()
    const batchId = '223e4567-e89b-12d3-a456-426614174000'
    const batchRecord = {
      ...historyItem,
      id: '323e4567-e89b-12d3-a456-426614174000',
      source: 'batch' as const,
      batch_id: batchId,
      original_row_number: 4,
      save_shap_explanation: true,
    }
    const savedExplanation: ExplanationResponse = {
      prediction: 1,
      prediction_label: historyItem.prediction_label,
      estimated_probability: historyItem.estimated_probability,
      decision_threshold: historyItem.decision_threshold,
      prediction_period: historyItem.prediction_period,
      calibration_status: historyItem.calibration_status,
      base_value: -2,
      raw_model_output: -1,
      shap_sum_plus_base: -1,
      explanation_scale: 'Raw model output (log-odds)',
      top_factors: [],
      all_factors: [
        { feature: 'credit_usage', feature_label: 'Credit utilization', shap_value: 0.8, direction: 'increases_default_score', preprocessed_value: 1 },
        { feature: 'age', feature_label: 'Borrower age', shap_value: -0.4, direction: 'decreases_default_score', preprocessed_value: 48 },
      ],
      correlation_note: 'Payment delay variables can overlap.',
      notice: 'Academic estimate.',
    }
    const detail = { ...batchRecord, input_snapshot: null, individual_shap: savedExplanation }
    vi.mocked(api.history).mockResolvedValue(emptyHistory)
    vi.mocked(api.batchHistory).mockResolvedValue({
      items: [{
        batch_id: batchId, created_at: historyItem.created_at, total_rows_submitted: 5,
        valid_predictions: 1, invalid_rows: 4, class_0_count: 0, class_1_count: 1,
        positive_prediction_rate: 1, model_name: 'XGBoost', model_version: '1.0.0',
      }],
      total: 1, page: 1, page_size: 20, total_pages: 1,
    })
    vi.mocked(api.getBatch).mockResolvedValue({
      batch_id: batchId, created_at: historyItem.created_at, total_rows_submitted: 5,
      valid_predictions: 1, invalid_rows: 4, class_0_count: 0, class_1_count: 1,
      positive_prediction_rate: 1, model_name: 'XGBoost', model_version: '1.0.0',
      predictions: [batchRecord],
    })
    vi.mocked(api.getPrediction).mockResolvedValue(detail)
    render(<MemoryRouter><HistoryPage /></MemoryRouter>)
    await screen.findByText('No saved predictions yet')
    await user.click(screen.getByRole('button', { name: 'Batch assessments' }))
    await screen.findByText(batchId)
    await user.click(screen.getByRole('button', { name: `View batch ${batchId}` }))
    await screen.findByRole('button', { name: `View assessment ${batchRecord.id} from CSV row 4` })
    await user.click(screen.getByRole('button', { name: `View assessment ${batchRecord.id} from CSV row 4` }))
    expect(await screen.findByText('Why did the model make this prediction?')).toBeInTheDocument()
    expect(screen.getByText('Factors increasing the score')).toBeInTheDocument()
    expect(screen.getByText('Factors decreasing the score')).toBeInTheDocument()
    expect(screen.getByText('Top five contributing features')).toBeInTheDocument()
    expect(screen.getByText(/CSV row 4/)).toBeInTheDocument()
    expect(api.getPrediction).toHaveBeenCalledWith(batchRecord.id)
  })
})
