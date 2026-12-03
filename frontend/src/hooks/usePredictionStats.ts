import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, type PredictionStatsRange, type PredictionStatsResponse } from '../lib/api'
import { PREDICTION_HISTORY_CHANGED } from '../lib/historyEvents'

export function usePredictionStats(range: PredictionStatsRange) {
  const [stats, setStats] = useState<PredictionStatsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const requestId = useRef(0)
  const inFlight = useRef<{ id: number; range: PredictionStatsRange } | null>(null)
  const refresh = useCallback(async () => {
    if (inFlight.current?.range === range && inFlight.current.id === requestId.current) return
    const currentRequestId = ++requestId.current
    inFlight.current = { id: currentRequestId, range }
    setLoading(true)
    try {
      const response = await api.predictionStats(range)
      if (currentRequestId !== requestId.current) return
      setStats(response)
      setError(null)
      setUpdatedAt(response.generated_at)
    } catch (caught) {
      if (currentRequestId !== requestId.current) return
      setStats(null)
      setError(caught instanceof ApiError && caught.status === 503
        ? 'Saved prediction statistics are unavailable because MongoDB cannot be reached.'
        : caught instanceof Error ? caught.message : 'Prediction statistics could not be loaded.')
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false)
        inFlight.current = null
      }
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
