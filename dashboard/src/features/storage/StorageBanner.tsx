import type { LoadStatus } from './storage'

interface StorageBannerProps {
  readonly loadStatus: LoadStatus
  readonly isPersisting: boolean
}

export function storageMessage(loadStatus: LoadStatus, isPersisting: boolean): string | null {
  if (!isPersisting) return 'Browser storage is unavailable. Your changes will be lost when you close this tab.'
  if (loadStatus === 'corrupt') return 'Saved data could not be read, so demo data was loaded instead.'
  return null
}

export function StorageBanner({ loadStatus, isPersisting }: StorageBannerProps) {
  const message = storageMessage(loadStatus, isPersisting)
  if (!message) return null
  return (
    <div
      role="alert"
      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
    >
      {message}
    </div>
  )
}
