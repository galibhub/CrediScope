import { useCallback, useEffect, useState } from 'react'
import { api, type HealthResponse, type ModelInfoResponse } from '../lib/api'

export function usePlatformData() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [modelInfoError, setModelInfoError] = useState<string | null>(null)
  const [apiReachable, setApiReachable] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)

  const refresh = useCallback(() => {
    setLoading(true)
    setRevision((value) => value + 1)
  }, [])

  useEffect(() => {
    let active = true
    Promise.allSettled([api.health(), api.modelInfo()]).then(([healthResult, modelResult]) => {
      if (!active) return
      if (healthResult.status === 'fulfilled') {
        setHealth(healthResult.value)
        setHealthError(null)
      } else {
        setHealth(null)
        setHealthError(healthResult.reason instanceof Error ? healthResult.reason.message : 'Health status is unavailable.')
      }
      if (modelResult.status === 'fulfilled') {
        setModelInfo(modelResult.value)
        setModelInfoError(null)
      } else {
        setModelInfo(null)
        setModelInfoError(modelResult.reason instanceof Error ? modelResult.reason.message : 'Model information is unavailable.')
      }
      setApiReachable(healthResult.status === 'fulfilled' || modelResult.status === 'fulfilled')
      setLoading(false)
    })
    return () => { active = false }
  }, [revision])

  return { health, modelInfo, healthError, modelInfoError, apiReachable, loading, refresh }
}
