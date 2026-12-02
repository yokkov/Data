import { entriesForMetric } from '../metrics/stats'
import type { AppData } from '../metrics/types'
import { MetricCard } from './MetricCard'

interface DashboardGridProps {
  readonly data: AppData
  readonly today: string
  readonly selectedMetricId: string | undefined
  readonly onSelect: (metricId: string) => void
}

export function DashboardGrid({ data, today, selectedMetricId, onSelect }: DashboardGridProps) {
  if (data.metrics.length === 0) {
    return <p className="text-sm text-slate-500">No metrics yet. Add one to get started.</p>
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {data.metrics.map((metric) => (
        <MetricCard
          key={metric.id}
          metric={metric}
          entries={entriesForMetric(data.entries, metric.id)}
          today={today}
          isSelected={metric.id === selectedMetricId}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}
