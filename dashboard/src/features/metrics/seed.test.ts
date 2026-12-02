import { describe, expect, it } from 'vitest'
import { isAppData } from '../storage/schema'
import { DEMO_DAYS, DEMO_METRICS, createDemoData, createRandom } from './seed'

const TODAY = '2026-03-15'

describe('createRandom', () => {
  it('is deterministic for a seed and stays in [0, 1)', () => {
    const a = createRandom(7)
    const b = createRandom(7)
    const values = Array.from({ length: 50 }, () => a())
    expect(values).toEqual(Array.from({ length: 50 }, () => b()))
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true)
  })
})

describe('createDemoData', () => {
  const data = createDemoData(TODAY)

  it('ships three example metrics and valid, persistable data', () => {
    expect(data.metrics).toHaveLength(3)
    expect(isAppData(data)).toBe(true)
  })

  it('creates around 30 days of in-bounds demo entries per metric ending today', () => {
    for (const metric of DEMO_METRICS) {
      const entries = data.entries.filter((e) => e.metricId === metric.id)
      expect(entries.length).toBeGreaterThan(DEMO_DAYS * 0.75)
      expect(entries.length).toBeLessThanOrEqual(DEMO_DAYS)
      expect(entries.every((e) => e.demo && e.value >= metric.min && e.value <= metric.max)).toBe(true)
      expect(entries.some((e) => e.date === TODAY)).toBe(true)
      expect(entries.every((e) => e.date <= TODAY && e.date >= '2026-02-14')).toBe(true)
    }
  })

  it('is stable for the same seed', () => {
    expect(createDemoData(TODAY)).toEqual(data)
  })
})
