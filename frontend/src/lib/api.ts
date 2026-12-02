/** Frontend contracts mirror the current FastAPI OpenAPI schemas. */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')

export type BorrowerInput = {
  credit_usage: number
  age: number | null
  late_30_59_count: number | null
  debt_burden: number
  monthly_income: number | null
  active_credit_accounts: number
  late_90_plus_count: number | null
  property_loans: number
  late_60_89_count: number | null
  dependents: number | null
}

export type PredictionResponse = {
  prediction: 0 | 1
  prediction_label: string
  estimated_probability: number
  decision_threshold: number
  prediction_period: string
  calibration_status: string
  model_version: string
  notice: string
  prediction_id: string | null
  persisted: boolean
  input_snapshot_saved: boolean
  persistence_warning: string | null
}

export type BatchPredictionResponse = {
  total_customers: number
  results: PredictionResponse[]
}

export type ShapFactor = {
  feature: string
  feature_label: string
  shap_value: number
  direction: 'increases_default_score' | 'decreases_default_score' | 'no_material_change'
  preprocessed_value: number
}

export type ExplanationResponse = {
  prediction: 0 | 1
  prediction_label: string
  estimated_probability: number
  decision_threshold: number
  prediction_period: string
  calibration_status: string
  base_value: number
  raw_model_output: number
  shap_sum_plus_base: number
  explanation_scale: string
  top_factors: ShapFactor[]
  all_factors: ShapFactor[]
  correlation_note: string
  notice: string
}

export type HealthResponse = {
  status: 'healthy' | 'degraded'
  model_loaded: boolean
  shap_loaded: boolean
  artifacts_verified: boolean
  mongodb_configured: boolean
  mongodb_connected: boolean
  mongodb_status: 'not_configured' | 'connected' | 'unavailable'
  detail: string | null
}

export type ModelInfoResponse = {
  project: string
  model: string
  model_version: string
  target: string
  prediction_period: string
  threshold: number
  threshold_selection: Record<string, unknown>
  calibration: string
  calibration_details: Record<string, unknown>
  input_features: string[]
  model_columns: string[]
  dataset: {
    name?: string
    original_records?: number
    training_records?: number
    validation_records?: number
    test_records: number
    [key: string]: unknown
  }
  test_metrics: Record<string, number>
  confusion_matrix: { tn: number; fp: number; fn: number; tp: number }
  notice: string
}

export type PredictionHistoryItem = {
  id: string
  created_at: string
  predicted_class: 0 | 1
  prediction_label: string
  estimated_probability: number
  decision_threshold: number
  model_name: string
  model_version: string
  calibration_status: string
  prediction_period: string
  source: 'single' | 'batch'
  save_input_snapshot: boolean
  input_snapshot: BorrowerInput | null
}

export type PaginatedHistoryResponse = {
  items: PredictionHistoryItem[]
  total: number
  page: number
  page_size: number
  total_pages: number
  privacy_notice: string
}

export type HistoryFilters = {
  page?: number
  pageSize?: number
  predictedClass?: 0 | 1
  source?: 'single' | 'batch'
}

export type PredictionStatsRange = '7d' | '30d' | 'all'
export type PredictionStatsResponse = {
  date_range: PredictionStatsRange
  generated_at: string
  total_predictions: number
  serious_delinquency_predicted: number
  not_predicted: number
  positive_prediction_rate: number
  daily_prediction_counts: Array<{
    date: string
    total_predictions: number
    serious_delinquency_predicted: number
    not_predicted: number
  }>
  prediction_source_counts: { single: number; batch: number }
  probability_distribution: Array<{ lower_bound: number; upper_bound: number; count: number }>
}

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
  acceptErrorBody = false,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError('Cannot reach the CrediScope API. Check the API address and that the service is running.')
  }

  const body = await response.json().catch(() => null) as { detail?: string } | T | null
  if (!response.ok && !acceptErrorBody) {
    const detail = body && typeof body === 'object' && 'detail' in body && typeof body.detail === 'string'
      ? body.detail
      : `The API returned HTTP ${response.status}.`
    throw new ApiError(detail, response.status)
  }
  if (body === null) throw new ApiError(`The API returned an unreadable response (HTTP ${response.status}).`, response.status)
  return body as T
}

const jsonPost = (body: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json' },
})

export const api = {
  health: () => request<HealthResponse>('/health', undefined, true),
  modelInfo: () => request<ModelInfoResponse>('/model-info'),
  predict: (input: BorrowerInput, options: { persist?: boolean; saveInputSnapshot?: boolean } = {}) => {
    const query = new URLSearchParams({
      persist: String(options.persist ?? false),
      save_input_snapshot: String(options.saveInputSnapshot ?? false),
    })
    return request<PredictionResponse>(`/predict?${query}`, jsonPost(input))
  },
  predictBatch: (inputs: BorrowerInput[], options: { persist?: boolean; saveInputSnapshot?: boolean } = {}) => {
    const query = new URLSearchParams({
      persist: String(options.persist ?? false),
      save_input_snapshot: String(options.saveInputSnapshot ?? false),
    })
    return request<BatchPredictionResponse>(`/predict/batch?${query}`, jsonPost(inputs))
  },
  explain: (input: BorrowerInput) => request<ExplanationResponse>('/explain', jsonPost(input)),
  history: (filters: HistoryFilters = {}) => {
    const query = new URLSearchParams({
      page: String(filters.page ?? 1),
      page_size: String(filters.pageSize ?? 20),
    })
    if (filters.predictedClass !== undefined) query.set('predicted_class', String(filters.predictedClass))
    if (filters.source) query.set('source', filters.source)
    return request<PaginatedHistoryResponse>(`/predictions?${query}`)
  },
  predictionStats: (range: PredictionStatsRange = '30d') =>
    request<PredictionStatsResponse>(`/predictions/stats?range=${range}`),
  getPrediction: (id: string) => request<PredictionHistoryItem>(`/predictions/${encodeURIComponent(id)}`),
  deletePrediction: (id: string) => request<{ deleted: boolean; id: string }>(`/predictions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}
