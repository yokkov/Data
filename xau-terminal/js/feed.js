/* Simulated M15 feed and paper-trading account (limit orders + positions). Immutable updates. */
(function (root) {
  'use strict';

  const TICKS_PER_CANDLE = 12;
  const BASE_VOL = 1.6; // $ per tick
  const NFP_VOL_MULT = 4;
  const SIM_INTERVAL_MS = 15 * 60 * 1000;
  const ORDER_TTL_MS = 4 * 60 * 60 * 1000;
  const MAX_TRADES = 500;

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /** Random-walk history ending on `anchorPrice`; the last candle opens at the current interval. */
  function generateHistory(anchorPrice, count, seed, nowMs) {
    const rand = rng(seed || 7);
    const lastOpen = Math.floor((nowMs || Date.now()) / SIM_INTERVAL_MS) * SIM_INTERVAL_MS;
    const raw = [];
    let price = 0;
    for (let i = 0; i < count; i++) {
      const drift = Math.sin(i / 37) * 0.6 + 0.15;
      const o = price;
      const c = o + drift + (rand() - 0.5) * 9;
      raw.push({ t: lastOpen - (count - 1 - i) * SIM_INTERVAL_MS, o, h: Math.max(o, c) + rand() * 3.5, l: Math.min(o, c) - rand() * 3.5, c });
      price = c;
    }
    return shiftCandles(raw, anchorPrice - price);
  }

  function shiftCandles(candles, delta) {
    return candles.map((k) => ({ t: k.t, o: k.o + delta, h: k.h + delta, l: k.l + delta, c: k.c + delta }));
  }

  function tick(feed, volMult, rand) {
    const last = feed.candles[feed.candles.length - 1];
    const price = last.c + (rand() - 0.5) * 2 * BASE_VOL * (volMult || 1);
    const updated = Object.assign({}, last, { h: Math.max(last.h, price), l: Math.min(last.l, price), c: price });
    let candles = feed.candles.slice(0, -1).concat([updated]);
    let tickCount = feed.tickCount + 1;
    let closed = false;
    if (tickCount >= TICKS_PER_CANDLE) {
      const t = Number.isFinite(last.t) ? last.t + SIM_INTERVAL_MS : undefined;
      candles = candles.slice(1).concat([{ t, o: price, h: price, l: price, c: price }]);
      tickCount = 0;
      closed = true;
    }
    return { candles, tickCount, closed };
  }

  // ---------- Paper account ----------

  function newAccount(equity) {
    return { start: equity, equity, peak: equity, maxDD: 0, trades: [], position: null, order: null };
  }

  /** Restore an account saved earlier; returns null when the shape is not usable. */
  function restoreAccount(data) {
    if (!data || typeof data !== 'object') return null;
    const nums = ['start', 'equity', 'peak', 'maxDD'];
    if (!nums.every((k) => Number.isFinite(data[k]))) return null;
    return {
      start: data.start,
      equity: data.equity,
      peak: data.peak,
      maxDD: data.maxDD,
      trades: Array.isArray(data.trades) ? data.trades.slice(-MAX_TRADES) : [],
      position: data.position && typeof data.position === 'object' ? data.position : null,
      order: data.order && typeof data.order === 'object' ? data.order : null,
    };
  }

  /** Place a limit order inside the setup's entry zone. */
  function placeOrder(account, levels, lots, nowMs) {
    if (account.position || account.order || !levels || !(lots > 0)) return account;
    return Object.assign({}, account, {
      order: {
        direction: levels.direction,
        zone: levels.entryZone.slice(),
        stopLoss: levels.stopLoss,
        tp1: levels.tp1,
        tp2: levels.tp2,
        lots,
        placedAt: nowMs,
        expiresAt: nowMs + ORDER_TTL_MS,
      },
    });
  }

  function cancelOrder(account, reason) {
    if (!account.order) return { account, event: null };
    return { account: Object.assign({}, account, { order: null }), event: { type: 'CANCEL', reason, order: account.order } };
  }

  /**
   * Evaluate a pending order. ctx = { status, direction } of the current setup.
   * Fill when price trades at or through the zone (long: ≤ zone top, short: ≥ zone bottom),
   * at the better of price and the zone edge. Cancel on expiry, stop touched first,
   * macro NO_TRADE or a setup flipping direction.
   */
  function evaluateOrder(account, price, nowMs, ctx) {
    const o = account.order;
    if (!o || account.position) return { account, event: null };
    const long = o.direction === 'LONG';
    if (nowMs >= o.expiresAt) return cancelOrder(account, 'EXPIRÉ');
    if (long ? price <= o.stopLoss : price >= o.stopLoss) return cancelOrder(account, 'INVALIDÉ (SL touché avant exécution)');
    if (ctx && ctx.status === 'NO_TRADE') return cancelOrder(account, 'VERROU MACRO');
    if (ctx && ctx.direction && ctx.direction !== o.direction) return cancelOrder(account, 'BIAIS INVERSÉ');
    const filled = long ? price <= o.zone[1] : price >= o.zone[0];
    if (!filled) return { account, event: null };
    const fill = long ? Math.min(price, o.zone[1]) : Math.max(price, o.zone[0]);
    const position = {
      direction: o.direction, entry: fill, stopLoss: o.stopLoss, tp1: o.tp1, tp2: o.tp2,
      lots: o.lots, tp1Hit: false, openedAt: nowMs,
    };
    return { account: Object.assign({}, account, { order: null, position }), event: { type: 'FILL', price: fill } };
  }

  function closeWith(account, exit, reason, ozPerLot, nowMs) {
    const p = account.position;
    const dir = p.direction === 'LONG' ? 1 : -1;
    const pnl = (exit - p.entry) * dir * p.lots * ozPerLot;
    const equity = account.equity + pnl;
    const peak = Math.max(account.peak, equity);
    const dd = peak > 0 ? (peak - equity) / peak : 0;
    const trade = {
      direction: p.direction, entry: p.entry, exit, lots: p.lots, pnl, reason,
      openedAt: p.openedAt || null, closedAt: nowMs || null,
    };
    return {
      account: Object.assign({}, account, {
        equity,
        peak,
        maxDD: Math.max(account.maxDD, dd),
        trades: account.trades.concat([trade]).slice(-MAX_TRADES),
        position: null,
      }),
      event: { type: 'CLOSE', reason, pnl, exit },
    };
  }

  /** Evaluate the open position against the latest price. Returns { account, event|null }. */
  function evaluatePosition(account, price, ozPerLot, nowMs) {
    const p = account.position;
    if (!p) return { account, event: null };
    const long = p.direction === 'LONG';
    const hit = (lvl) => (long ? price >= lvl : price <= lvl);
    const stopped = long ? price <= p.stopLoss : price >= p.stopLoss;
    if (stopped) return closeWith(account, p.stopLoss, p.tp1Hit ? 'BREAKEVEN' : 'SL', ozPerLot, nowMs);
    if (hit(p.tp2)) return closeWith(account, p.tp2, 'TP2', ozPerLot, nowMs);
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

  function csvCell(v) {
    if (v === null || v === undefined) return '';
    const s = String(v);
    // Neutralise spreadsheet formulas and quote when needed.
    const safe = /^[=+\-@]/.test(s) && !/^-?\d/.test(s) ? "'" + s : s;
    return /[",;\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
  }

  function tradesToCsv(trades) {
    const iso = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString() : '');
    const header = ['ouverture_utc', 'cloture_utc', 'sens', 'lots', 'entree', 'sortie', 'motif', 'pnl_usd'];
    const rows = trades.map((t) => [iso(t.openedAt), iso(t.closedAt), t.direction, t.lots,
      Number(t.entry).toFixed(2), Number(t.exit).toFixed(2), t.reason, Number(t.pnl).toFixed(2)]);
    return [header].concat(rows).map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
  }

  const api = {
    TICKS_PER_CANDLE, NFP_VOL_MULT, SIM_INTERVAL_MS, ORDER_TTL_MS, MAX_TRADES,
    rng, generateHistory, shiftCandles, tick,
    newAccount, restoreAccount, placeOrder, cancelOrder, evaluateOrder, evaluatePosition, accountStats, tradesToCsv,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauFeed = api;
})(typeof window !== 'undefined' ? window : globalThis);
