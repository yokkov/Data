import { parseISODate } from '../../lib/dates'
import type { Metric } from './types'

export const NAME_MAX_LENGTH = 40
export const UNIT_MAX_LENGTH = 15
export const DEFAULT_MIN = 0
export const DEFAULT_MAX = 100_000
/** Absolute guard rail for any configured bound. */
export const ABSOLUTE_LIMIT = 1_000_000_000

export type FieldErrors<K extends string> = Partial<Record<K, string>>

export type ValidationResult<T, K extends string> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: FieldErrors<K> }

export interface EntryInput {
  readonly metric: Metric | undefined
  readonly date: string
  readonly valueText: string
}

export type EntryField = 'metric' | 'date' | 'value'

export interface MetricInput {
  readonly name: string
  readonly unit: string
  readonly targetText: string
  readonly minText: string
  readonly maxText: string
}

export type MetricField = 'name' | 'unit' | 'target' | 'min' | 'max'

export type NewMetric = Omit<Metric, 'id'>

/** Parses a user-typed number. Empty or non-finite input yields null. */
export function parseNumber(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

function validateDate(date: string, today: string): string | undefined {
  if (date.trim() === '') return 'Date is required.'
  if (!parseISODate(date)) return 'Enter a valid date (YYYY-MM-DD).'
  if (date > today) return 'Date cannot be in the future.'
  return undefined
}

function validateEntryValue(valueText: string, metric: Metric | undefined): string | undefined {
  if (valueText.trim() === '') return 'Value is required.'
  const value = parseNumber(valueText)
  if (value === null) return 'Value must be a number.'
  if (metric && (value < metric.min || value > metric.max)) {
    return `Value must be between ${metric.min} and ${metric.max}.`
  }
  return undefined
}

function result<T, K extends string>(errors: FieldErrors<K>, build: () => T): ValidationResult<T, K> {
  const hasErrors = Object.values(errors).some((e) => e !== undefined)
  return hasErrors ? { ok: false, errors } : { ok: true, value: build() }
}

export function validateEntry(
  input: EntryInput,
  today: string,
): ValidationResult<{ metricId: string; date: string; value: number }, EntryField> {
  const errors: FieldErrors<EntryField> = {
    metric: input.metric ? undefined : 'Choose a metric.',
    date: validateDate(input.date, today),
    value: validateEntryValue(input.valueText, input.metric),
  }
  return result(errors, () => ({
    metricId: (input.metric as Metric).id,
    date: input.date,
    value: parseNumber(input.valueText) as number,
  }))
}

function validateText(text: string, label: string, maxLength: number, required: boolean): string | undefined {
  const trimmed = text.trim()
  if (required && trimmed === '') return `${label} is required.`
  if (trimmed.length > maxLength) return `${label} must be at most ${maxLength} characters.`
  return undefined
}

function validateOptionalNumber(text: string, label: string): string | undefined {
  if (text.trim() === '') return undefined
  const value = parseNumber(text)
  if (value === null) return `${label} must be a number.`
  if (Math.abs(value) > ABSOLUTE_LIMIT) return `${label} is too large.`
  return undefined
}

function validateBounds(input: MetricInput): FieldErrors<MetricField> {
  const minError = validateOptionalNumber(input.minText, 'Minimum')
  const maxError = validateOptionalNumber(input.maxText, 'Maximum')
  const targetError = validateOptionalNumber(input.targetText, 'Target')
  if (minError || maxError) return { min: minError, max: maxError, target: targetError }
  const min = parseNumber(input.minText) ?? DEFAULT_MIN
  const max = parseNumber(input.maxText) ?? DEFAULT_MAX
  if (min >= max) return { max: 'Maximum must be greater than minimum.', target: targetError }
  const target = parseNumber(input.targetText)
  if (!targetError && target !== null && (target < min || target > max)) {
    return { target: `Target must be between ${min} and ${max}.` }
  }
  return { target: targetError }
}

export function validateMetric(
  input: MetricInput,
  existingNames: readonly string[],
): ValidationResult<NewMetric, MetricField> {
  const name = input.name.trim()
  const isDuplicate = existingNames.some((n) => n.toLowerCase() === name.toLowerCase())
  const errors: FieldErrors<MetricField> = {
    name: validateText(input.name, 'Name', NAME_MAX_LENGTH, true) ?? (isDuplicate ? 'A metric with this name already exists.' : undefined),
    unit: validateText(input.unit, 'Unit', UNIT_MAX_LENGTH, false),
    ...validateBounds(input),
  }
  return result(errors, () => {
    const target = parseNumber(input.targetText)
    return {
      name,
      unit: input.unit.trim(),
      min: parseNumber(input.minText) ?? DEFAULT_MIN,
      max: parseNumber(input.maxText) ?? DEFAULT_MAX,
      ...(target === null ? {} : { target }),
    }
  })
}
