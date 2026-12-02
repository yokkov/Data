import { addDays } from '../../lib/dates'
import type { AppData, Entry, Metric } from './types'

export const DEMO_DAYS = 30
/** Fraction of days the demo user "forgot" to log, so charts show realistic gaps. */
const SKIP_PROBABILITY = 0.08
const DEFAULT_SEED = 42

export const DEMO_METRICS: readonly Metric[] = [
  { id: 'demo-sleep', name: 'Sleep', unit: 'h', target: 8, min: 0, max: 24 },
  { id: 'demo-steps', name: 'Steps', unit: 'steps', target: 10_000, min: 0, max: 100_000 },
  { id: 'demo-mood', name: 'Mood', unit: '/10', min: 1, max: 10 },
]

/** Small deterministic PRNG (mulberry32) so demo data is stable across reloads and tests. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
const round = (v: number, decimals: number): number => Math.round(v * 10 ** decimals) / 10 ** decimals

type Generator = (dayIndex: number, random: () => number) => number

const GENERATORS: Readonly<Record<string, Generator>> = {
  'demo-sleep': (_, r) => round(clamp(7.2 + (r() - 0.5) * 2.4, 4.5, 9.5), 1),
  'demo-steps': (day, r) => {
    const weekendBoost = day % 7 === 5 || day % 7 === 6 ? 2500 : 0
    return Math.round(clamp(7500 + weekendBoost + (r() - 0.5) * 6000, 1500, 18000))
  },
  'demo-mood': (day, r) => Math.round(clamp(6 + day / 15 + (r() - 0.5) * 3, 1, 10)),
}

export function createDemoData(today: string, seed: number = DEFAULT_SEED): AppData {
  const random = createRandom(seed)
  const entries: Entry[] = DEMO_METRICS.flatMap((metric) => {
    const generate = GENERATORS[metric.id]
    if (!generate) return []
    return Array.from({ length: DEMO_DAYS }, (_, i): Entry | null => {
      const date = addDays(today, i - (DEMO_DAYS - 1))
      const value = generate(i, random)
      const skipped = i < DEMO_DAYS - 1 && random() < SKIP_PROBABILITY
      return skipped ? null : { id: `${metric.id}-${date}`, metricId: metric.id, date, value, demo: true }
    }).filter((e): e is Entry => e !== null)
  })
  return { metrics: DEMO_METRICS, entries }
}
