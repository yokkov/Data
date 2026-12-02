import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectFairValueGaps,
  detectLiquiditySweeps,
  detectSetup,
  detectStructureBreaks,
  detectTrendBias,
  findSwingPoints,
} from './smcDetection';
import { computeAtr, computeRsi } from './indicators';
import type { Candle } from '../types/trading';

function toCandles(rows: Array<[number, number, number, number]>): Candle[] {
  return rows.map(([open, high, low, close], i) => ({
    time: 1_700_000_000 + i * 900,
    label: String(i),
    open,
    high,
    low,
    close,
    volume: 0,
    session: 'ASIA',
  }));
}

// Swing low @2 (95) swept @10 (wick 93, close 96), displacement breaks swing high @6 (110) @13,
// leaving FVGs and a bearish order block (@10), then a pullback.
const BULLISH_SETUP = toCandles([
  [100, 102, 98, 101],
  [101, 103, 99, 102],
  [100, 101, 95, 96],
  [97, 104, 97, 103],
  [103, 106, 100, 105],
  [105, 107, 101, 106],
  [106, 110, 104, 108],
  [108, 108, 102, 103],
  [103, 105, 99, 100],
  [100, 103, 97, 98],
  [98, 100, 93, 96],
  [96, 102, 95.5, 101],
  [101, 109, 100.5, 108],
  [108, 112, 107, 111],
  [111, 111.5, 106, 109],
  [109, 109.5, 104, 105],
]);

// Bearish BOS @5 (close below swing low @2), then bullish break of swing high @4 @8 => MSS.
const BEAR_THEN_BULL = toCandles([
  [110, 111, 108, 109],
  [109, 110, 106, 107],
  [107, 108, 100, 101],
  [101, 106, 101, 105],
  [106, 109, 103, 104],
  [104, 105, 99, 99.5],
  [99.5, 101, 97, 100],
  [100, 104, 99, 103],
  [103, 110, 102, 109.5],
]);

test('findSwingPoints returns fractal highs and lows confirmed by both sides', () => {
  const swings = findSwingPoints(BULLISH_SETUP, 2);
  const highs = swings.filter((s) => s.kind === 'HIGH').map((s) => [s.index, s.price]);
  const lows = swings.filter((s) => s.kind === 'LOW').map((s) => [s.index, s.price]);

  assert.deepEqual(highs, [
    [6, 110],
    [13, 112],
  ]);
  assert.deepEqual(lows, [
    [2, 95],
    [10, 93],
  ]);
});

test('detectLiquiditySweeps flags wick-and-close-back but not a close beyond the level', () => {
  const sweeps = detectLiquiditySweeps(BULLISH_SETUP, findSwingPoints(BULLISH_SETUP, 2), 2);

  assert.equal(sweeps.length, 1);
  assert.deepEqual(sweeps[0], { side: 'SSL', level: 95, swingIndex: 2, sweepIndex: 10, wickExtreme: 93 });
});

test('detectStructureBreaks labels a counter-trend break as MSS and a first break as BOS', () => {
  const breaks = detectStructureBreaks(BEAR_THEN_BULL, findSwingPoints(BEAR_THEN_BULL, 2), 2);

  assert.deepEqual(
    breaks.map((b) => [b.direction, b.kind, b.breakIndex, b.level]),
    [
      ['BEARISH', 'BOS', 5, 100],
      ['BULLISH', 'MSS', 8, 109],
    ]
  );
  assert.equal(detectTrendBias(BEAR_THEN_BULL, 2), 'BULLISH');
});

test('detectTrendBias is NEUTRAL when no structure has been broken', () => {
  const flat = toCandles(Array.from({ length: 10 }, () => [100, 101, 99, 100] as [number, number, number, number]));
  assert.equal(detectTrendBias(flat, 2), 'NEUTRAL');
});

