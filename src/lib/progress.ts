export interface Progress {
  readonly done: readonly number[];
}

const STORAGE_PREFIX = 'fixlab:progress:';

export function emptyProgress(): Progress {
  return { done: [] };
}

function isStepNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function toggleStep(state: Progress, step: number): Progress {
  if (!isStepNumber(step)) throw new RangeError(`Numéro d'étape invalide : ${step}`);
  const done = state.done.includes(step) ? state.done.filter((s) => s !== step) : [...state.done, step];
  return { done: [...done].sort((a, b) => a - b) };
}

export function completionPercent(state: Progress, totalSteps: number): number {
  if (totalSteps <= 0) return 0;
  const completed = state.done.filter((s) => s <= totalSteps).length;
  return Math.round((completed / totalSteps) * 100);
}

export function serializeProgress(state: Progress): string {
  return JSON.stringify({ done: state.done });
}

export function parseProgress(raw: string | null): Progress {
  if (!raw) return emptyProgress();
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return emptyProgress();
    const done = (data as { done?: unknown }).done;
    if (!Array.isArray(done)) return emptyProgress();
    return { done: [...new Set(done.filter(isStepNumber))].sort((a, b) => a - b) };
  } catch {
    return emptyProgress();
  }
}

export function storageKey(tutorialId: string): string {
  return `${STORAGE_PREFIX}${tutorialId}`;
}
