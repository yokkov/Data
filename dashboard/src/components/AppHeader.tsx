interface AppHeaderProps {
  readonly showClearDemo: boolean
  readonly onClearDemo: () => void
}

export function AppHeader({ showClearDemo, onClearDemo }: AppHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">Personal metrics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Log daily values and watch your trends.</p>
      </div>
      {showClearDemo && (
        <button
          type="button"
          onClick={onClearDemo}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          Clear demo data
        </button>
      )}
    </header>
  )
}
