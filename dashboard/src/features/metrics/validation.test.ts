import { describe, expect, it } from 'vitest'
import type { Metric } from './types'
import { DEFAULT_MAX, DEFAULT_MIN, parseNumber, validateEntry, validateMetric, type MetricInput } from './validation'

const TODAY = '2026-03-15'
const sleep: Metric = { id: 'sleep', name: 'Sleep', unit: 'h', target: 8, min: 0, max: 24 }

describe('parseNumber', () => {
  it.each([
    ['7.5', 7.5],
    [' 10 ', 10],
    ['-3', -3],
    ['', null],
    ['   ', null],
    ['abc', null],
    ['Infinity', null],
    ['1e400', null],
  ])('parses %j as %j', (text, expected) => {
    expect(parseNumber(text)).toBe(expected)
  })
})

describe('validateEntry', () => {
  it('accepts a valid entry', () => {
    const result = validateEntry({ metric: sleep, date: TODAY, valueText: '7.5' }, TODAY)
    expect(result).toEqual({ ok: true, value: { metricId: 'sleep', date: TODAY, value: 7.5 } })
  })

  it('requires a metric', () => {
    const result = validateEntry({ metric: undefined, date: TODAY, valueText: '1' }, TODAY)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.metric).toBe('Choose a metric.')
  })

  it.each([
    ['', 'Value is required.'],
    ['seven', 'Value must be a number.'],
    ['25', 'Value must be between 0 and 24.'],
    ['-1', 'Value must be between 0 and 24.'],
  ])('rejects value %j', (valueText, message) => {
    const result = validateEntry({ metric: sleep, date: TODAY, valueText }, TODAY)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.value).toBe(message)
  })

  it.each([
    ['', 'Date is required.'],
    ['2026-02-30', 'Enter a valid date (YYYY-MM-DD).'],
    ['15/03/2026', 'Enter a valid date (YYYY-MM-DD).'],
    ['2026-03-16', 'Date cannot be in the future.'],
  ])('rejects date %j', (date, message) => {
    const result = validateEntry({ metric: sleep, date, valueText: '7' }, TODAY)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.date).toBe(message)
  })

  it('accepts boundary values', () => {
    expect(validateEntry({ metric: sleep, date: TODAY, valueText: '0' }, TODAY).ok).toBe(true)
    expect(validateEntry({ metric: sleep, date: TODAY, valueText: '24' }, TODAY).ok).toBe(true)
  })
})

describe('validateMetric', () => {
  const base: MetricInput = { name: 'Water', unit: 'glasses', targetText: '', minText: '', maxText: '' }

  it('accepts a minimal metric and applies default bounds', () => {
    const result = validateMetric(base, [])
    expect(result).toEqual({ ok: true, value: { name: 'Water', unit: 'glasses', min: DEFAULT_MIN, max: DEFAULT_MAX } })
  })

  it('trims text and parses target and bounds', () => {
    const result = validateMetric({ name: '  Water ', unit: ' l ', targetText: '2', minText: '0', maxText: '10' }, [])
    expect(result).toEqual({ ok: true, value: { name: 'Water', unit: 'l', target: 2, min: 0, max: 10 } })
  })

  it('requires a name and rejects duplicates case-insensitively', () => {
    const empty = validateMetric({ ...base, name: ' ' }, [])
    const duplicate = validateMetric(base, ['water'])
    expect(!empty.ok && empty.errors.name).toBe('Name is required.')
    expect(!duplicate.ok && duplicate.errors.name).toBe('A metric with this name already exists.')
  })

  it('limits name and unit length', () => {
    const result = validateMetric({ ...base, name: 'x'.repeat(41), unit: 'y'.repeat(16) }, [])
    expect(!result.ok && result.errors.name).toMatch(/at most 40/)
    expect(!result.ok && result.errors.unit).toMatch(/at most 15/)
  })

  it('rejects non-numeric target, min and max', () => {
    const result = validateMetric({ ...base, targetText: 'lots', minText: 'a', maxText: 'b' }, [])
    expect(!result.ok && result.errors).toEqual({
      name: undefined,
      unit: undefined,
      target: 'Target must be a number.',
      min: 'Minimum must be a number.',
      max: 'Maximum must be a number.',
    })
  })

  it('rejects absurdly large bounds', () => {
    const result = validateMetric({ ...base, maxText: '1e12' }, [])
    expect(!result.ok && result.errors.max).toBe('Maximum is too large.')
  })

  it('requires max greater than min', () => {
    const result = validateMetric({ ...base, minText: '10', maxText: '10' }, [])
    expect(!result.ok && result.errors.max).toBe('Maximum must be greater than minimum.')
  })

  it('requires target within bounds', () => {
    const result = validateMetric({ ...base, targetText: '50', minText: '0', maxText: '10' }, [])
    expect(!result.ok && result.errors.target).toBe('Target must be between 0 and 10.')
  })
})
