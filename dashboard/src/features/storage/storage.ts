import type { AppData } from '../metrics/types'
import { isAppData } from './schema'

export const STORAGE_KEY = 'metrics-dashboard:v1'

/** Minimal subset of the Web Storage API we depend on (easy to fake in tests). */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export type LoadStatus = 'loaded' | 'empty' | 'corrupt' | 'unavailable'

export interface LoadResult {
  readonly data: AppData | null
  readonly status: LoadStatus
}

/** Returns window.localStorage, or null if it is missing or access throws (e.g. privacy mode). */
export function getBrowserStorage(): KeyValueStore | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return window.localStorage
  } catch {
    return null
  }
}

export function loadData(store: KeyValueStore | null): LoadResult {
  if (!store) return { data: null, status: 'unavailable' }
  let raw: string | null
  try {
    raw = store.getItem(STORAGE_KEY)
  } catch {
    return { data: null, status: 'unavailable' }
  }
  if (raw === null) return { data: null, status: 'empty' }
  try {
    const parsed: unknown = JSON.parse(raw)
    return isAppData(parsed) ? { data: parsed, status: 'loaded' } : { data: null, status: 'corrupt' }
  } catch {
    return { data: null, status: 'corrupt' }
  }
}

/** Persists data; returns false (never throws) when storage is unavailable or full. */
export function saveData(store: KeyValueStore | null, data: AppData): boolean {
  if (!store) return false
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
