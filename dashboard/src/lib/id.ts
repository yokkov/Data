let fallbackCounter = 0

/** Generates a unique id, falling back to a timestamp-based id when crypto is unavailable. */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  fallbackCounter += 1
  return `id-${Date.now().toString(36)}-${fallbackCounter}`
}
