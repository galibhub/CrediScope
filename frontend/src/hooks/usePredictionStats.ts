import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, type PredictionStatsRange, type PredictionStatsResponse } from '../lib/api'
import { PREDICTION_HISTORY_CHANGED } from '../lib/historyEvents'

export function usePredictionStats(range: PredictionStatsRange) {
  const [stats, setStats] = useState<PredictionStatsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const inFlight = useRef(false)
  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    setLoading(true)
    try {
      const response = await api.predictionStats(range)
      setStats(response)
      setError(null)
      setUpdatedAt(response.generated_at)
    } catch (caught) {
      setStats(null)
      setError(caught instanceof ApiError && caught.status === 503
        ? 'Saved prediction statistics are unavailable because MongoDB cannot be reached.'
        : caught instanceof Error ? caught.message : 'Prediction statistics could not be loaded.')
    } finally {
      setLoading(false)
      inFlight.current = false
    }
  }, [range])

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0)
    const interval = window.setInterval(() => void refresh(), 30_000)
    const onHistoryChange = () => void refresh()
    window.addEventListener(PREDICTION_HISTORY_CHANGED, onHistoryChange)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(initial)
      window.removeEventListener(PREDICTION_HISTORY_CHANGED, onHistoryChange)
    }
  }, [refresh])

  return { stats, loading, error, updatedAt, refresh }
}
