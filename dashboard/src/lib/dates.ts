const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const pad = (n: number): string => String(n).padStart(2, '0')

/** Formats a Date as YYYY-MM-DD in local time. */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

/** Parses YYYY-MM-DD into a local Date, or null if it is not a real calendar date. */
export function parseISODate(value: string): Date | null {
  if (!ISO_DATE_PATTERN.test(value)) return null
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(y, m - 1, d)
  const isRealDate = date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
  return isRealDate ? date : null
}

/** Returns the ISO date `days` days after `iso` (negative to go back). */
export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso)
  if (!date) throw new Error(`Invalid ISO date: ${iso}`)
  return toISODate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days))
}

/** Short human label, e.g. "Nov 3". */
export function formatShortDate(iso: string): string {
  const date = parseISODate(iso)
  if (!date) return iso
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
