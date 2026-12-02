export const PREDICTION_HISTORY_CHANGED = 'crediscope:prediction-history-changed'

export function notifyPredictionHistoryChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PREDICTION_HISTORY_CHANGED))
  }
}
