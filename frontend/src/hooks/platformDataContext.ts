import { createContext } from 'react'
import type { HealthResponse, ModelInfoResponse } from '../lib/api'

export type PlatformData = {
  health: HealthResponse | null
  modelInfo: ModelInfoResponse | null
  healthError: string | null
  modelInfoError: string | null
  apiReachable: boolean | null
  loading: boolean
  refresh: () => void
}

export const PlatformDataContext = createContext<PlatformData | null>(null)
