const MAX_FRACTION_DIGITS = 1

export function formatNumber(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: MAX_FRACTION_DIGITS })
}

export function formatSigned(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : ''
  return `${sign}${formatNumber(Math.abs(value))}`
}
