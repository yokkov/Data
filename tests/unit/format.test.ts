import { describe, expect, test } from 'vitest';
import { formatDuration, formatCost, difficultyLabel, DIFFICULTY_LEVELS } from '../../src/lib/format';

describe('formatDuration', () => {
  test('formats minutes under one hour', () => {
    expect(formatDuration(45)).toBe('45 min');
  });
  test('formats whole hours without minutes', () => {
    expect(formatDuration(60)).toBe('1 h');
  });
  test('formats hours and minutes with zero padding', () => {
    expect(formatDuration(95)).toBe('1 h 35');
    expect(formatDuration(125)).toBe('2 h 05');
  });
  test('throws on invalid durations', () => {
    expect(() => formatDuration(0)).toThrow();
    expect(() => formatDuration(-5)).toThrow();
    expect(() => formatDuration(Number.NaN)).toThrow();
  });
});

describe('formatCost', () => {
  test('formats a range in euros', () => {
    expect(formatCost({ min: 20, max: 45 })).toBe('20 – 45 €');
  });
  test('formats a single value when min equals max', () => {
    expect(formatCost({ min: 0, max: 0 })).toBe('Gratuit');
    expect(formatCost({ min: 15, max: 15 })).toBe('15 €');
  });
  test('throws when min is greater than max', () => {
    expect(() => formatCost({ min: 50, max: 10 })).toThrow();
  });
});

describe('difficultyLabel', () => {
  test('returns a French label for each level', () => {
    expect(DIFFICULTY_LEVELS).toHaveLength(5);
    expect(difficultyLabel(1)).toBe('Très facile');
    expect(difficultyLabel(5)).toBe('Expert');
  });
  test('throws on out of range levels', () => {
    expect(() => difficultyLabel(0)).toThrow();
    expect(() => difficultyLabel(6)).toThrow();
    expect(() => difficultyLabel(2.5)).toThrow();
  });
});
