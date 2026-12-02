/* Simulated M15 feed and paper-trading account. Immutable updates. */
(function (root) {
  'use strict';

  const TICKS_PER_CANDLE = 12;
  const BASE_VOL = 1.6; // $ per tick, std-ish
  const NFP_VOL_MULT = 4;

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function generateHistory(anchorPrice, count, seed) {
    const rand = rng(seed || 7);
    const raw = [];
    let price = 0;
    for (let i = 0; i < count; i++) {
      const drift = Math.sin(i / 37) * 0.6 + 0.15;
      const o = price;
      const c = o + drift + (rand() - 0.5) * 9;
      const h = Math.max(o, c) + rand() * 3.5;
      const l = Math.min(o, c) - rand() * 3.5;
      raw.push({ o, h, l, c });
      price = c;
    }
    const shift = anchorPrice - price;
    return raw.map((k) => ({ o: k.o + shift, h: k.h + shift, l: k.l + shift, c: k.c + shift }));
  }

  function shiftCandles(candles, delta) {
    return candles.map((k) => ({ o: k.o + delta, h: k.h + delta, l: k.l + delta, c: k.c + delta }));
  }

  function tick(feed, volMult, rand) {
    const last = feed.candles[feed.candles.length - 1];
    const move = (rand() - 0.5) * 2 * BASE_VOL * (volMult || 1);
    const price = last.c + move;
    const updated = { o: last.o, h: Math.max(last.h, price), l: Math.min(last.l, price), c: price };
    let candles = feed.candles.slice(0, -1).concat([updated]);
    let tickCount = feed.tickCount + 1;
    let closed = false;
    if (tickCount >= TICKS_PER_CANDLE) {
      candles = candles.slice(1).concat([{ o: price, h: price, l: price, c: price }]);
      tickCount = 0;
      closed = true;
    }
    return { candles, tickCount, closed };
  }

  // ---------- Paper account ----------

  function newAccount(equity) {
    return { start: equity, equity, peak: equity, maxDD: 0, trades: [], position: null };
  }

  function openPosition(account, levels, price, lots) {
    if (account.position || !levels || !(lots > 0)) return account;
    return Object.assign({}, account, {
      position: {
        direction: levels.direction,
        entry: price,
        stopLoss: levels.stopLoss,
        tp1: levels.tp1,
        tp2: levels.tp2,
        lots,
        tp1Hit: false,
      },
    });
  }

  function closeWith(account, exit, reason, ozPerLot) {
    const p = account.position;
    const dir = p.direction === 'LONG' ? 1 : -1;
    const pnl = (exit - p.entry) * dir * p.lots * ozPerLot;
    const equity = account.equity + pnl;
    const peak = Math.max(account.peak, equity);
    const dd = peak > 0 ? (peak - equity) / peak : 0;
    return {
      account: Object.assign({}, account, {
        equity,
        peak,
        maxDD: Math.max(account.maxDD, dd),
        trades: account.trades.concat([{ direction: p.direction, entry: p.entry, exit, pnl, reason }]),
        position: null,
      }),
      event: { type: 'CLOSE', reason, pnl, exit },
    };
  }

  /** Evaluate the open position against the latest price. Returns { account, event|null }. */
  function evaluatePosition(account, price, ozPerLot) {
    const p = account.position;
    if (!p) return { account, event: null };
    const long = p.direction === 'LONG';
    const hit = (lvl) => (long ? price >= lvl : price <= lvl);
    const stopped = long ? price <= p.stopLoss : price >= p.stopLoss;
    if (stopped) return closeWith(account, p.stopLoss, p.tp1Hit ? 'BREAKEVEN' : 'SL', ozPerLot);
    if (hit(p.tp2)) return closeWith(account, p.tp2, 'TP2', ozPerLot);
    if (!p.tp1Hit && hit(p.tp1)) {
      const moved = Object.assign({}, p, { tp1Hit: true, stopLoss: p.entry });
      return { account: Object.assign({}, account, { position: moved }), event: { type: 'TP1' } };
    }
    return { account, event: null };
  }

  function accountStats(account) {
    const n = account.trades.length;
    const wins = account.trades.filter((t) => t.pnl > 0).length;
    return {
      equity: account.equity,
      pnl: account.equity - account.start,
      winRate: n ? wins / n : null,
      maxDD: account.maxDD,
      trades: n,
    };
  }

  const api = {
    TICKS_PER_CANDLE, NFP_VOL_MULT, rng, generateHistory, shiftCandles, tick,
    newAccount, openPosition, evaluatePosition, accountStats,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauFeed = api;
})(typeof window !== 'undefined' ? window : globalThis);
