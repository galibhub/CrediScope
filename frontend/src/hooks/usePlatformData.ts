import { useContext } from 'react'
import { PlatformDataContext } from './platformDataContext'

export function usePlatformData() {
  const context = useContext(PlatformDataContext)
  if (!context) throw new Error('usePlatformData must be used inside PlatformDataProvider.')
  return context
}
