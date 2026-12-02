import { Panel } from '../../components/Panel'
import { formatShortDate } from '../../lib/dates'
import { formatNumber } from '../../lib/format'
import { sortByDateDesc } from '../metrics/stats'
import type { Entry, Metric } from '../metrics/types'

interface EntryHistoryProps {
  readonly metric: Metric
  readonly entries: readonly Entry[]
  readonly onDelete: (entryId: string) => void
}

export function EntryHistory({ metric, entries, onDelete }: EntryHistoryProps) {
  const sorted = sortByDateDesc(entries)
  return (
    <Panel title={`${metric.name} history`}>
      {sorted.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">No entries yet. Log one to get started.</p>
      ) : (
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {sorted.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="text-slate-600 dark:text-slate-300">{formatShortDate(entry.date)}</span>
              <span className="ml-auto font-medium tabular-nums">
                {formatNumber(entry.value)} {metric.unit}
              </span>
              <button
                type="button"
                onClick={() => onDelete(entry.id)}
                aria-label={`Delete ${metric.name} entry for ${entry.date}`}
                className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
