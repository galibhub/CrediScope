import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { api, type PredictionStatsRange, type PredictionStatsResponse } from '../lib/api'
import { usePredictionStats } from '../hooks/usePredictionStats'
import { OverviewPage } from './OverviewPage'

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>()
  return { ...actual, api: { ...actual.api, history: vi.fn() } }
})

vi.mock('../hooks/usePlatformData', () => ({
  usePlatformData: () => ({ loading: false, health: null, healthError: null, modelInfo: null, modelInfoError: null, apiReachable: true, refresh: vi.fn() }),
}))

vi.mock('../hooks/usePredictionStats', () => ({ usePredictionStats: vi.fn() }))

const statsFor = (date_range: PredictionStatsRange): PredictionStatsResponse => ({
  date_range,
  generated_at: '2026-12-04T00:00:00Z',
  total_predictions: 0,
  serious_delinquency_predicted: 0,
  not_predicted: 0,
  positive_prediction_rate: 0,
  daily_prediction_counts: [],
  prediction_source_counts: { single: 0, batch: 0 },
  probability_distribution: Array.from({ length: 10 }, (_, index) => ({ lower_bound: index / 10, upper_bound: (index + 1) / 10, count: 0 })),
})

describe('overview first-use message', () => {
  beforeEach(() => {
    vi.mocked(api.history).mockResolvedValue({ items: [], total: 0, page: 1, page_size: 5, total_pages: 0, privacy_notice: 'Metadata only by default.' })
    vi.mocked(usePredictionStats).mockImplementation((range) => ({
      stats: statsFor(range), loading: false, error: null, updatedAt: null, refresh: vi.fn(),
    }))
  })

  it.each([
    ['7d', 'Last 7 days'],
    ['30d', 'Last 30 days'],
    ['all', 'All time'],
  ] as const)('uses selected-range wording for %s (%s)', async (range, label) => {
    const user = userEvent.setup()
    render(<MemoryRouter><OverviewPage /></MemoryRouter>)

    const rangeSelect = screen.getByRole('combobox', { name: 'Statistics date range' })
    if (range !== '30d') await user.selectOptions(rangeSelect, range)

    expect(await screen.findByText('No saved assessments in the selected range')).toBeInTheDocument()
    expect(rangeSelect).toHaveValue(range)
    expect((rangeSelect as HTMLSelectElement).selectedOptions[0].textContent).toBe(label)
    expect(screen.getByRole('link', { name: /New Assessment/ })).toHaveAttribute('href', '/workspace/assessments/new')
    expect(screen.getByRole('link', { name: 'Batch Assessment' })).toHaveAttribute('href', '/workspace/assessments/batch')
  })
})
