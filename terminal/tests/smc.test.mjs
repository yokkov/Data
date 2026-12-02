import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSwings, equalLevels, detectSweep, detectMSS, findFVGs, findOrderBlock, dealingRange, rangePosition, sessionLevels } from '../js/smc.js';
import { atr, ema, aggregate, htfBias } from '../js/indicators.js';
import { toCandles, BEARISH_ROWS, bearishScenario } from './fixtures.mjs';

const base = toCandles(BEARISH_ROWS, Date.UTC(2026, 11, 2, 7, 30));

test('findSwings détecte le swing low à 2650', () => {
  const { lows } = findSwings(base);
  assert.ok(lows.some((s) => s.i === 2 && s.price === 2650));
});

test('equalLevels regroupe les sommets égaux', () => {
  const levels = equalLevels([{ i: 1, price: 2660 }, { i: 5, price: 2660.3 }, { i: 7, price: 2670 }], 0.5);
  assert.equal(levels.length, 1);
  assert.equal(levels[0].price, 2660.3);
  assert.equal(levels[0].count, 2);
});

test('detectSweep repère la prise de BSL avec clôture de retour', () => {
  const sweep = detectSweep(base, [{ type: 'BSL', label: 'ASIA HIGH', price: 2660, formedAt: 0 }]);
  assert.equal(sweep.index, 6);
  assert.equal(sweep.direction, 'SHORT');
  assert.equal(sweep.extreme, 2662);
});

test('detectSweep ignore une cassure validée par clôture', () => {
  const broken = [...base, { t: base[9].t + 900000, o: 2647, h: 2665, l: 2646, c: 2663 }];
  assert.equal(detectSweep(broken, [{ type: 'BSL', label: 'X', price: 2660, formedAt: 0 }]), null);
});

test('detectSweep ignore un pool formé après la bougie', () => {
  assert.equal(detectSweep(base, [{ type: 'BSL', label: 'X', price: 2660, formedAt: 9 }]), null);
});

test('detectMSS confirme la cassure avec déplacement', () => {
  const sweep = detectSweep(base, [{ type: 'BSL', label: 'X', price: 2660, formedAt: 0 }]);
  const mss = detectMSS(base, sweep, findSwings(base), atr(base));
  assert.equal(mss.index, 8);
  assert.equal(mss.level, 2650);
  assert.equal(mss.displacement, true);
  assert.equal(detectMSS(base, null, findSwings(base), 1), null);
});

test('detectMSS sans déplacement retourne CHoCH', () => {
  const sweep = detectSweep(base, [{ type: 'BSL', label: 'X', price: 2660, formedAt: 0 }]);
  const mss = detectMSS(base, sweep, findSwings(base), 50);
  assert.equal(mss.type, 'CHoCH');
});

test('findFVGs et findOrderBlock', () => {
  const gaps = findFVGs(base, 6, 'SHORT');
  assert.deepEqual(gaps.map((g) => [g.top, g.bottom]), [[2656, 2655], [2654, 2648]]);
  const sweep = { direction: 'SHORT', index: 6 };
  assert.deepEqual(findOrderBlock(base, sweep, { index: 8 }), { top: 2662, bottom: 2656, index: 6 });
  assert.equal(findOrderBlock(base, null, null), null);
});

test('findFVGs haussier et FVG comblé', () => {
  const up = toCandles([[10, 11, 9, 10.5], [10.5, 14, 10.4, 13.8], [13.8, 15, 12, 14.5], [14.5, 14.6, 10.9, 11]], 0);
  assert.deepEqual(findFVGs(up, 0, 'LONG'), []);
  assert.equal(findFVGs(up.slice(0, 3), 0, 'LONG').length, 1);
});

test('dealingRange et position premium/discount', () => {
  const range = dealingRange(base, { index: 6 });
  assert.deepEqual(range, { high: 2662, low: 2644, eq: 2653 });
  assert.ok(rangePosition(range, 2655.5) > 0.5);
  assert.equal(rangePosition(null, 1), 0.5);
  assert.equal(dealingRange(base, null), null);
});

test('sessionLevels calcule Asia High/Low et London Open', () => {
  const levels = sessionLevels(bearishScenario());
  assert.equal(levels.asiaHigh, 2660);
  assert.equal(levels.asiaEnd, 15);
  assert.equal(levels.londonOpen, 2654);
  assert.ok(levels.midnightOpen > 2652);
  assert.deepEqual(sessionLevels([]), {});
});

test('indicateurs : atr, ema, agrégation H1, biais', () => {
  assert.equal(atr([{ h: 5, l: 2 }]), 3);
  assert.equal(atr([]), 0);
  assert.equal(ema([], 5), NaN);
  assert.equal(ema([2, 2, 2], 3), 2);
  const h1 = aggregate(base);
  assert.equal(h1.length, 3);
  assert.equal(htfBias(base).bias, 'NEUTRAL');
  const up = Array.from({ length: 120 }, (_, i) => ({ t: i * 900000, o: 100 + i, h: 101 + i, l: 99 + i, c: 100.5 + i }));
  assert.equal(htfBias(up).bias, 'BULLISH');
  const down = up.map((c) => ({ ...c, o: 500 - c.o, h: 500 - c.l, l: 500 - c.h, c: 500 - c.c }));
  assert.equal(htfBias(down).bias, 'BEARISH');
});
