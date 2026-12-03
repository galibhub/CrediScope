import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, type PredictionStatsResponse } from '../lib/api'
import { PREDICTION_HISTORY_CHANGED } from '../lib/historyEvents'
import { usePredictionStats } from './usePredictionStats'

const emptyStats: PredictionStatsResponse = {
  date_range: '30d', generated_at: '2026-12-02T12:00:00Z', total_predictions: 0,
  serious_delinquency_predicted: 0, not_predicted: 0, positive_prediction_rate: 0,
  daily_prediction_counts: [], prediction_source_counts: { single: 0, batch: 0 },
  probability_distribution: Array.from({ length: 10 }, (_, index) => ({ lower_bound: index / 10, upper_bound: (index + 1) / 10, count: 0 })),
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('usePredictionStats', () => {
  it('loads empty saved-history values and refreshes on history events and every 30 seconds', async () => {
    vi.useFakeTimers()
    const request = vi.spyOn(api, 'predictionStats').mockResolvedValue(emptyStats)
    const { result } = renderHook(() => usePredictionStats('30d'))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(result.current.stats?.total_predictions).toBe(0)
    expect(result.current.error).toBeNull()
    expect(request).toHaveBeenCalledTimes(1)

    act(() => window.dispatchEvent(new Event(PREDICTION_HISTORY_CHANGED)))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(request).toHaveBeenCalledTimes(2)
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('exposes unavailable state without converting it to zero-valued statistics', async () => {
    const request = vi.spyOn(api, 'predictionStats').mockRejectedValue(new ApiError('MongoDB cannot be reached.', 503))
    const { result } = renderHook(() => usePredictionStats('7d'))
    await waitFor(() => expect(request).toHaveBeenCalled())
    await waitFor(() => expect(result.current.error).toContain('unavailable'))
    expect(result.current.stats).toBeNull()
  })

  it('loads the newly selected range while an older range request is still pending', async () => {
    let resolveThirtyDay!: (value: PredictionStatsResponse) => void
    let resolveSevenDay!: (value: PredictionStatsResponse) => void
    const thirtyDay = new Promise<PredictionStatsResponse>((resolve) => { resolveThirtyDay = resolve })
    const sevenDay = new Promise<PredictionStatsResponse>((resolve) => { resolveSevenDay = resolve })
    const sevenDayStats = { ...emptyStats, date_range: '7d' as const, total_predictions: 1 }
    const request = vi.spyOn(api, 'predictionStats')
      .mockReturnValueOnce(thirtyDay)
      .mockReturnValueOnce(sevenDay)
    const { result, rerender } = renderHook(({ range }: { range: '30d' | '7d' }) => usePredictionStats(range), {
      initialProps: { range: '30d' as '30d' | '7d' },
    })

    await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    rerender({ range: '7d' })
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2))

    await act(async () => { resolveSevenDay(sevenDayStats) })
    await waitFor(() => expect(result.current.stats?.date_range).toBe('7d'))
    await act(async () => { resolveThirtyDay(emptyStats) })

    expect(result.current.stats?.date_range).toBe('7d')
    expect(result.current.stats?.total_predictions).toBe(1)
  })
})
