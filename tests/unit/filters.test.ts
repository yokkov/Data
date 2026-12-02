import { describe, expect, test } from 'vitest';
import { filterTutorials, sortTutorials, normalize, type TutorialSummary } from '../../src/lib/filters';

const tutorials: TutorialSummary[] = [
  { slug: 'a', title: 'Remplacer la batterie', deviceName: 'iPhone 13', brand: 'apple', category: 'batterie', difficulty: 3, durationMinutes: 60 },
  { slug: 'b', title: "Remplacer l'écran", deviceName: 'iPhone 13', brand: 'apple', category: 'ecran', difficulty: 4, durationMinutes: 90 },
  { slug: 'c', title: 'Remplacer la batterie', deviceName: 'Galaxy S21', brand: 'samsung', category: 'batterie', difficulty: 4, durationMinutes: 120 },
  { slug: 'd', title: 'Nettoyer le port de charge', deviceName: 'Tous les téléphones', brand: null, category: 'connecteur-charge', difficulty: 1, durationMinutes: 10 },
];

describe('normalize', () => {
  test('lowercases and removes accents', () => {
    expect(normalize('  Écran Cassé ')).toBe('ecran casse');
  });
});

describe('filterTutorials', () => {
  test('returns everything with empty filters', () => {
    expect(filterTutorials(tutorials, {})).toHaveLength(4);
  });
  test('filters by brand', () => {
    expect(filterTutorials(tutorials, { brand: 'apple' }).map((t) => t.slug)).toEqual(['a', 'b']);
  });
  test('filters by category', () => {
    expect(filterTutorials(tutorials, { category: 'batterie' }).map((t) => t.slug)).toEqual(['a', 'c']);
  });
  test('filters by max difficulty', () => {
    expect(filterTutorials(tutorials, { maxDifficulty: 3 }).map((t) => t.slug)).toEqual(['a', 'd']);
  });
  test('matches every query word against title and device, accent-insensitive', () => {
    expect(filterTutorials(tutorials, { query: 'ecran iphone' }).map((t) => t.slug)).toEqual(['b']);
    expect(filterTutorials(tutorials, { query: 'galaxy batterie' }).map((t) => t.slug)).toEqual(['c']);
  });
  test('combines filters', () => {
    expect(filterTutorials(tutorials, { brand: 'apple', category: 'batterie', maxDifficulty: 3 }).map((t) => t.slug)).toEqual(['a']);
  });
  test('does not mutate the input array', () => {
    const copy = [...tutorials];
    filterTutorials(tutorials, { brand: 'samsung' });
    expect(tutorials).toEqual(copy);
  });
});

describe('sortTutorials', () => {
  test('sorts by difficulty ascending without mutating', () => {
    const sorted = sortTutorials(tutorials, 'difficulty');
    expect(sorted.map((t) => t.slug)).toEqual(['d', 'a', 'b', 'c']);
    expect(tutorials[0].slug).toBe('a');
  });
  test('sorts by duration ascending', () => {
    expect(sortTutorials(tutorials, 'duration').map((t) => t.slug)).toEqual(['d', 'a', 'b', 'c']);
  });
  test('sorts by title alphabetically', () => {
    expect(sortTutorials(tutorials, 'title')[0].slug).toBe('d');
  });
});
