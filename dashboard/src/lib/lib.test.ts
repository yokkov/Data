import { afterEach, describe, expect, it, vi } from 'vitest'
import { addDays, formatShortDate, parseISODate, toISODate, todayISO } from './dates'
import { formatNumber, formatSigned } from './format'
import { createId } from './id'

describe('dates', () => {
  it('formats and parses local ISO dates', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(parseISODate('2026-01-05')?.getDate()).toBe(5)
    expect(parseISODate('2026-13-01')).toBeNull()
    expect(parseISODate('nope')).toBeNull()
  })
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    expect(() => addDays('bad', 1)).toThrow('Invalid ISO date')
  })
  it('returns today as an ISO date', () => {
    expect(todayISO()).toBe(toISODate(new Date()))
  })
  it('formats short dates and passes through invalid input', () => {
    expect(formatShortDate('2026-03-05')).toMatch(/5/)
    expect(formatShortDate('bad')).toBe('bad')
  })
})

describe('format', () => {
  it('formats numbers with at most one decimal', () => {
    expect(formatNumber(7.25)).toMatch(/^7[.,]3$/)
  })
  it('prefixes a sign', () => {
    expect(formatSigned(2)).toBe('+2')
    expect(formatSigned(-2)).toBe('-2')
    expect(formatSigned(0)).toBe('0')
  })
})

describe('createId', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  it('returns unique ids', () => {
    expect(createId()).not.toBe(createId())
  })
  it('falls back when crypto.randomUUID is unavailable', () => {
    vi.stubGlobal('crypto', {})
    const a = createId()
    const b = createId()
    expect(a).toMatch(/^id-/)
    expect(a).not.toBe(b)
  })
})
