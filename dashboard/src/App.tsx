import { useState } from 'react'
import { AppHeader } from './components/AppHeader'
import { DashboardGrid } from './features/dashboard/DashboardGrid'
import { EntryHistory } from './features/entries/EntryHistory'
import { LogEntryForm, type LoggedValue } from './features/entries/LogEntryForm'
import { AddMetricForm } from './features/metrics/AddMetricForm'
import { entriesForMetric } from './features/metrics/stats'
import { hasDemoData } from './features/metrics/state'
import { useAppData } from './features/metrics/useAppData'
import type { NewMetric } from './features/metrics/validation'
import { StorageBanner } from './features/storage/StorageBanner'
import type { KeyValueStore } from './features/storage/storage'
import { todayISO } from './lib/dates'
import { createId } from './lib/id'

interface AppProps {
  /** Injected in tests; defaults to window.localStorage. */
  readonly store?: KeyValueStore | null
}

export default function App({ store }: AppProps) {
  const { data, dispatch, loadStatus, isPersisting } = useAppData(store)
  const [selectedId, setSelectedId] = useState<string | undefined>(data.metrics[0]?.id)
  const today = todayISO()
  const selectedMetric = data.metrics.find((m) => m.id === selectedId) ?? data.metrics[0]

  const handleLog = (value: LoggedValue) => dispatch({ type: 'logEntry', entry: { id: createId(), ...value } })
  const handleAddMetric = (metric: NewMetric) => {
    const id = createId()
    dispatch({ type: 'addMetric', metric: { id, ...metric } })
    setSelectedId(id)
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6">
        <AppHeader showClearDemo={hasDemoData(data)} onClearDemo={() => dispatch({ type: 'clearDemoData' })} />
        <StorageBanner loadStatus={loadStatus} isPersisting={isPersisting} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <main className="flex flex-col gap-4 lg:col-span-2">
            <DashboardGrid data={data} today={today} selectedMetricId={selectedMetric?.id} onSelect={setSelectedId} />
            {selectedMetric && (
              <EntryHistory
                metric={selectedMetric}
                entries={entriesForMetric(data.entries, selectedMetric.id)}
                onDelete={(entryId) => dispatch({ type: 'deleteEntry', entryId })}
              />
            )}
          </main>
          <aside className="flex flex-col gap-4">
            <LogEntryForm metrics={data.metrics} today={today} onLog={handleLog} />
            <AddMetricForm existingNames={data.metrics.map((m) => m.name)} onAdd={handleAddMetric} />
          </aside>
        </div>
      </div>
    </div>
  )
}
