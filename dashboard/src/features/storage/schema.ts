import type { AppData, Entry, Metric } from '../metrics/types'
import { parseISODate } from '../../lib/dates'

type UnknownRecord = Record<string, unknown>

const isRecord = (v: unknown): v is UnknownRecord => typeof v === 'object' && v !== null && !Array.isArray(v)
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0

export function isMetric(v: unknown): v is Metric {
  if (!isRecord(v)) return false
  const hasValidTarget = v.target === undefined || isFiniteNumber(v.target)
  return (
    isNonEmptyString(v.id) &&
    isNonEmptyString(v.name) &&
    typeof v.unit === 'string' &&
    isFiniteNumber(v.min) &&
    isFiniteNumber(v.max) &&
    v.min < v.max &&
    hasValidTarget
  )
}

export function isEntry(v: unknown): v is Entry {
  if (!isRecord(v)) return false
  return (
    isNonEmptyString(v.id) &&
    isNonEmptyString(v.metricId) &&
    typeof v.date === 'string' &&
    parseISODate(v.date) !== null &&
    isFiniteNumber(v.value) &&
    (v.demo === undefined || typeof v.demo === 'boolean')
  )
}

/** Strict shape check for persisted data: any invalid record makes the whole payload corrupt. */
export function isAppData(v: unknown): v is AppData {
  if (!isRecord(v)) return false
  return (
    Array.isArray(v.metrics) && v.metrics.every(isMetric) && Array.isArray(v.entries) && v.entries.every(isEntry)
  )
}
