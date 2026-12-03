import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { api } from '../lib/api'
import { PlatformDataProvider } from './PlatformDataProvider'
import { usePlatformData } from './usePlatformData'

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>()
  return { ...actual, api: { ...actual.api, health: vi.fn(), modelInfo: vi.fn() } }
})

function StatusConsumer({ label }: { label: string }) {
  const platform = usePlatformData()
  return <span>{label}: {platform.apiReachable ? 'connected' : 'checking'}</span>
}

describe('shared platform status', () => {
  it('shares a single health and model-info request between the shell and a page', async () => {
    vi.mocked(api.health).mockResolvedValue({
      status: 'healthy', model_loaded: true, shap_loaded: true, artifacts_verified: true,
      mongodb_configured: false, mongodb_connected: false, mongodb_status: 'not_configured', detail: null,
    })
    vi.mocked(api.modelInfo).mockResolvedValue({
      project: 'CrediScope', model: 'XGBoost', model_version: '1.0.0', target: 'default_2_years',
      prediction_period: 'Within 2 Years', threshold: 0.16866935789585114, threshold_selection: {},
      calibration: 'Uncalibrated', calibration_details: {}, input_features: [], model_columns: [], dataset: { test_records: 22499 },
      test_metrics: {}, confusion_matrix: { tn: 19450, fp: 1585, fn: 636, tp: 828 }, notice: 'Research use only.',
    })

    render(<PlatformDataProvider><StatusConsumer label="Shell" /><StatusConsumer label="Page" /></PlatformDataProvider>)
    expect(await screen.findByText('Shell: connected')).toBeInTheDocument()
    expect(screen.getByText('Page: connected')).toBeInTheDocument()
    expect(api.health).toHaveBeenCalledTimes(1)
    expect(api.modelInfo).toHaveBeenCalledTimes(1)
  })
})
