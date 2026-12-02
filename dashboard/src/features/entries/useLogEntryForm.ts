import { useState, type FormEvent } from 'react'
import type { Metric } from '../metrics/types'
import { validateEntry, type EntryField, type FieldErrors } from '../metrics/validation'

export interface LoggedValue {
  readonly metricId: string
  readonly date: string
  readonly value: number
}

/** Form state and submit handling for logging an entry; validation lives in validation.ts. */
export function useLogEntryForm(metrics: readonly Metric[], today: string, onLog: (value: LoggedValue) => void) {
  const [metricId, setMetricId] = useState(metrics[0]?.id ?? '')
  const [date, setDate] = useState(today)
  const [valueText, setValueText] = useState('')
  const [errors, setErrors] = useState<FieldErrors<EntryField>>({})
  const [message, setMessage] = useState('')
  const metric = metrics.find((m) => m.id === metricId)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = validateEntry({ metric, date, valueText }, today)
    if (!result.ok) {
      setErrors(result.errors)
      setMessage('')
      return
    }
    onLog(result.value)
    setErrors({})
    setValueText('')
    const unit = metric?.unit ? ` ${metric.unit}` : ''
    setMessage(`Logged ${result.value.value}${unit} for ${metric?.name}.`)
  }

  return { metric, metricId, setMetricId, date, setDate, valueText, setValueText, errors, message, handleSubmit }
}
