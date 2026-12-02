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

// ---------- Liquidity ----------
const H = 3600 * 1000;
function hourly(fromIso, hours, fn) {
  const start = Date.parse(fromIso);
  return Array.from({ length: hours }, (_, i) => {
    const t = start + i * H;
    const base = fn(t);
    return { t, o: base, h: base + 1, l: base - 1, c: base };
  });
}

test('liquidityLevels: previous day, Asia range and previous week', () => {
  // Mon 2026-11-23 → Wed 2026-12-02 12:00 UTC, price = day-of-month * 10
  const candles = hourly('2026-11-23T00:00:00Z', 9 * 24 + 12, (t) => new Date(t).getUTCDate() * 10);
  const now = Date.parse('2026-12-02T12:30:00Z');
  const byId = Object.fromEntries(E.liquidityLevels(candles, now).map((l) => [l.id, l]));
  assert.equal(byId.PDH.price, 11);          // Dec 1 → 10 + 1
  assert.equal(byId.PDL.price, 9);
  assert.equal(byId.ASH.price, 21);          // 23:00 Dec 1 (10) .. 07:00 Dec 2 (20) → high 21
  assert.equal(byId.ASL.price, 9);
  assert.equal(byId.ASH.partial, false);
  assert.equal(byId.PWH.price, 291);         // Nov 23–29 → 29*10 + 1 (Nov 30 is this week)
  assert.equal(byId.PWL.price, 229);
});

test('liquidityLevels: Monday previous day skips the weekend', () => {
  const candles = hourly('2026-11-27T00:00:00Z', 4 * 24, (t) => new Date(t).getUTCDate());
  const byId = Object.fromEntries(E.liquidityLevels(candles, Date.parse('2026-11-30T10:00:00Z')).map((l) => [l.id, l]));
  assert.equal(byId.PDH.price, 28);          // Friday Nov 27 → 27 + 1
});

test('liquidityLevels: Asia range flagged partial before 08:00 UTC', () => {
  const candles = hourly('2026-12-01T00:00:00Z', 30, () => 100);
  const lv = E.liquidityLevels(candles, Date.parse('2026-12-02T05:00:00Z')).find((l) => l.id === 'ASH');
  assert.equal(lv.partial, true);
});

test('detectSweeps: wick above PDH closing back below is bearish', () => {
  const levels = [{ id: 'PDH', label: 'Plus haut veille', price: 100, partial: false }, { id: 'PDL', label: 'Plus bas veille', price: 90, partial: false }];
  const candles = [{ t: 1, o: 95, h: 96, l: 94, c: 95 }, { t: 2, o: 98, h: 101.5, l: 97, c: 99 }];
  const s = E.detectSweeps(candles, levels, 2);
  assert.equal(s.length, 1);
  assert.equal(s[0].id, 'PDH');
  assert.equal(s[0].reading, 'BAISSIER');
});

test('detectSweeps: a close beyond the level is a breakout, not a sweep', () => {
  const levels = [{ id: 'PDH', label: 'x', price: 100, partial: false }];
  assert.equal(E.detectSweeps([{ t: 1, o: 99, h: 103, l: 98, c: 102 }], levels, 1).length, 0);
});

test('countGaps counts missing hourly slots in the recent window', () => {
  const E = require('../js/engine.js');
  const H = 3600 * 1000;
  const t0 = Date.parse('2026-12-01T00:00:00Z');
  const candles = [0, 1, 2, 6, 7].map((k) => ({ t: t0 + k * H, o: 1, h: 1, l: 1, c: 1 }));
  assert.equal(E.countGaps(candles, 72 * H).missing, 3);
});

test('previous-day liquidity is dropped when that day is mostly missing', () => {
  const E = require('../js/engine.js');
  const H = 3600 * 1000;
  const t0 = Date.parse('2026-11-30T00:00:00Z'); // Monday
  const candles = [];
  for (let i = 0; i < 24 * 2 + 10; i++) {
    const t = t0 + i * H;
    const onTuesday = t >= t0 + 24 * H && t < t0 + 48 * H;
    if (onTuesday && i % 24 > 4) continue; // Tuesday keeps only 5 of 24 candles
    candles.push({ t, o: 100, h: 101, l: 99, c: 100 });
  }
  const lv = E.liquidityLevels(candles, Date.parse('2026-12-02T10:00:00Z'));
  assert.ok(!lv.some((l) => l.id === 'PDH'));
});

test('setup is not validated when the candle history has holes', () => {
  const H = 3600 * 1000;
  const t0 = Date.parse('2026-11-30T00:00:00Z');
  const all = Array.from({ length: 80 }, (_, i) => {
    const base = 3500 + i * 0.15 + Math.sin(i / 2) * 4;
    return { t: t0 + i * H, o: base - 0.3, h: base + 2, l: base - 2, c: base };
  });
  const holed = all.filter((c, i) => i < 40 || i >= 48);
  const m = E.snapshotFromCandles(holed);
  assert.equal(m.missingCandles, 8);
  const radar = { phase: 'CLEAR' };
  const sessions = [{ id: 'LONDON' }];
  const s = E.buildSetup(m, radar, sessions);
  assert.notEqual(s.status, 'SETUP_VALIDATED');
  assert.equal(s.checklist.find((c) => c.id === 'data').ok, false);
});
