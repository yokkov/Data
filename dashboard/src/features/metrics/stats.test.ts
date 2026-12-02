import { describe, expect, it } from 'vitest'
import { chartSeries, entriesForMetric, latestEntry, mean, sortByDateDesc, summarize, windowAverage } from './stats'
import type { Entry } from './types'

const TODAY = '2026-03-15'
const entry = (date: string, value: number, metricId = 'm1'): Entry => ({ id: `${metricId}-${date}`, metricId, date, value })

describe('mean', () => {
  it('returns null for an empty list', () => {
    expect(mean([])).toBeNull()
  })
  it('averages values', () => {
    expect(mean([1, 2, 3, 6])).toBe(3)
  })
})

describe('sortByDateDesc / latestEntry', () => {
  it('sorts newest first without mutating input', () => {
    const input = [entry('2026-03-01', 1), entry('2026-03-10', 2), entry('2026-03-05', 3)]
    const snapshot = [...input]
    expect(sortByDateDesc(input).map((e) => e.date)).toEqual(['2026-03-10', '2026-03-05', '2026-03-01'])
    expect(input).toEqual(snapshot)
  })
  it('returns the most recent entry or null', () => {
    expect(latestEntry([entry('2026-03-01', 1), entry('2026-03-12', 9)])?.value).toBe(9)
    expect(latestEntry([])).toBeNull()
  })
})

describe('windowAverage', () => {
  it('includes exactly the last N days ending on endDate', () => {
    const entries = [entry('2026-03-08', 100), entry('2026-03-09', 2), entry('2026-03-15', 4), entry('2026-03-16', 100)]
    expect(windowAverage(entries, TODAY, 7)).toBe(3)
  })
  it('returns null when nothing is in the window', () => {
    expect(windowAverage([entry('2026-01-01', 5)], TODAY, 7)).toBeNull()
  })
})

describe('summarize', () => {
  it('computes latest, 7-day average and change vs previous 7 days', () => {
    // Arrange: previous window (Mar 2-8) avg 4, current window (Mar 9-15) avg 6
    const entries = [entry('2026-03-02', 3), entry('2026-03-08', 5), entry('2026-03-09', 5), entry('2026-03-15', 7)]
    // Act
    const summary = summarize(entries, TODAY)
    // Assert
    expect(summary.latest?.value).toBe(7)
    expect(summary.average).toBe(6)
    expect(summary.previousAverage).toBe(4)
    expect(summary.delta).toBe(2)
    expect(summary.deltaPercent).toBe(50)
  })
  it('has null delta when there is no previous window', () => {
    const summary = summarize([entry('2026-03-15', 7)], TODAY)
    expect(summary.average).toBe(7)
    expect(summary.delta).toBeNull()
    expect(summary.deltaPercent).toBeNull()
  })
  it('has null percent when the previous average is zero', () => {
    const summary = summarize([entry('2026-03-05', 0), entry('2026-03-15', 3)], TODAY)
    expect(summary.delta).toBe(3)
    expect(summary.deltaPercent).toBeNull()
  })
  it('handles no entries at all', () => {
    expect(summarize([], TODAY)).toEqual({
      latest: null,
      average: null,
      previousAverage: null,
      delta: null,
      deltaPercent: null,
    })
  })
})

describe('chartSeries', () => {
  it('returns one point per day ending today, with null for missing days', () => {
    const series = chartSeries([entry('2026-03-15', 8), entry('2026-02-01', 1)], TODAY, 3)
    expect(series).toEqual([
      { date: '2026-03-13', value: null },
      { date: '2026-03-14', value: null },
      { date: '2026-03-15', value: 8 },
    ])
  })
  it('defaults to 30 days', () => {
    const series = chartSeries([], TODAY)
    expect(series).toHaveLength(30)
    expect(series[0]?.date).toBe('2026-02-14')
  })
})

describe('entriesForMetric', () => {
  it('filters by metric id', () => {
    const entries = [entry('2026-03-01', 1, 'a'), entry('2026-03-01', 2, 'b')]
    expect(entriesForMetric(entries, 'b').map((e) => e.value)).toEqual([2])
  })
})
