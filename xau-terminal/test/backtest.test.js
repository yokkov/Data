'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../js/backtest.js');

const H = 3600 * 1000;
const long = { direction: 'LONG', zone: [99, 100], stopLoss: 97, tp1: 104, tp2: 108, expiresAt: 10 * H };
const k = (t, o, h, l, c) => ({ t, o, h, l, c });

test('order fills at the zone top, or at the open when it gaps inside', () => {
  assert.equal(B.stepOrder(long, k(H, 101, 101.5, 99.5, 100.5)).position.entry, 100);
  assert.equal(B.stepOrder(long, k(H, 99.5, 100, 99.2, 99.8)).position.entry, 99.5);
  assert.ok(B.stepOrder(long, k(H, 102, 103, 101, 102)).order);
});

test('a candle through the zone and the stop fills then stops out', () => {
  const r = B.stepOrder(long, k(H, 101, 101, 96, 96.5));
  assert.equal(r.closed.reason, 'SL');
  assert.equal(r.closed.exit, 97);
});

test('order is cancelled when expired or when the open is beyond the stop', () => {
  assert.equal(B.stepOrder(long, k(10 * H, 101, 101, 100.5, 101)).cancel, 'EXPIRÉ');
  assert.equal(B.stepOrder(long, k(H, 96, 97, 95, 96)).cancel, 'INVALIDÉ');
});

test('TP1 moves the stop to entry; a return to entry closes at breakeven', () => {
  const p = { direction: 'LONG', entry: 100, stop: 97, tp1: 104, tp2: 108, tp1Hit: false };
  const moved = B.stepPosition(p, k(H, 101, 104.5, 100.5, 104)).position;
  assert.equal(moved.stop, 100);
  assert.equal(B.stepPosition(moved, k(2 * H, 103, 103.5, 99.5, 100)).closed.reason, 'BREAKEVEN');
  assert.equal(B.stepPosition(p, k(H, 101, 104.5, 99.8, 104)).closed.reason, 'BREAKEVEN');
  assert.equal(B.stepPosition(p, k(H, 101, 109, 100.5, 108)).closed.reason, 'TP2');
});

test('a gap through the stop exits at the open', () => {
  const p = { direction: 'LONG', entry: 100, stop: 97, tp1: 104, tp2: 108, tp1Hit: false };
  assert.equal(B.stepPosition(p, k(H, 95, 96, 94, 95.5)).closed.exit, 95);
});

test('summarize computes expectancy, drawdown and losing streak in R', () => {
  const t = (r) => ({ r, reason: r > 0 ? 'TP2' : 'SL', direction: 'LONG', session: 'Londres', openedAt: 0 });
  const s = B.summarize([t(-1), t(-1), t(3), t(-1)], 1);
  assert.equal(s.n, 4);
  assert.equal(s.totalR, 0);
  assert.equal(s.expectancyR, 0);
  assert.equal(s.maxDrawdownR, 2);
  assert.equal(s.maxLosingStreak, 2);
  assert.equal(s.profitFactor, 1);
});

test('runBacktest never trades on a flat market and never looks ahead', () => {
  const start = Date.parse('2026-11-02T00:00:00Z');
  const flat = Array.from({ length: 400 }, (_, i) => k(start + i * H, 100, 100.5, 99.5, 100));
  const res = B.runBacktest(flat, { events: [] });
  assert.equal(res.stats.n, 0);
  assert.equal(res.counts.signals, 0);
});
