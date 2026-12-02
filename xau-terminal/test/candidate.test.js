'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../js/candidate.js');

const HOUR = 3600 * 1000;
const T0 = Date.UTC(2026, 9, 1);

function walk(n, start) {
  let p = 4000;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  return Array.from({ length: n }, (_, i) => {
    const o = p;
    const c = o + rnd() * 20;
    p = c;
    return { t: (start || T0) + i * HOUR, o, h: Math.max(o, c) + 3, l: Math.min(o, c) - 3, c };
  });
}

test('coinbaseUrls returns the latest chunk plus two older overlapping windows', () => {
  const urls = K.coinbaseUrls(Date.UTC(2026, 11, 2, 10, 30));
  assert.equal(urls.length, 3);
  assert.ok(!urls[0].includes('start='));
  assert.ok(urls[1].includes('end=2026-11-22T00:00:00Z'));
  assert.ok(urls[2].includes('end=2026-11-09T12:00:00Z'));
});

test('parseCoinbase maps [t, low, high, open, close] rows and rejects junk', () => {
  const rows = [[1764662400, 10, 14, 11, 13, 5], ['x', 1, 2, 3, 4]];
  assert.deepEqual(K.parseCoinbase(JSON.stringify(rows)), [{ t: 1764662400000, o: 11, h: 14, l: 10, c: 13 }]);
  assert.equal(K.parseCoinbase('not json'), null);
});

test('mergeCandles dedupes, sorts and drops the candle still open', () => {
  const a = walk(3);
  const merged = K.mergeCandles([a.slice(1), a], a[2].t + HOUR / 2);
  assert.deepEqual(merged.map((k) => k.t), [a[0].t, a[1].t]);
});

test('analyze refuses short or gappy history', () => {
  const short = walk(100);
  assert.equal(K.analyze(short, [], T0 + 200 * HOUR).ready, false);
  const gappy = walk(900).filter((_, i) => i % 100 !== 50);
  const r = K.analyze(gappy, [], T0 + 1000 * HOUR);
  assert.equal(r.ready, false);
  assert.match(r.reason, /manquantes/);
});

test('analyze on enough clean history is ready and only reports events of the last candle', () => {
  const candles = walk(900);
  const r = K.analyze(candles, [], T0 + 900 * HOUR);
  assert.equal(r.ready, true);
  assert.equal(r.last.t, candles[899].t);
  r.events.filter((e) => e.type === 'EXIT').forEach((e) => assert.equal(e.trade.time, r.last.t));
  r.events.filter((e) => e.type === 'SIGNAL').forEach((e) => assert.equal(e.signal.entryEstimate, r.last.c));
});

test('describeEvent shifts prices by the spot basis', () => {
  const line = K.describeEvent({ type: 'ENTRY', position: { direction: 'SHORT', entry: 4000, stop: 4010 } }, 25);
  assert.match(line, /SHORT ouverte @ 4025\.00 · SL 4035\.00/);
  assert.match(K.describeEvent({ type: 'EXIT', trade: { direction: 'LONG', reason: 'SL', r: -1 } }, 0), /-1\.00 R/);
});

test('mergeForward adds only new trades opened since activation, immutably', () => {
  const record = { activatedAt: 1000, trades: [] };
  const trades = [
    { openedAt: 500, time: 900, direction: 'LONG', tag: 'PDL', reason: 'SL', r: -1 },
    { openedAt: 1500, time: 2000, direction: 'SHORT', tag: 'ASH', reason: 'TP2', r: 1.2345 },
  ];
  const next = K.mergeForward(record, trades);
  assert.notEqual(next, record);
  assert.equal(record.trades.length, 0);
  assert.equal(next.trades.length, 1);
  assert.equal(next.trades[0].r, 1.235);
  assert.equal(K.mergeForward(next, trades), next);
});
