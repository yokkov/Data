import { formatShortDate } from '../../lib/dates'
import { formatNumber, formatSigned } from '../../lib/format'
import { CHART_DAYS, WINDOW_DAYS, chartSeries, summarize, type MetricSummary } from '../metrics/stats'
import type { Entry, Metric } from '../metrics/types'
import { MetricChart } from './MetricChart'

interface MetricCardProps {
  readonly metric: Metric
  readonly entries: readonly Entry[]
  readonly today: string
  readonly isSelected: boolean
  readonly onSelect: (metricId: string) => void
}

function DeltaBadge({ summary }: { readonly summary: MetricSummary }) {
  if (summary.delta === null) {
    return <span className="text-xs text-slate-500 dark:text-slate-400">No prior week to compare</span>
  }
  const arrow = summary.delta > 0 ? '▲' : summary.delta < 0 ? '▼' : '='
  const percent = summary.deltaPercent === null ? '' : ` (${formatSigned(summary.deltaPercent)}%)`
  return (
    <span className="text-xs text-slate-600 dark:text-slate-300" data-testid="delta">
      {arrow} {formatSigned(summary.delta)}
      {percent} vs prev {WINDOW_DAYS}d
    </span>
  )
}

export function MetricCard({ metric, entries, today, isSelected, onSelect }: MetricCardProps) {
  const summary = summarize(entries, today)
  const unit = metric.unit ? ` ${metric.unit}` : ''
  const ring = isSelected ? 'ring-2 ring-indigo-500' : 'hover:border-indigo-300 dark:hover:border-indigo-700'
  return (
    <article
      aria-label={`${metric.name} card`}
      className={`flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 ${ring}`}
    >
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold">{metric.name}</h3>
        {metric.target !== undefined && (
          <span className="text-xs text-amber-600 dark:text-amber-400">
            Target {formatNumber(metric.target)}
            {unit}
          </span>
        )}
      </header>
      <p className="text-3xl font-bold tabular-nums" data-testid="latest">
        {summary.latest ? `${formatNumber(summary.latest.value)}${unit}` : '—'}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {summary.latest ? `Latest: ${formatShortDate(summary.latest.date)}` : 'No entries yet'}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <span data-testid="average">
          {WINDOW_DAYS}d avg:{' '}
          <strong className="tabular-nums">{summary.average === null ? '—' : formatNumber(summary.average)}</strong>
        </span>
        <DeltaBadge summary={summary} />
      </div>
      <MetricChart
        points={chartSeries(entries, today)}
        target={metric.target}
        label={`${metric.name}, last ${CHART_DAYS} days`}
      />
      <button
        type="button"
        onClick={() => onSelect(metric.id)}
        aria-pressed={isSelected}
        className="self-start text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
      >
        View history
      </button>
    </article>
  )
}
