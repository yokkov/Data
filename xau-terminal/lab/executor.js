/*
 * Execution and exits for lab signals, candle by candle, one trade at a time.
 * Intra-candle order is unknown, so ambiguous cases go against the trade (stop before target).
 * Exit modes:
 *   BE       TP1 moves the stop to entry; everything exits at TP2, stop or breakeven (current terminal rule).
 *   PARTIAL  50 % closed at TP1, stop to entry; the rest at TP2 or breakeven.
 *   TRAIL    50 % closed at TP1, stop to entry; the rest trails 2 ATR behind each close, no fixed TP2.
 * timeStopBars: exit at the close if TP1 is not reached within that many candles (0 = off).
 */
'use strict';

const { HOUR_MS } = require('./series.js');
const { STRATEGIES, passesFilters, riskOk, macroBlocked, pullbackBias } = require('./strategies.js');

const ORDER_EXPIRY_BARS = 4;
const TRAIL_ATR = 2;
const PARTIAL_SHARE = 0.5;

function openFromSignal(sig, entry, i) {
  const dir = sig.direction === 'LONG' ? 1 : -1;
  const risk = Math.abs(entry - sig.stop);
  return {
    direction: sig.direction, dir, tag: sig.tag, entry, risk, stop: sig.stop, openedAt: i,
    tp1: entry + dir * sig.tp1R * risk, tp2: entry + dir * sig.tp2R * risk,
    tp1Hit: false, banked: 0, open: 1, // banked = R already realised on closed fractions
  };
}

function realise(p, price, fraction) {
  return p.banked + fraction * ((price - p.entry) * p.dir) / p.risk;
}

/** Advance an open position over candle k (index i). Returns { position } or { closedR, reason }. */
function stepPosition(p, k, i, S, opts) {
  const long = p.dir > 0;
  const beyond = (price, level) => (long ? price <= level : price >= level);
  const reach = (price, level) => (long ? price >= level : price <= level);
  const done = (price, reason) => ({ closedR: realise(p, price, p.open), reason });
  if (beyond(k.o, p.stop)) return done(k.o, p.tp1Hit ? 'STOP_APRES_TP1' : 'SL');
  if (beyond(long ? k.l : k.h, p.stop)) return done(p.stop, p.tp1Hit ? 'STOP_APRES_TP1' : 'SL');
  let q = p;
  if (!q.tp1Hit && reach(long ? k.h : k.l, q.tp1)) {
    const part = opts.exit === 'BE' ? 0 : PARTIAL_SHARE;
    q = Object.assign({}, q, { tp1Hit: true, stop: q.entry, banked: realise(q, q.tp1, part), open: q.open - part });
    if (beyond(long ? k.l : k.h, q.entry)) return { closedR: q.banked, reason: 'TP1_PUIS_BE' };
  }
  if (opts.exit !== 'TRAIL' && reach(long ? k.h : k.l, q.tp2)) return { closedR: realise(q, q.tp2, q.open), reason: 'TP2' };
  if (opts.exit === 'TRAIL' && q.tp1Hit) {
    const trail = k.c - q.dir * (opts.trailAtr || TRAIL_ATR) * S.atr[i];
    q = Object.assign({}, q, { stop: long ? Math.max(q.stop, trail) : Math.min(q.stop, trail) });
  }
  if (opts.timeStopBars && !q.tp1Hit && i - q.openedAt >= opts.timeStopBars) return { closedR: realise(q, k.c, q.open), reason: 'TEMPS' };
  return { position: q };
}

/** A working limit order over candle k: fills at the zone edge (or the open), then may stop out in the same candle. */
function stepOrder(o, k, i) {
  const long = o.sig.direction === 'LONG';
  if (i - o.placedAt > ORDER_EXPIRY_BARS) return { cancel: true };
  if (long ? k.o <= o.sig.stop : k.o >= o.sig.stop) return { cancel: true };
  const zone = o.sig.entry.zone;
  if (!(long ? k.l <= zone[1] : k.h >= zone[0])) return { order: o };
  const fill = long ? Math.min(k.o, zone[1]) : Math.max(k.o, zone[0]);
  const ref = o.sig.entry.ref;
  // Targets keep the terminal's convention: measured from the zone mid (EMA20), not the fill.
  const p = Object.assign(openFromSignal(o.sig, fill, i), {
    tp1: ref + (long ? 1 : -1) * o.sig.tp1R * Math.abs(ref - o.sig.stop),
    tp2: ref + (long ? 1 : -1) * o.sig.tp2R * Math.abs(ref - o.sig.stop),
  });
  return (long ? k.l <= o.sig.stop : k.h >= o.sig.stop) ? { position: p, closedR: -1, reason: 'SL' } : { position: p };
}

/**
 * Run one configuration over prepared series S.
 * opts: strategy (name), exit (BE|PARTIAL|TRAIL), regime, volFilter, timeStopBars, costPerOz, eventTimes.
 * Returns trades [{ i, time, direction, tag, r, reason }].
 */
function runConfig(S, opts) {
  const strategy = STRATEGIES[opts.strategy];
  const trades = [];
  const state = {};
  let position = null;
  let order = null;
  const book = (p, r, reason, i) => trades.push({ i, time: S.candles[i].t, opened: p ? p.openedAt : i, direction: p.direction, tag: p.tag, reason, r: r - opts.costPerOz / p.risk });
  for (let i = 1; i < S.candles.length; i++) {
    const k = S.candles[i];
    if (position) {
      const r = stepPosition(position, k, i, S, opts);
      if (r.position) position = r.position; else { book(position, r.closedR, r.reason, i); position = null; }
    } else if (order) {
      const r = stepOrder(order, k, i);
      order = r.order || null;
      if (r.closedR !== undefined) book(r.position, r.closedR, r.reason, i);
      else if (r.position) position = r.position;
    }
    if (i < 60 || S.atr[i] === null) continue;
    if (order) {
      // Same cancellations as the paper account: macro lock, or the trend bias turning against the order.
      const bias = pullbackBias(S, i);
      const flipped = bias && bias !== order.sig.direction;
      if (flipped || macroBlocked(S.candles[i].t + HOUR_MS, opts.eventTimes)) order = null;
    }
    const sig = strategy(S, i, state, opts);
    if (!sig || position || order || !passesFilters(S, i, sig.direction, opts)) continue;
    if (sig.entry.type === 'limit') { order = { sig, placedAt: i }; continue; }
    const next = S.candles[i + 1];
    if (!next || next.t !== k.t + HOUR_MS) continue;
    const p = openFromSignal(sig, next.o, i + 1);
    if (riskOk(p.risk, S.atr[i]) && (p.dir > 0 ? next.o > sig.stop : next.o < sig.stop)) position = Object.assign(p, { openedAt: i + 1 });
  }
  return trades;
}

module.exports = { runConfig, stepPosition, stepOrder, openFromSignal };
