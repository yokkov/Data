import { addDays } from '../../lib/dates'
import type { Entry } from './types'

export const WINDOW_DAYS = 7
export const CHART_DAYS = 30

export interface MetricSummary {
  readonly latest: Entry | null
  readonly average: number | null
  readonly previousAverage: number | null
  readonly delta: number | null
  /** Percentage change vs the previous window; null when not computable. */
  readonly deltaPercent: number | null
}

export interface ChartPoint {
  readonly date: string
  readonly value: number | null
}

/** Entries sorted newest first, without mutating the input. */
export function sortByDateDesc(entries: readonly Entry[]): Entry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date))
}

export function latestEntry(entries: readonly Entry[]): Entry | null {
  return sortByDateDesc(entries)[0] ?? null
}

export function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

/** Average of entries whose date is within the `days` days ending on `endDate` (inclusive). */
export function windowAverage(entries: readonly Entry[], endDate: string, days: number): number | null {
  const startDate = addDays(endDate, -(days - 1))
  const inWindow = entries.filter((e) => e.date >= startDate && e.date <= endDate)
  return mean(inWindow.map((e) => e.value))
}

export function summarize(entries: readonly Entry[], today: string): MetricSummary {
  const average = windowAverage(entries, today, WINDOW_DAYS)
  const previousAverage = windowAverage(entries, addDays(today, -WINDOW_DAYS), WINDOW_DAYS)
  const delta = average !== null && previousAverage !== null ? average - previousAverage : null
  const deltaPercent =
    delta !== null && previousAverage !== null && previousAverage !== 0 ? (delta / previousAverage) * 100 : null
  return { latest: latestEntry(entries), average, previousAverage, delta, deltaPercent }
}

/** One point per day for the last `days` days ending today; missing days are null (chart gaps). */
export function chartSeries(entries: readonly Entry[], today: string, days: number = CHART_DAYS): ChartPoint[] {
  const valueByDate = new Map(entries.map((e) => [e.date, e.value] as const))
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1))
    return { date, value: valueByDate.get(date) ?? null }
  })
}

export function entriesForMetric(entries: readonly Entry[], metricId: string): Entry[] {
  return entries.filter((e) => e.metricId === metricId)
}
