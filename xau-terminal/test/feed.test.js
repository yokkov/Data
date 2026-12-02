'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../js/feed.js');

const levels = { direction: 'LONG', stopLoss: 4440, tp1: 4465, tp2: 4480 };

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
  let acc = F.openPosition(F.newAccount(10000), levels, 4450, 0.1);
  let r = F.evaluatePosition(acc, 4466, 100);
  assert.equal(r.event.type, 'TP1');
  assert.equal(r.account.position.stopLoss, 4450);
  r = F.evaluatePosition(r.account, 4481, 100);
  assert.equal(r.event.reason, 'TP2');
  assert.equal(r.account.trades[0].pnl, 300);
  assert.equal(F.accountStats(r.account).winRate, 1);
});

test('stop loss records loss and drawdown without mutating the input', () => {
  const acc = F.openPosition(F.newAccount(10000), levels, 4450, 0.1);
  const r = F.evaluatePosition(acc, 4439, 100);
  assert.equal(r.event.reason, 'SL');
  assert.equal(r.account.equity, 9900);
  assert.ok(Math.abs(r.account.maxDD - 0.01) < 1e-12);
  assert.ok(acc.position, 'original account untouched');
});

test('openPosition refuses a second position', () => {
  const acc = F.openPosition(F.newAccount(10000), levels, 4450, 0.1);
  assert.equal(F.openPosition(acc, levels, 4451, 0.1), acc);
});
