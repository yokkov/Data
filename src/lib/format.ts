export const DIFFICULTY_LEVELS = ['Très facile', 'Facile', 'Intermédiaire', 'Difficile', 'Expert'] as const;

const MINUTES_PER_HOUR = 60;

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new RangeError(`Durée invalide : ${minutes}`);
  }
  if (minutes < MINUTES_PER_HOUR) return `${minutes} min`;
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

export interface CostRange {
  readonly min: number;
  readonly max: number;
}

export function formatCost({ min, max }: CostRange): string {
  if (min > max) throw new RangeError(`Coût invalide : ${min} > ${max}`);
  if (max === 0) return 'Gratuit';
  if (min === max) return `${min} €`;
  return `${min} – ${max} €`;
}

export function difficultyLabel(level: number): string {
  if (!Number.isInteger(level) || level < 1 || level > DIFFICULTY_LEVELS.length) {
    throw new RangeError(`Niveau de difficulté invalide : ${level}`);
  }
  return DIFFICULTY_LEVELS[level - 1];
}
