'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { scan } = require('../scripts/scan.js');

const H = 3600 * 1000;

// Steady uptrend, Mon 2026-11-23 00:00 UTC onward, small pullback at the end.
function uptrend(hours) {
  const start = Date.parse('2026-11-23T00:00:00Z');
  return Array.from({ length: hours }, (_, i) => {
    const base = 3500 + i * 0.6 + Math.sin(i / 3) * 2;
    return { t: start + i * H, o: base - 0.3, h: base + 2, l: base - 2, c: base };
  });
}

test('no notification on a closed market (Saturday)', () => {
  const candles = uptrend(24 * 12);
  const now = new Date('2026-12-05T12:00:00Z');
  const r = scan({ price: 3665, updatedAt: now.getTime() }, candles, now);
  assert.equal(r.notify, false);
  assert.equal(r.message, 'Marché fermé.');
});

test('NFP lock window always notifies', () => {
  const candles = uptrend(24 * 11 + 13);
  const now = new Date('2026-12-04T13:20:00Z');
  const r = scan({ price: 3665, updatedAt: now.getTime() }, candles, now);
  assert.equal(r.notify, true);
  assert.equal(r.radar.phase, 'LOCK');
  assert.match(r.message, /NFP_LOCK/);
  assert.equal(r.setup.status, 'NO_TRADE');
});

test('stale spot price never notifies', () => {
  const candles = uptrend(24 * 11 + 13);
  const now = new Date('2026-12-04T13:20:00Z');
  const r = scan({ price: 3665, updatedAt: now.getTime() - 2 * H }, candles, now);
  assert.equal(r.notify, false);
  assert.match(r.message, /trop ancien/);
});

test('output carries levels, liquidity and a readable title', () => {
  const candles = uptrend(24 * 9 + 14);
  const now = new Date('2026-12-02T14:10:00Z');
  const r = scan({ price: 3665, updatedAt: now.getTime() }, candles, now);
  assert.equal(r.setup.bias, 'HAUSSIER');
  assert.ok(r.liquidity.some((l) => l.id === 'PDH'));
  assert.ok(r.liquidity.some((l) => l.id === 'PWH'));
  assert.match(r.title, /^XAU\/USD 3665\.00 — /);
});

test('a setup already valid one H1 candle earlier is reported as still valid, not re-notified', () => {
  // Gentle oscillating uptrend: RSI stays below 70, so the setup is valid on both candles.
  const start = Date.parse('2026-11-23T00:00:00Z');
  const candles = Array.from({ length: 24 * 9 + 14 }, (_, i) => {
    const base = 3500 + i * 0.15 + Math.sin(i / 2) * 4;
    return { t: start + i * H, o: base - 0.3, h: base + 2, l: base - 2, c: base };
  });
  const now = new Date('2026-12-02T14:10:00Z');
  const r = scan({ price: candles[candles.length - 1].c, updatedAt: now.getTime() }, candles, now);
  assert.equal(r.setup.status, 'SETUP_VALIDATED');
  assert.equal(r.setup.isNew, false);
  assert.doesNotMatch(r.message, /✅/);
});

test('holes in the candle history suppress setup alerts and say why', () => {
  const start = Date.parse('2026-11-23T00:00:00Z');
  const full = Array.from({ length: 24 * 9 + 14 }, (_, i) => {
    const base = 3500 + i * 0.15 + Math.sin(i / 2) * 4;
    return { t: start + i * H, o: base - 0.3, h: base + 2, l: base - 2, c: base };
  });
  // Drop 8 hourly candles from yesterday (like the old Gemini feed did).
  const cut = Date.parse('2026-12-01T08:00:00Z');
  const candles = full.filter((c) => c.t < cut || c.t >= cut + 8 * H);
  const now = new Date('2026-12-02T14:10:00Z');
  const r = scan({ price: candles[candles.length - 1].c, updatedAt: now.getTime() }, candles, now);
  assert.equal(r.data.ok, false);
  assert.equal(r.data.missingCandles72h, 8);
  assert.doesNotMatch(r.message, /✅/);
  assert.match(r.message, /Bougies incomplètes/);
});
