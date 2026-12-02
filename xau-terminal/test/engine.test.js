'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');

const NFP = { id: 'nfp', name: 'NFP', time: '2026-12-04T13:30:00Z', impact: 'HIGH' };
const at = (iso) => new Date(iso);

test('sessions: London+NY overlap at 13:00 UTC on a weekday', () => {
  const ids = E.activeSessions(at('2026-12-02T13:00:00Z')).map((s) => s.id);
  assert.deepEqual(ids, ['LONDON', 'NEW_YORK']);
});

test('sessions: Asia wraps midnight', () => {
  const ids = E.activeSessions(at('2026-12-02T02:00:00Z')).map((s) => s.id);
  assert.deepEqual(ids, ['ASIA']);
});

test('sessions: market closed on Saturday', () => {
  assert.equal(E.sessionLabel(at('2026-12-05T12:00:00Z')), 'MARCHÉ FERMÉ');
});

test('radar: CLEAR more than 24h before NFP', () => {
  const r = E.radarStatus(at('2026-12-02T12:00:00Z'), [NFP]);
  assert.equal(r.phase, 'CLEAR');
  assert.equal(r.event.id, 'nfp');
});

test('radar: PRE_ALERT within 24h of NFP', () => {
  assert.equal(E.radarStatus(at('2026-12-03T20:00:00Z'), [NFP]).phase, 'PRE_ALERT');
});

test('radar: LOCK from T-30m to T+15m', () => {
  assert.equal(E.radarStatus(at('2026-12-04T13:05:00Z'), [NFP]).phase, 'LOCK');
  assert.equal(E.radarStatus(at('2026-12-04T13:44:00Z'), [NFP]).phase, 'LOCK');
});

test('radar: POST window after lock, then CLEAR', () => {
  assert.equal(E.radarStatus(at('2026-12-04T13:50:00Z'), [NFP]).phase, 'POST');
  assert.equal(E.radarStatus(at('2026-12-04T15:00:00Z'), [NFP]).phase, 'CLEAR');
});

test('radar: ignores non-high-impact events', () => {
  const low = { id: 'x', time: '2026-12-02T12:10:00Z', impact: 'LOW' };
  assert.equal(E.radarStatus(at('2026-12-02T12:00:00Z'), [low]).phase, 'CLEAR');
});

test('surprise: stronger-than-consensus NFP is bearish for gold', () => {
  assert.deepEqual(E.surprise({ actual: 200, consensus: 120 }), { diff: 80, goldImpact: 'BAISSIER' });
  assert.equal(E.surprise({ actual: null, consensus: 120 }), null);
});

test('formatCountdown renders days and sign', () => {
  assert.equal(E.formatCountdown(90061000), 'T-1j 01:01:01');
  assert.equal(E.formatCountdown(-61000), 'T+00:01:01');
});

test('ema of constant series is constant', () => {
  assert.deepEqual(E.ema([5, 5, 5], 2), [5, 5, 5]);
});

test('rsi is 100 for strictly rising closes and null when too short', () => {
  const rising = Array.from({ length: 20 }, (_, i) => 100 + i);
  assert.equal(E.rsi(rising, 14), 100);
  assert.equal(E.rsi([1, 2], 14), null);
});

test('atr equals constant range on flat candles', () => {
  const candles = Array.from({ length: 20 }, () => ({ o: 10, h: 11, l: 9, c: 10 }));
  assert.equal(E.atr(candles, 14), 2);
});

const bull = { price: 4460, ema20: 4450, ema50: 4430, rsi: 58, atr: 8 };
const london = [E.SESSIONS[1]];
const clear = { phase: 'CLEAR' };

test('buildSetup: bullish structure gives LONG with ordered levels', () => {
  const s = E.buildSetup(bull, clear, london);
  assert.equal(s.status, 'SETUP_VALIDATED');
  assert.equal(s.levels.direction, 'LONG');
  assert.deepEqual(s.levels.entryZone, [4448, 4452]);
  assert.equal(s.levels.stopLoss, 4440);
  assert.equal(s.levels.tp1, 4465);
  assert.equal(s.levels.tp2, 4480);
});

test('buildSetup: bearish structure gives SHORT', () => {
  const s = E.buildSetup({ price: 4400, ema20: 4410, ema50: 4430, rsi: 40, atr: 8 }, clear, london);
  assert.equal(s.levels.direction, 'SHORT');
  assert.ok(s.levels.stopLoss > s.levels.entry && s.levels.tp2 < s.levels.tp1);
});

test('buildSetup: macro LOCK forces NO_TRADE', () => {
  assert.equal(E.buildSetup(bull, { phase: 'LOCK' }, london).status, 'NO_TRADE');
});

test('buildSetup: Asia-only session keeps status WAIT', () => {
  assert.equal(E.buildSetup(bull, clear, [E.SESSIONS[0]]).status, 'WAIT');
});

test('buildSetup: missing fields reported', () => {
  const s = E.buildSetup({ price: 4400 }, clear, london);
  assert.equal(s.status, 'INSUFFICIENT_DATA');
  assert.deepEqual(s.missing, ['ema20', 'ema50', 'rsi', 'atr']);
});

test('positionSize: 1% of 10k with $10 stop = 0.1 lot', () => {
  assert.deepEqual(E.positionSize(10000, 1, 4450, 4440), { riskAmount: 100, lots: 0.1 });
  assert.equal(E.positionSize(10000, 1, 4450, 4450), null);
});

test('parseTradingViewPayload: accepts XAUUSD and close alias', () => {
  const r = E.parseTradingViewPayload('{"symbol":"OANDA:XAUUSD","close":"4455.2","rsi":61}');
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { price: 4455.2, rsi: 61 });
});

test('parseTradingViewPayload: rejects other symbols and bad input', () => {
  assert.equal(E.parseTradingViewPayload('{"symbol":"BTCUSD","price":1}').ok, false);
  assert.equal(E.parseTradingViewPayload('not json').ok, false);
  assert.equal(E.parseTradingViewPayload('{"rsi":150}').ok, false);
  assert.equal(E.parseTradingViewPayload('{"foo":1}').ok, false);
});
