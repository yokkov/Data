import type { AppData, Entry, Metric } from './types'

export type Action =
  | { readonly type: 'addMetric'; readonly metric: Metric }
  | { readonly type: 'logEntry'; readonly entry: Entry }
  | { readonly type: 'deleteEntry'; readonly entryId: string }
  | { readonly type: 'clearDemoData' }

/**
 * Pure, immutable reducer for app data.
 * Logging a value for a metric on a date that already has one replaces it (one value per metric per day).
 */
export function dataReducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'addMetric':
      return { ...state, metrics: [...state.metrics, action.metric] }
    case 'logEntry': {
      const { metricId, date } = action.entry
      const others = state.entries.filter((e) => !(e.metricId === metricId && e.date === date))
      return { ...state, entries: [...others, action.entry] }
    }
    case 'deleteEntry':
      return { ...state, entries: state.entries.filter((e) => e.id !== action.entryId) }
    case 'clearDemoData':
      return { ...state, entries: state.entries.filter((e) => !e.demo) }
  }
}

export function hasDemoData(state: AppData): boolean {
  return state.entries.some((e) => e.demo === true)
}
