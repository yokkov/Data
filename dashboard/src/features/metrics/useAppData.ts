import { useEffect, useReducer, useRef, useState } from 'react'
import { todayISO } from '../../lib/dates'
import { getBrowserStorage, loadData, saveData, type KeyValueStore, type LoadStatus } from '../storage/storage'
import { createDemoData } from './seed'
import { dataReducer, type Action } from './state'
import type { AppData } from './types'

interface InitResult {
  readonly data: AppData
  readonly status: LoadStatus
}

function initialise(store: KeyValueStore | null): InitResult {
  const loaded = loadData(store)
  return { data: loaded.data ?? createDemoData(todayISO()), status: loaded.status }
}

export interface AppDataHandle {
  readonly data: AppData
  readonly dispatch: (action: Action) => void
  readonly loadStatus: LoadStatus
  /** False once a write fails, so the UI can warn that changes are in-memory only. */
  readonly isPersisting: boolean
}

/**
 * App data state backed by localStorage. Falls back to seeded demo data when storage is empty,
 * corrupt or unavailable, and keeps working in memory if writes fail.
 */
export function useAppData(store: KeyValueStore | null = getBrowserStorage()): AppDataHandle {
  const storeRef = useRef(store)
  const [init] = useState(() => initialise(store))
  const [data, dispatch] = useReducer(dataReducer, init.data)
  const [isPersisting, setIsPersisting] = useState(store !== null)

  useEffect(() => {
    setIsPersisting(saveData(storeRef.current, data))
  }, [data])

  return { data, dispatch, loadStatus: init.status, isPersisting }
}
