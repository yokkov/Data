/** A user-defined metric, e.g. "Sleep" measured in "h". */
export interface Metric {
  readonly id: string
  readonly name: string
  readonly unit: string
  /** Optional daily target, drawn as a reference line on the chart. */
  readonly target?: number
  /** Inclusive lower bound for logged values. */
  readonly min: number
  /** Inclusive upper bound for logged values. */
  readonly max: number
}

/** One logged value for a metric on a calendar day (YYYY-MM-DD, local time). */
export interface Entry {
  readonly id: string
  readonly metricId: string
  readonly date: string
  readonly value: number
  /** True for seeded demo entries so they can be cleared in one go. */
  readonly demo?: boolean
}

export interface AppData {
  readonly metrics: readonly Metric[]
  readonly entries: readonly Entry[]
}
