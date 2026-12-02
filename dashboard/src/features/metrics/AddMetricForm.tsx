import { useState, type FormEvent } from 'react'
import { Field, buttonClass, inputClass, invalidProps } from '../../components/Field'
import { Panel } from '../../components/Panel'
import {
  DEFAULT_MAX,
  DEFAULT_MIN,
  validateMetric,
  type FieldErrors,
  type MetricField,
  type MetricInput,
  type NewMetric,
} from './validation'

interface AddMetricFormProps {
  readonly existingNames: readonly string[]
  readonly onAdd: (metric: NewMetric) => void
}

const EMPTY_INPUT: MetricInput = { name: '', unit: '', targetText: '', minText: '', maxText: '' }

type TextKey = keyof MetricInput

const FIELDS: ReadonlyArray<{ key: TextKey; field: MetricField; label: string; placeholder: string; numeric: boolean }> = [
  { key: 'name', field: 'name', label: 'Name', placeholder: 'e.g. Water', numeric: false },
  { key: 'unit', field: 'unit', label: 'Unit', placeholder: 'e.g. glasses', numeric: false },
  { key: 'targetText', field: 'target', label: 'Daily target (optional)', placeholder: 'e.g. 8', numeric: true },
  { key: 'minText', field: 'min', label: 'Minimum', placeholder: String(DEFAULT_MIN), numeric: true },
  { key: 'maxText', field: 'max', label: 'Maximum', placeholder: String(DEFAULT_MAX), numeric: true },
]

export function AddMetricForm({ existingNames, onAdd }: AddMetricFormProps) {
  const [input, setInput] = useState<MetricInput>(EMPTY_INPUT)
  const [errors, setErrors] = useState<FieldErrors<MetricField>>({})

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = validateMetric(input, existingNames)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    onAdd(result.value)
    setInput(EMPTY_INPUT)
    setErrors({})
  }

  return (
    <Panel title="Add a metric">
      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ key, field, label, placeholder, numeric }) => {
          const id = `metric-${field}`
          return (
            <div key={key} className={field === 'name' || field === 'target' ? 'col-span-2' : ''}>
              <Field id={id} label={label} error={errors[field]}>
                <input
                  id={id}
                  type="text"
                  inputMode={numeric ? 'decimal' : 'text'}
                  autoComplete="off"
                  placeholder={placeholder}
                  className={inputClass}
                  value={input[key]}
                  onChange={(e) => setInput({ ...input, [key]: e.target.value })}
                  {...invalidProps(id, errors[field])}
                />
              </Field>
            </div>
          )
        })}
        <button type="submit" className={`${buttonClass} col-span-2`}>
          Add metric
        </button>
      </form>
    </Panel>
  )
}
