import { describe, expect, test } from 'vitest';
import { emptyProgress, toggleStep, completionPercent, parseProgress, serializeProgress, storageKey } from '../../src/lib/progress';

describe('progress state', () => {
  test('starts empty', () => {
    expect(emptyProgress().done).toEqual([]);
  });
  test('toggleStep adds then removes a step and keeps steps sorted', () => {
    const s1 = toggleStep(emptyProgress(), 3);
    const s2 = toggleStep(s1, 1);
    expect(s2.done).toEqual([1, 3]);
    expect(toggleStep(s2, 3).done).toEqual([1]);
  });
  test('toggleStep never mutates the previous state', () => {
    const s1 = toggleStep(emptyProgress(), 2);
    toggleStep(s1, 4);
    expect(s1.done).toEqual([2]);
  });
  test('toggleStep rejects invalid step numbers', () => {
    expect(() => toggleStep(emptyProgress(), 0)).toThrow();
    expect(() => toggleStep(emptyProgress(), 1.5)).toThrow();
  });
  test('completionPercent rounds and ignores steps beyond total', () => {
    expect(completionPercent({ done: [1] }, 3)).toBe(33);
    expect(completionPercent({ done: [1, 2, 9] }, 2)).toBe(100);
    expect(completionPercent({ done: [] }, 0)).toBe(0);
  });
});

describe('serialization', () => {
  test('round-trips', () => {
    const state = toggleStep(toggleStep(emptyProgress(), 2), 5);
    expect(parseProgress(serializeProgress(state))).toEqual(state);
  });
  test('returns empty progress for corrupted or hostile data', () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress('not json')).toEqual(emptyProgress());
    expect(parseProgress('{"done":"x"}')).toEqual(emptyProgress());
    expect(parseProgress('{"done":[1,-2,"a",3.5,4]}')).toEqual({ done: [1, 4] });
    expect(parseProgress('[1,2]')).toEqual(emptyProgress());
  });
  test('storageKey is namespaced per tutorial', () => {
    expect(storageKey('iphone-13/batterie')).toBe('fixlab:progress:iphone-13/batterie');
  });
});
