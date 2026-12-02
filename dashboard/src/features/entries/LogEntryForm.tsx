import { Field, buttonClass, inputClass, invalidProps } from '../../components/Field'
import { Panel } from '../../components/Panel'
import type { Metric } from '../metrics/types'
import { useLogEntryForm, type LoggedValue } from './useLogEntryForm'

export type { LoggedValue } from './useLogEntryForm'

interface LogEntryFormProps {
  readonly metrics: readonly Metric[]
  readonly today: string
  readonly onLog: (value: LoggedValue) => void
}

function MetricOptions({ metrics }: { readonly metrics: readonly Metric[] }) {
  if (metrics.length === 0) return <option value="">No metrics yet</option>
  return (
    <>
      {metrics.map((m) => (
        <option key={m.id} value={m.id}>
          {m.unit ? `${m.name} (${m.unit})` : m.name}
        </option>
      ))}
    </>
  )
}

export function LogEntryForm({ metrics, today, onLog }: LogEntryFormProps) {
  const form = useLogEntryForm(metrics, today, onLog)
  const { metric, errors } = form
  return (
    <Panel title="Log an entry">
      <form onSubmit={form.handleSubmit} noValidate className="flex flex-col gap-3">
        <Field id="log-metric" label="Metric" error={errors.metric}>
          <select id="log-metric" className={inputClass} value={form.metricId}
            onChange={(e) => form.setMetricId(e.target.value)} {...invalidProps('log-metric', errors.metric)}>
            <MetricOptions metrics={metrics} />
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="log-date" label="Date" error={errors.date}>
            <input id="log-date" type="date" className={inputClass} value={form.date} max={today}
              onChange={(e) => form.setDate(e.target.value)} {...invalidProps('log-date', errors.date)} />
          </Field>
          <Field id="log-value" label="Value" error={errors.value} hint={metric && `${metric.min} to ${metric.max}`}>
            <input id="log-value" type="text" inputMode="decimal" autoComplete="off" className={inputClass}
              value={form.valueText} onChange={(e) => form.setValueText(e.target.value)}
              {...invalidProps('log-value', errors.value)} />
          </Field>
        </div>
        <button type="submit" className={buttonClass}>Save entry</button>
        <p role="status" className="min-h-4 text-xs text-emerald-700 dark:text-emerald-400">{form.message}</p>
      </form>
    </Panel>
  )
}
