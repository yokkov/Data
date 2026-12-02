'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../app/engine.js');

const SAFE_TOKEN = Object.freeze({
  symbol: '$SAFE', devPct: 1, top10Pct: 20, bundled: false, lpLocked: true,
  change1hPct: 30, smartWallets: 5,
});

test('createRng is deterministic for a given seed', () => {
  const a = E.createRng(42);
  const b = E.createRng(42);
  const seqA = [a(), a(), a()];
  assert.deepEqual(seqA, [b(), b(), b()]);
  seqA.forEach((v) => assert.ok(v >= 0 && v < 1));
});

test('generateToken returns a frozen token with plausible metrics', () => {
  const t = E.generateToken(E.createRng(7));
  assert.ok(Object.isFrozen(t));
  assert.match(t.symbol, /^\$[A-Z]+$/);
  assert.ok(t.marketCap >= 40_000 && t.marketCap <= 900_000);
  assert.ok(t.top10Pct >= 15 && t.top10Pct <= 42);
});

test('evaluateFilters passes a clean token', () => {
  const res = E.evaluateFilters(SAFE_TOKEN);
  assert.equal(res.passed, true);
  assert.equal(res.checks.length, 6);
});

test('evaluateFilters rejects bundled buys and an unlocked LP', () => {
  const res = E.evaluateFilters({ ...SAFE_TOKEN, bundled: true, lpLocked: false });
  assert.equal(res.passed, false);
  assert.equal(res.checks.filter((c) => !c.ok).length, 2);
});

test('evaluateFilters respects custom thresholds', () => {
  const res = E.evaluateFilters({ ...SAFE_TOKEN, devPct: 8 }, { maxDevPct: 10 });
  assert.equal(res.passed, true);
});

test('simulateTrade rejects a non-positive size', () => {
  assert.throws(() => E.simulateTrade(E.createRng(1), SAFE_TOKEN, 0), RangeError);
});

test('simulateTrade charges fees: pnl equals size*(multiple-1) minus fees', () => {
  const t = E.simulateTrade(E.createRng(3), SAFE_TOKEN, 1);
  const expected = 1 * t.multiple - 1 - E.FEE_RATE;
  assert.ok(Math.abs(t.pnlSol - expected) < 0.002);
});

test('the simulation is realistic: win rate is far from 100% over many trades', () => {
  const rng = E.createRng(2024);
  const trades = Array.from({ length: 2000 }, () => E.simulateTrade(rng, SAFE_TOKEN, 1));
  const winRate = trades.filter((t) => t.pnlSol > 0).length / trades.length;
  assert.ok(winRate > 0.3 && winRate < 0.6, `win rate was ${winRate}`);
});

test('expected value after fees is not positive, even with filters', () => {
  const rng = E.createRng(77);
  const n = 20000;
  let total = 0;
  for (let i = 0; i < n; i += 1) total += E.simulateTrade(rng, SAFE_TOKEN, 1, { passedFilters: true }).pnlSol;
  assert.ok(total / n <= 0, `EV per trade was ${total / n}`);
});

test('applyTrade returns a new state and does not mutate the old one', () => {
  const s0 = E.createState(2, 150);
  const trade = { symbol: '$X', sizeSol: 0.5, multiple: 1.5, pnlSol: 0.25, pnlPct: 50, latencyMs: 300 };
  const s1 = E.applyTrade(s0, trade);
  assert.equal(s0.balanceSol, 2);
  assert.equal(s0.trades.length, 0);
  assert.equal(s1.balanceSol, 2.25);
  assert.deepEqual(s1.equityCurve, [2, 2.25]);
  assert.equal(s1.athSol, 2.25);
});

test('createState validates its inputs', () => {
  assert.throws(() => E.createState(0, 150), RangeError);
  assert.throws(() => E.createState(1, -1), RangeError);
});

test('computeStats summarises wins, losses and ROI', () => {
  let s = E.createState(2, 100);
  s = E.applyTrade(s, { symbol: '$A', sizeSol: 1, multiple: 2, pnlSol: 0.5, pnlPct: 50, latencyMs: 1 });
  s = E.applyTrade(s, { symbol: '$B', sizeSol: 1, multiple: 0.5, pnlSol: -0.5, pnlPct: -50, latencyMs: 1 });
  const st = E.computeStats(s);
  assert.equal(st.tradeCount, 2);
  assert.equal(st.winRate, 0.5);
  assert.equal(st.bestUsd, 50);
  assert.equal(st.worstUsd, -50);
  assert.equal(st.pnlUsd, 0);
  assert.equal(st.roi, 1);
});

test('computeStats on an empty state has no win rate', () => {
  const st = E.computeStats(E.createState(1, 100));
  assert.equal(st.winRate, null);
  assert.equal(st.bestUsd, null);
  assert.equal(st.isAth, false);
});
