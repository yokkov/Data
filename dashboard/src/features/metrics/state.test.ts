import { describe, expect, it } from 'vitest'
import { dataReducer, hasDemoData } from './state'
import type { AppData } from './types'

const initial: AppData = Object.freeze({
  metrics: Object.freeze([{ id: 'm1', name: 'Sleep', unit: 'h', min: 0, max: 24 }]),
  entries: Object.freeze([
    { id: 'd1', metricId: 'm1', date: '2026-03-01', value: 7, demo: true },
    { id: 'u1', metricId: 'm1', date: '2026-03-02', value: 8 },
  ]),
})

describe('dataReducer', () => {
  it('adds a metric without mutating state', () => {
    const next = dataReducer(initial, { type: 'addMetric', metric: { id: 'm2', name: 'Steps', unit: '', min: 0, max: 9 } })
    expect(next.metrics.map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(initial.metrics).toHaveLength(1)
  })

  it('logs a new entry', () => {
    const next = dataReducer(initial, { type: 'logEntry', entry: { id: 'u2', metricId: 'm1', date: '2026-03-03', value: 6 } })
    expect(next.entries).toHaveLength(3)
  })

  it('replaces an existing entry for the same metric and date', () => {
    const next = dataReducer(initial, { type: 'logEntry', entry: { id: 'u3', metricId: 'm1', date: '2026-03-02', value: 5 } })
    expect(next.entries.map((e) => [e.id, e.value])).toEqual([
      ['d1', 7],
      ['u3', 5],
    ])
  })

  it('deletes an entry by id', () => {
    const next = dataReducer(initial, { type: 'deleteEntry', entryId: 'u1' })
    expect(next.entries.map((e) => e.id)).toEqual(['d1'])
  })

  it('clears only demo entries and keeps metrics', () => {
    const next = dataReducer(initial, { type: 'clearDemoData' })
    expect(next.entries.map((e) => e.id)).toEqual(['u1'])
    expect(next.metrics).toBe(initial.metrics)
    expect(hasDemoData(initial)).toBe(true)
    expect(hasDemoData(next)).toBe(false)
  })
})
