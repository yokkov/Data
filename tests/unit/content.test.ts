import { describe, expect, test } from 'vitest';
import { countSteps, tutorialSlug } from '../../src/lib/content';

describe('countSteps', () => {
  test('counts Step components in MDX body', () => {
    const body = '<Step n={1} title="a">x</Step>\n\n<Step\n  n={2} title="b">y</Step>\n<Steps>';
    expect(countSteps(body)).toBe(2);
  });
  test('returns 0 for empty body', () => {
    expect(countSteps(undefined)).toBe(0);
  });
});

describe('tutorialSlug', () => {
  test('builds a url path from an entry id', () => {
    expect(tutorialSlug('iphone-13/batterie')).toBe('/tutoriels/iphone-13/batterie/');
  });
  test('rejects ids that could escape the path', () => {
    expect(() => tutorialSlug('../etc')).toThrow();
    expect(() => tutorialSlug('a b')).toThrow();
  });
});

import { categoryById, CATEGORIES } from '../../src/data/categories';
import { brandById, BRANDS, BRAND_IDS } from '../../src/data/brands';

describe('reference data lookups', () => {
  test('categoryById finds categories and rejects unknown ids', () => {
    expect(categoryById('batterie').label).toBe('Batterie');
    expect(() => categoryById('licorne')).toThrow();
    expect(new Set(CATEGORIES.map((c) => c.id)).size).toBe(CATEGORIES.length);
  });
  test('brandById finds brands and rejects unknown ids', () => {
    expect(brandById('apple').name).toBe('Apple');
    expect(() => brandById('nokia')).toThrow();
    expect(BRANDS.map((b) => b.id)).toEqual([...BRAND_IDS]);
  });
});

import { safeJson } from '../../src/lib/content';

describe('safeJson', () => {
  test('escapes characters that could close a script tag', () => {
    const out = safeJson({ title: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ title: '</script><script>alert(1)</script>' });
  });
  test('escapes line separators and ampersands', () => {
    expect(safeJson('a\u2028b&c')).toBe('"a\\u2028b\\u0026c"');
  });
});
