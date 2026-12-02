import type { ReactNode } from 'react'

interface PanelProps {
  readonly title: string
  readonly children: ReactNode
  readonly actions?: ReactNode
}

export function Panel({ title, children, actions }: PanelProps) {
  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  )
}
