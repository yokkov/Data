import { describe, expect, test } from 'vitest';
import { getNode, validateTree, type DiagnosticTree } from '../../src/lib/diagnostic';
import { diagnosticTree } from '../../src/data/diagnostic';
import { CATEGORY_IDS } from '../../src/data/categories';

const tiny: DiagnosticTree = {
  start: 'q1',
  nodes: {
    q1: { kind: 'question', text: 'Allume ?', answers: [{ label: 'Oui', next: 'r1' }, { label: 'Non', next: 'r2' }] },
    r1: { kind: 'result', title: 'Écran', text: '...', category: 'ecran' },
    r2: { kind: 'result', title: 'Batterie', text: '...', category: 'batterie' },
  },
};

describe('getNode', () => {
  test('returns an existing node', () => {
    expect(getNode(tiny, 'q1').kind).toBe('question');
  });
  test('throws on an unknown node', () => {
    expect(() => getNode(tiny, 'nope')).toThrow(/nope/);
  });
});

describe('validateTree', () => {
  test('accepts a valid tree', () => {
    expect(validateTree(tiny, ['ecran', 'batterie'])).toEqual([]);
  });
  test('reports dangling links, unknown categories, missing start and unreachable nodes', () => {
    const broken: DiagnosticTree = {
      start: 'missing',
      nodes: {
        q1: { kind: 'question', text: '?', answers: [{ label: 'A', next: 'ghost' }] },
        r1: { kind: 'result', title: 'x', text: 'x', category: 'licorne' },
      },
    };
    const errors = validateTree(broken, ['ecran']);
    expect(errors.some((e) => e.includes('missing'))).toBe(true);
    expect(errors.some((e) => e.includes('ghost'))).toBe(true);
    expect(errors.some((e) => e.includes('licorne'))).toBe(true);
  });
  test('reports questions without answers and unreachable nodes', () => {
    const tree: DiagnosticTree = {
      start: 'q1',
      nodes: {
        q1: { kind: 'question', text: '?', answers: [] },
        orphan: { kind: 'result', title: 'x', text: 'x', category: 'ecran' },
      },
    };
    const errors = validateTree(tree, ['ecran']);
    expect(errors.some((e) => e.includes('q1'))).toBe(true);
    expect(errors.some((e) => e.includes('orphan'))).toBe(true);
  });
  test('the real diagnostic tree is valid', () => {
    expect(validateTree(diagnosticTree, CATEGORY_IDS)).toEqual([]);
  });
});