test('detectFairValueGaps finds three-candle imbalances and marks filled ones as mitigated', () => {
  const candles = toCandles([
    [100, 101, 99, 100.5],
    [100.5, 106, 100.5, 105.5],
    [105.5, 107, 103, 106],
    [106, 106.5, 100.8, 101],
  ]);

  const gaps = detectFairValueGaps(candles);

  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].direction, 'BULLISH');
  assert.equal(gaps[0].bottom, 101);
  assert.equal(gaps[0].top, 103);
  assert.equal(gaps[0].mitigated, true);
  assert.equal(gaps[0].endIndex, 3);
});

test('detectFairValueGaps ignores gaps smaller than minSize', () => {
  const gaps = detectFairValueGaps(BULLISH_SETUP, 1);
  assert.deepEqual(
    gaps.map((g) => [g.bottom, g.top]),
    [[102, 107]]
  );
});

test('detectSetup BULLISH finds sweep, structure shift, FVG/OB, targets and dealing range', () => {
  const setup = detectSetup(BULLISH_SETUP, 'BULLISH', { strength: 2 });

  assert.equal(setup.sweep?.sweepIndex, 10);
  assert.equal(setup.structureShift?.breakIndex, 13);
  assert.deepEqual(
    setup.zones.map((z) => [z.kind, z.bottom, z.top, z.mitigated]),
    [
      ['FVG', 100, 100.5, false],
      ['FVG', 102, 107, false],
      ['OB', 93, 100, false],
    ]
  );
  assert.deepEqual(
    setup.pools.map((p) => [p.role, p.type, p.price]),
    [
      ['SWEPT', 'SSL', 95],
      ['INTERNAL', 'BSL', 112],
    ]
  );
  assert.deepEqual(setup.dealingRange, { high: 112, low: 93 });
});

test('detectSetup BEARISH on a bullish sequence reports nothing instead of inventing a setup', () => {
  const setup = detectSetup(BULLISH_SETUP, 'BEARISH', { strength: 2 });

  assert.equal(setup.sweep, null);
  assert.equal(setup.structureShift, null);
  assert.deepEqual(setup.zones, []);
});

test('detectSetup drops a sweep once price closes back through its wick', () => {
  const invalidated = [...BULLISH_SETUP, ...toCandles([[105, 105, 90, 91]])];
  const setup = detectSetup(invalidated, 'BULLISH', { strength: 2 });

  assert.equal(setup.sweep, null);
  assert.equal(setup.structureShift, null);
});

test('detectSetup handles an empty series', () => {
  const setup = detectSetup([], 'BULLISH');
  assert.equal(setup.sweep, null);
  assert.deepEqual(setup.pools, []);
});

test('computeAtr returns the average true range and null when history is too short', () => {
  const candles = toCandles(Array.from({ length: 20 }, () => [100, 101, 99, 100] as [number, number, number, number]));
  assert.equal(computeAtr(candles, 14), 2);
  assert.equal(computeAtr(candles.slice(0, 10), 14), null);
});

test('computeRsi returns 100 on a pure uptrend, 50 when flat, ~50 when alternating', () => {
  const up = toCandles(Array.from({ length: 20 }, (_, i) => [100 + i, 101 + i, 99 + i, 100 + i] as [number, number, number, number]));
  const flat = toCandles(Array.from({ length: 20 }, () => [100, 101, 99, 100] as [number, number, number, number]));
  const alternating = toCandles(
    Array.from({ length: 31 }, (_, i) => {
      const c = i % 2 === 0 ? 100 : 101;
      return [c, c + 1, c - 1, c] as [number, number, number, number];
    })
  );

  assert.equal(computeRsi(up, 14), 100);
  assert.equal(computeRsi(flat, 14), 50);
  const rsi = computeRsi(alternating, 14);
  assert.ok(rsi !== null && rsi > 45 && rsi < 55, `RSI was ${rsi}`);
  assert.equal(computeRsi(up.slice(0, 5), 14), null);
});
