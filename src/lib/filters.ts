export interface TutorialSummary {
  readonly slug: string;
  readonly title: string;
  readonly deviceName: string;
  readonly brand: string | null;
  readonly category: string;
  readonly difficulty: number;
  readonly durationMinutes: number;
}

export interface TutorialFilters {
  readonly brand?: string;
  readonly category?: string;
  readonly maxDifficulty?: number;
  readonly query?: string;
}

export type SortKey = 'difficulty' | 'duration' | 'title';

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function matchesQuery(tutorial: TutorialSummary, query: string): boolean {
  const haystack = normalize(`${tutorial.title} ${tutorial.deviceName} ${tutorial.category}`);
  return normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

export function filterTutorials<T extends TutorialSummary>(tutorials: readonly T[], filters: TutorialFilters): T[] {
  const { brand, category, maxDifficulty, query } = filters;
  return tutorials.filter(
    (t) =>
      (!brand || t.brand === brand) &&
      (!category || t.category === category) &&
      (maxDifficulty === undefined || t.difficulty <= maxDifficulty) &&
      (!query || matchesQuery(t, query)),
  );
}

const comparators: Record<SortKey, (a: TutorialSummary, b: TutorialSummary) => number> = {
  difficulty: (a, b) => a.difficulty - b.difficulty || a.durationMinutes - b.durationMinutes,
  duration: (a, b) => a.durationMinutes - b.durationMinutes || a.difficulty - b.difficulty,
  title: (a, b) => a.title.localeCompare(b.title, 'fr'),
};

export function sortTutorials<T extends TutorialSummary>(tutorials: readonly T[], key: SortKey): T[] {
  return [...tutorials].sort(comparators[key]);
}
