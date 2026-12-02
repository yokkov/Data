import { describe, expect, it, vi } from 'vitest'
import type { AppData } from '../metrics/types'
import { STORAGE_KEY, getBrowserStorage, loadData, saveData, type KeyValueStore } from './storage'

const sample: AppData = {
  metrics: [{ id: 'm1', name: 'Sleep', unit: 'h', target: 8, min: 0, max: 24 }],
  entries: [{ id: 'e1', metricId: 'm1', date: '2026-03-01', value: 7 }],
}

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

const throwingStore: KeyValueStore = {
  getItem: () => {
    throw new Error('SecurityError')
  },
  setItem: () => {
    throw new Error('QuotaExceededError')
  },
}

describe('loadData', () => {
  it('reports unavailable when there is no store', () => {
    expect(loadData(null)).toEqual({ data: null, status: 'unavailable' })
  })
  it('reports unavailable when reading throws', () => {
    expect(loadData(throwingStore)).toEqual({ data: null, status: 'unavailable' })
  })
  it('reports empty when nothing is saved', () => {
    expect(loadData(memoryStore())).toEqual({ data: null, status: 'empty' })
  })
  it('loads valid data', () => {
    const store = memoryStore({ [STORAGE_KEY]: JSON.stringify(sample) })
    expect(loadData(store)).toEqual({ data: sample, status: 'loaded' })
  })
  it.each([
    ['invalid JSON', '{not json'],
    ['wrong top-level type', '[]'],
    ['null', 'null'],
    ['missing entries', JSON.stringify({ metrics: [] })],
    ['bad metric', JSON.stringify({ metrics: [{ id: 'x' }], entries: [] })],
    ['metric with min >= max', JSON.stringify({ metrics: [{ ...sample.metrics[0], min: 5, max: 5 }], entries: [] })],
    ['metric with bad target', JSON.stringify({ metrics: [{ ...sample.metrics[0], target: 'eight' }], entries: [] })],
    ['entry with bad date', JSON.stringify({ metrics: [], entries: [{ ...sample.entries[0], date: 'yesterday' }] })],
    ['entry with string value', JSON.stringify({ metrics: [], entries: [{ ...sample.entries[0], value: '7' }] })],
    ['entry with bad demo flag', JSON.stringify({ metrics: [], entries: [{ ...sample.entries[0], demo: 'yes' }] })],
    ['entry that is not an object', JSON.stringify({ metrics: [], entries: [42] })],
  ])('reports corrupt for %s', (_label, raw) => {
    expect(loadData(memoryStore({ [STORAGE_KEY]: raw }))).toEqual({ data: null, status: 'corrupt' })
  })
})

describe('saveData', () => {
  it('round-trips through loadData', () => {
    const store = memoryStore()
    expect(saveData(store, sample)).toBe(true)
    expect(loadData(store).data).toEqual(sample)
  })
  it('returns false without a store', () => {
    expect(saveData(null, sample)).toBe(false)
  })
  it('returns false instead of throwing when writing fails', () => {
    expect(saveData(throwingStore, sample)).toBe(false)
  })
})

describe('getBrowserStorage', () => {
  it('returns window.localStorage when available', () => {
    expect(getBrowserStorage()).toBe(window.localStorage)
  })
  it('returns null when accessing localStorage throws', () => {
    const spy = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(getBrowserStorage()).toBeNull()
    spy.mockRestore()
  })
})
