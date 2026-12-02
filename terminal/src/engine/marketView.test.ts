import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMarketView, toChartCandles } from './marketView';

const START = Date.UTC(2026, 11, 2, 0, 0) / 1000;

// Same shape as the BULLISH_SETUP fixture in smcDetection.test.ts, on 15-minute UTC timestamps.
const ROWS: Array<[number, number, number, number]> = [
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
];

const raw = ROWS.map(([open, high, low, close], i) => ({ time: START + i * 900, open, high, low, close, volume: 0 }));

test('toChartCandles adds UTC labels and sessions', () => {
  const candles = toChartCandles(raw);
  assert.equal(candles[0].label, '00:00');
  assert.equal(candles[1].label, '00:15');
  assert.equal(candles[0].session, 'ASIA');
});

test('buildMarketView wires detection, P/D matrix and HTF bias from the given candles', () => {
  const candles = toChartCandles(raw);
  const view = buildMarketView(candles, candles, 'BULLISH');

  assert.equal(view.currentPrice, 105);
  assert.equal(view.setup.sweep?.sweepIndex, 10);
  assert.equal(view.htfBias, 'BULLISH');
  assert.equal(view.pdMatrix.swingLow, 93);
  assert.equal(view.pdMatrix.swingHigh, 112);
  assert.equal(view.atr, 6.2); // Wilder: (87.5/14 * 13 + 5.5) / 14
  assert.equal(view.midnightNy, null); // history starts after midnight NY (05:00 UTC Dec 1)
  assert.equal(view.changeSinceNyOpenPct, null);
});

test('buildMarketView refuses an empty series', () => {
  assert.throws(() => buildMarketView([], [], 'BULLISH'), /at least one candle/);
});
