'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../js/feed.js');

const levels = { direction: 'LONG', entryZone: [4448, 4452], stopLoss: 4440, tp1: 4465, tp2: 4480 };
// Open a position by placing a limit order and filling it at `price` (inside the zone).
const openAt = (price) => F.evaluateOrder(F.placeOrder(F.newAccount(10000), levels, 0.1, 0), price, 1, null).account;

test('generateHistory anchors last close on the reference price', () => {
  const c = F.generateHistory(4455, 50, 3);
  assert.equal(c.length, 50);
  assert.ok(Math.abs(c[c.length - 1].c - 4455) < 1e-9);
});

test('tick closes a candle after TICKS_PER_CANDLE ticks without growing history', () => {
  let feed = { candles: F.generateHistory(4455, 30, 1), tickCount: 0 };
  const rand = F.rng(5);
  let closed = 0;
  for (let i = 0; i < F.TICKS_PER_CANDLE; i++) {
    const n = F.tick(feed, 1, rand);
    if (n.closed) closed++;
    feed = { candles: n.candles, tickCount: n.tickCount };
  }
  assert.equal(closed, 1);
  assert.equal(feed.candles.length, 30);
});

test('long position hits TP1 (SL to BE) then TP2 for a profit', () => {
  let acc = openAt(4450);
  let r = F.evaluatePosition(acc, 4466, 100);
  assert.equal(r.event.type, 'TP1');
  assert.equal(r.account.position.stopLoss, 4450);
  r = F.evaluatePosition(r.account, 4481, 100);
  assert.equal(r.event.reason, 'TP2');
  assert.equal(r.account.trades[0].pnl, 300);
  assert.equal(F.accountStats(r.account).winRate, 1);
});

test('stop loss records loss and drawdown without mutating the input', () => {
  const acc = openAt(4450);
  const r = F.evaluatePosition(acc, 4439, 100);
  assert.equal(r.event.reason, 'SL');
  assert.equal(r.account.equity, 9900);
  assert.ok(Math.abs(r.account.maxDD - 0.01) < 1e-12);
  assert.ok(acc.position, 'original account untouched');
});

test('placeOrder refuses a new order while a position is open', () => {
  const acc = openAt(4450);
  assert.ok(acc.position);
  assert.equal(F.placeOrder(acc, levels, 0.1, 2), acc);
});

// ---------- Limit orders, persistence, CSV ----------
const setupLevels = { direction: 'LONG', entryZone: [4448, 4452], entry: 4450, stopLoss: 4440, tp1: 4465, tp2: 4480 };
const T0 = Date.parse('2026-12-02T10:00:00Z');

test('history candles carry 15-minute timestamps ending at the current interval', () => {
  const c = F.generateHistory(3665, 10, 1, T0 + 5 * 60000);
  assert.equal(c[9].t, T0);
  assert.equal(c[8].t, T0 - F.SIM_INTERVAL_MS);
});

test('limit order waits above the zone, then fills at the zone top', () => {
  const acc = F.placeOrder(F.newAccount(10000), setupLevels, 0.1, T0);
  assert.equal(F.evaluateOrder(acc, 4458, T0 + 1000, { status: 'SETUP_VALIDATED', direction: 'LONG' }).event, null);
  const r = F.evaluateOrder(acc, 4451, T0 + 2000, { status: 'WAIT', direction: 'LONG' });
  assert.equal(r.event.type, 'FILL');
  assert.equal(r.account.position.entry, 4451);
  assert.equal(r.account.order, null);
  const gap = F.evaluateOrder(acc, 4445, T0 + 2000, null);
  assert.equal(gap.account.position.entry, 4445, 'fills at the better price below the zone');
});

test('limit order cancels on expiry, stop first, macro lock and bias flip', () => {
  const acc = F.placeOrder(F.newAccount(10000), setupLevels, 0.1, T0);
  assert.equal(F.evaluateOrder(acc, 4460, T0 + F.ORDER_TTL_MS, null).event.reason, 'EXPIRÉ');
  assert.match(F.evaluateOrder(acc, 4439, T0 + 1, null).event.reason, /INVALIDÉ/);
  assert.equal(F.evaluateOrder(acc, 4460, T0 + 1, { status: 'NO_TRADE' }).event.reason, 'VERROU MACRO');
  assert.equal(F.evaluateOrder(acc, 4460, T0 + 1, { status: 'WAIT', direction: 'SHORT' }).event.reason, 'BIAIS INVERSÉ');
});

test('closed trades keep open/close timestamps', () => {
  let acc = F.evaluateOrder(F.placeOrder(F.newAccount(10000), setupLevels, 0.1, T0), 4450, T0 + 1, null).account;
  acc = F.evaluatePosition(acc, 4439, 100, T0 + 3600000).account;
  assert.equal(acc.trades[0].openedAt, T0 + 1);
  assert.equal(acc.trades[0].closedAt, T0 + 3600000);
});

test('restoreAccount accepts saved data and rejects garbage', () => {
  const saved = JSON.parse(JSON.stringify(F.placeOrder(F.newAccount(5000), setupLevels, 0.1, T0)));
  const r = F.restoreAccount(saved);
  assert.equal(r.equity, 5000);
  assert.equal(r.order.direction, 'LONG');
  assert.equal(F.restoreAccount({ equity: 'x' }), null);
  assert.equal(F.restoreAccount(null), null);
});

test('tradesToCsv writes a header and neutralises formula-like text', () => {
  const csv = F.tradesToCsv([{ openedAt: T0, closedAt: T0 + 60000, direction: 'LONG', lots: 0.1, entry: 4450, exit: 4480, reason: '=HYPERLINK("x")', pnl: 300 }]);
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'ouverture_utc,cloture_utc,sens,lots,entree,sortie,motif,pnl_usd');
  assert.match(lines[1], /^2026-12-02T10:00:00.000Z,2026-12-02T10:01:00.000Z,LONG,0.1,4450.00,4480.00,"'=HYPERLINK\(""x""\)",300.00$/);
});
