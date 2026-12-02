/*
 * Candle-by-candle backtest of the terminal's exact setup rules (engine.buildSetup) with the
 * paper-account execution rules (feed.evaluateOrder / evaluatePosition), replayed on closed H1 candles.
 *
 * No look-ahead: a setup is computed at the close of candle i and its limit order works from candle i+1.
 * Inside a candle the path is unknown, so ambiguous cases are resolved against the trade:
 *   - a candle that reaches the zone and the stop fills then stops out (-1 R);
 *   - a candle that reaches TP1 and comes back to entry closes at breakeven;
 *   - a fill and a target in the same candle do not count the target.
 * Gaps: an open beyond the stop exits at the open (worse than the stop).
 */
(function (root) {
  'use strict';

  const E = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.XauEngine;

  const HOUR_MS = 3600 * 1000;
  const DEFAULTS = Object.freeze({
    window: 300,          // candles fed to the indicators (EMA50 is settled well before 300)
    expiryMs: 4 * HOUR_MS, // same as the paper account
    costPerOz: 0.4,       // spread + slippage per round trip, in $ per oz
    riskPct: 1,           // for the compounded equity figure only
  });

  function setupAt(candles, i, opts) {
    const closeMs = candles[i].t + HOUR_MS;
    const now = new Date(closeMs);
    const slice = candles.slice(Math.max(0, i - opts.window + 1), i + 1);
    const radar = E.radarStatus(now, opts.events);
    const sessions = E.isWeekendClosed(now) ? [] : E.activeSessions(now);
    return { closeMs, setup: E.buildSetup(E.snapshotFromCandles(slice), radar, sessions), session: E.sessionLabel(now) };
  }

  function rMultiple(trade, cost) {
    const dir = trade.direction === 'LONG' ? 1 : -1;
    return ((trade.exit - trade.entry) * dir - cost) / trade.risk;
  }

  /** One candle against a working order → { order|null, position|null, cancel|null }. */
  function stepOrder(order, k) {
    const long = order.direction === 'LONG';
    if (k.t >= order.expiresAt) return { cancel: 'EXPIRÉ' };
    if (long ? k.o <= order.stopLoss : k.o >= order.stopLoss) return { cancel: 'INVALIDÉ' };
    const reached = long ? k.l <= order.zone[1] : k.h >= order.zone[0];
    if (!reached) return { order };
    const entry = long ? Math.min(k.o, order.zone[1]) : Math.max(k.o, order.zone[0]);
    const position = Object.assign({}, order, { entry, risk: Math.abs(entry - order.stopLoss), stop: order.stopLoss, tp1Hit: false, openedAt: k.t });
    const stopped = long ? k.l <= order.stopLoss : k.h >= order.stopLoss;
    return stopped ? { closed: Object.assign(position, { exit: order.stopLoss, reason: 'SL', closedAt: k.t }) } : { position };
  }

  /** One candle against an open position → { position } or { closed }. */
  function stepPosition(p, k) {
    const long = p.direction === 'LONG';
    const close = (exit, reason) => ({ closed: Object.assign({}, p, { exit, reason, closedAt: k.t }) });
    if (long ? k.o <= p.stop : k.o >= p.stop) return close(k.o, p.tp1Hit ? 'BREAKEVEN' : 'SL');
    if (long ? k.l <= p.stop : k.h >= p.stop) return close(p.stop, p.tp1Hit ? 'BREAKEVEN' : 'SL');
    if (long ? k.h >= p.tp2 : k.l <= p.tp2) return close(p.tp2, 'TP2');
    if (!p.tp1Hit && (long ? k.h >= p.tp1 : k.l <= p.tp1)) {
      const moved = Object.assign({}, p, { tp1Hit: true, stop: p.entry });
      return (long ? k.l <= p.entry : k.h >= p.entry) ? close(p.entry, 'BREAKEVEN') : { position: moved };
    }
    return { position: p };
  }

  /**
   * Replay the rules. candles: oldest-first contiguous {t,o,h,l,c} (t = open time, ms).
   * opts: events (calendar, default none), window, expiryMs, costPerOz, riskPct,
   *       accept(signal) → boolean (optional extra filter, e.g. a macro condition).
   */
  function runBacktest(candles, options) {
    const opts = Object.assign({}, DEFAULTS, { events: [] }, options || {});
    const trades = [];
    const counts = { signals: 0, filtered: 0, fills: 0, cancels: {} };
    let order = null;
    let position = null;
    let prev = null;

    for (let i = 0; i < candles.length; i++) {
      const k = candles[i];
      if (position) {
        const r = stepPosition(position, k);
        position = r.position || null;
        if (r.closed) trades.push(r.closed);
      } else if (order) {
        const r = stepOrder(order, k);
        order = r.order || null;
        if (r.cancel) counts.cancels[r.cancel] = (counts.cancels[r.cancel] || 0) + 1;
        if (r.position || r.closed) counts.fills++;
        position = r.position || null;
        if (r.closed) trades.push(r.closed);
      }
      if (i < 60) continue;

      const now = setupAt(candles, i, opts);
      const s = now.setup;
      if (order) {
        const flipped = s.levels && s.levels.direction !== order.direction;
        const cancel = s.status === 'NO_TRADE' ? 'VERROU MACRO' : flipped ? 'BIAIS INVERSÉ' : null;
        if (cancel) {
          counts.cancels[cancel] = (counts.cancels[cancel] || 0) + 1;
          order = null;
        }
      }
      const isNew = s.status === 'SETUP_VALIDATED' &&
        !(prev && prev.status === 'SETUP_VALIDATED' && prev.levels.direction === s.levels.direction);
      prev = s;
      if (!isNew || order || position) continue;
      counts.signals++;
      const signal = { time: now.closeMs, bias: s.bias, levels: s.levels, session: now.session };
      if (opts.accept && !opts.accept(signal)) {
        counts.filtered++;
        continue;
      }
      const lv = s.levels;
      order = {
        direction: lv.direction, zone: lv.entryZone, stopLoss: lv.stopLoss, tp1: lv.tp1, tp2: lv.tp2,
        placedAt: now.closeMs, expiresAt: now.closeMs + opts.expiryMs, session: now.session,
      };
    }

    const withR = trades.map((t) => Object.assign({}, t, { r: rMultiple(t, opts.costPerOz) }));
    return { trades: withR, counts, stats: summarize(withR, opts.riskPct), openAtEnd: !!position, from: candles[0] && candles[0].t, to: candles.length ? candles[candles.length - 1].t : null };
  }

  function groupStats(trades, keyOf) {
    const groups = {};
    trades.forEach((t) => {
      const key = keyOf(t);
      const g = groups[key] || (groups[key] = { n: 0, totalR: 0, wins: 0 });
      g.n++;
      g.totalR += t.r;
      if (t.r > 0) g.wins++;
    });
    Object.keys(groups).forEach((key) => {
      const g = groups[key];
      groups[key] = { n: g.n, totalR: round(g.totalR), avgR: round(g.totalR / g.n), winRate: round(g.wins / g.n) };
    });
    return groups;
  }

  function round(v, d) {
    const f = Math.pow(10, d === undefined ? 2 : d);
    return Math.round(v * f) / f;
  }

  /** Trade list (with r) → headline statistics. */
  function summarize(trades, riskPct) {
    const n = trades.length;
    if (n === 0) return { n: 0 };
    const rs = trades.map((t) => t.r);
    const gains = rs.filter((r) => r > 0);
    const losses = rs.filter((r) => r < 0);
    let cum = 0;
    let peak = 0;
    let maxDD = 0;
    let streak = 0;
    let maxStreak = 0;
    let equity = 1;
    rs.forEach((r) => {
      cum += r;
      peak = Math.max(peak, cum);
      maxDD = Math.max(maxDD, peak - cum);
      streak = r < 0 ? streak + 1 : 0;
      maxStreak = Math.max(maxStreak, streak);
      equity *= 1 + (r * (riskPct || 1)) / 100;
    });
    const sumG = gains.reduce((a, b) => a + b, 0);
    const sumL = -losses.reduce((a, b) => a + b, 0);
    const reasons = {};
    trades.forEach((t) => { reasons[t.reason] = (reasons[t.reason] || 0) + 1; });
    return {
      n,
      winRate: round(gains.length / n),
      totalR: round(cum),
      expectancyR: round(cum / n),
      profitFactor: sumL > 0 ? round(sumG / sumL) : null,
      maxDrawdownR: round(maxDD),
      maxLosingStreak: maxStreak,
      equityChangePct: round((equity - 1) * 100, 1),
      reasons,
      bySession: groupStats(trades, (t) => t.session),
      byDirection: groupStats(trades, (t) => t.direction),
      byMonth: groupStats(trades, (t) => new Date(t.openedAt).toISOString().slice(0, 7)),
    };
  }

  const api = { DEFAULTS, runBacktest, summarize, stepOrder, stepPosition };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauBacktest = api;
})(typeof window !== 'undefined' ? window : globalThis);
