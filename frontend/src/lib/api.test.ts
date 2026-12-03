import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')

const prediction = {
  prediction: 0 as const,
  prediction_label: 'Serious Delinquency Not Predicted',
  estimated_probability: 0.041,
  decision_threshold: 0.16866935789585114,
  prediction_period: 'Within 2 Years',
  calibration_status: 'Uncalibrated',
  model_version: '1.0.0',
  notice: 'Academic research prototype.',
  prediction_id: null,
  persisted: false,
  input_snapshot_saved: false,
  shap_explanation_saved: false,
  persistence_warning: null,
  batch_id: null,
  original_row_number: null,
}

afterEach(() => vi.unstubAllGlobals())

describe('typed API client', () => {
  it('posts exact borrower input and persistence consent separately', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(prediction))
    vi.stubGlobal('fetch', fetchMock)
    const input = {
      credit_usage: 0.4, age: null, late_30_59_count: null, debt_burden: 0.2,
      monthly_income: null, active_credit_accounts: 3, late_90_plus_count: null,
      property_loans: 0, late_60_89_count: null, dependents: null,
    }

    await expect(api.predict(input, { persist: true, saveInputSnapshot: false })).resolves.toEqual(prediction)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`${API_BASE_URL}/predict?persist=true&save_input_snapshot=false&save_shap_explanation=false`)
    expect(JSON.parse(String(init.body))).toEqual(input)
    expect(init.method).toBe('POST')
  })

  it('preserves a structured health response returned with HTTP 503', async () => {
    const health = {
      status: 'degraded', model_loaded: true, shap_loaded: true, artifacts_verified: true,
      mongodb_configured: false, mongodb_connected: false, mongodb_status: 'not_configured',
      detail: 'MongoDB is not configured.',
    }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(health, { status: 503 })))
    await expect(api.health()).resolves.toEqual(health)
  })

  it('requests actual history filters and reports API status errors', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ items: [], total: 0, page: 2, page_size: 20, total_pages: 0, privacy_notice: 'Metadata only.' }))
      .mockResolvedValueOnce(Response.json({ detail: 'Prediction history database is not configured.' }, { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)

    await api.history({
      page: 2, pageSize: 20, predictedClass: 1, source: 'batch', search: 'abc123',
      createdFrom: '2026-12-01T00:00:00.000Z',
    })
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/predictions?page=2&page_size=20&predicted_class=1&source=batch&search=abc123&created_from=2026-12-01T00%3A00%3A00.000Z`)
    await expect(api.history()).rejects.toMatchObject({ status: 503 })
  })

  it('passes independent consent and original CSV row metadata for persisted batch predictions', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ total_customers: 2, results: [], batch_id: 'batch-id' }))
    vi.stubGlobal('fetch', fetchMock)
    const input = {
      credit_usage: 0.4, age: null, late_30_59_count: null, debt_burden: 0.2,
      monthly_income: null, active_credit_accounts: 3, late_90_plus_count: null,
      property_loans: 0, late_60_89_count: null, dependents: null,
    }

    await api.predictBatch([input, input], {
      persist: true,
      saveInputSnapshot: false,
      saveShapExplanation: true,
      originalRowNumbers: [2, 5],
      submittedRows: 5,
      invalidRows: 3,
    })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`${API_BASE_URL}/predict/batch?persist=true&save_input_snapshot=false&save_shap_explanation=true&original_row_numbers=2&original_row_numbers=5&submitted_rows=5&invalid_rows=3`)
    expect(JSON.parse(String(init.body))).toEqual([input, input])
  })

  it('retrieves and deletes batch summaries without loading detail with the list', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ items: [], total: 0, page: 1, page_size: 20, total_pages: 0 }))
      .mockResolvedValueOnce(Response.json({ deleted: true, batch_id: 'batch-id', deleted_predictions: 2 }))
    vi.stubGlobal('fetch', fetchMock)
    await api.batchHistory({ page: 1, search: 'batch-id' })
    await api.deleteBatch('batch-id')
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/predictions/batches?page=1&page_size=20&search=batch-id`)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API_BASE_URL}/predictions/batches/batch-id`)
    expect((fetchMock.mock.calls[1][1] as RequestInit).method).toBe('DELETE')
  })

  it('requests aggregate prediction statistics using the selected date range', async () => {
    const stats = {
      date_range: '7d', generated_at: '2026-12-02T12:00:00Z', total_predictions: 2,
      serious_delinquency_predicted: 1, not_predicted: 1, positive_prediction_rate: 0.5,
      daily_prediction_counts: [], prediction_source_counts: { single: 1, batch: 1 },
      probability_distribution: [],
    }
    const fetchMock = vi.fn().mockResolvedValue(Response.json(stats))
    vi.stubGlobal('fetch', fetchMock)
    await expect(api.predictionStats('7d')).resolves.toEqual(stats)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/predictions/stats?range=7d`)
  })
})
