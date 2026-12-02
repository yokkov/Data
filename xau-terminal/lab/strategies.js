/*
 * Candidate XAU/USD strategies, long AND short, evaluated at the close of H1 candle i.
 * A signal is { direction, entry: { type: 'limit', zone, ref } | { type: 'market' }, stop, tp1R, tp2R, tag }.
 * Filters shared by all strategies live in passesFilters().
 */
(function (root) {
  'use strict';

  const { HOUR_MS } = typeof module !== 'undefined' && module.exports ? require('./series.js') : root.XauLabSeries;

  const LOCK_BEFORE_MS = 30 * 60 * 1000;
  const NO_NEW_TRADE_AFTER_MS = 60 * 60 * 1000; // engine: lock to T+15 min, then post window to T+60 min
  const TARGETS = Object.freeze({ tp1R: 1.5, tp2R: 3 });
  const VOL_BAND = Object.freeze({ min: 0.2, max: 0.9 }); // ATR percentile rank over 30 days
  const SWEEP_STOP_ATR = 0.25;
  const RISK_ATR = Object.freeze({ min: 0.3, max: 3 });

  function liquidSession(closeMs) {
    const d = new Date(closeMs);
    const day = d.getUTCDay();
    if (day === 0 || day === 6) return false;
    const h = d.getUTCHours();
    return h >= 7 && h < 21; // London 07–16, New York 12–21
  }

  function macroBlocked(closeMs, eventTimes) {
    return eventTimes.some((t) => closeMs >= t - LOCK_BEFORE_MS && closeMs <= t + NO_NEW_TRADE_AFTER_MS);
  }

  /** Shared filters: session, macro calendar, optional H4 regime and volatility band. */
  function passesFilters(S, i, direction, opts) {
    const closeMs = S.candles[i].t + HOUR_MS;
    if (!liquidSession(closeMs) || macroBlocked(closeMs, opts.eventTimes)) return false;
    if (opts.regime) {
      const r = S.regime[i];
      if (r !== (direction === 'LONG' ? 'UP' : 'DOWN')) return false;
    }
    if (opts.volFilter) {
      const rank = S.atrRank[i];
      const band = opts.volBand || VOL_BAND;
      if (rank === null || rank < band.min || rank > band.max) return false;
    }
    return true;
  }

  function riskOk(risk, atr) {
    return risk >= RISK_ATR.min * atr && risk <= RISK_ATR.max * atr;
  }

  /** The terminal's current rule: EMA20/50 trend + RSI not extreme, limit order in EMA20 ± 0.25 ATR. */
  function pullbackBias(S, i) {
    const c = S.candles[i].c;
    const e20 = S.ema20[i];
    const e50 = S.ema50[i];
    const rsi = S.rsi[i];
    if (rsi === null) return null;
    if (c > e20 && e20 > e50 && rsi < 70) return 'LONG';
    if (c < e20 && e20 < e50 && rsi > 30) return 'SHORT';
    return null;
  }

  // "New" exactly as in the terminal: valid now (bias + session + macro + filters), not valid on the previous close.
  function pullback(S, i, state, opts) {
    const bias = pullbackBias(S, i);
    const dir = bias && passesFilters(S, i, bias, opts) ? bias : null;
    const wasValid = state.prevPullback;
    state.prevPullback = dir;
    if (!dir || dir === wasValid) return null;
    const atr = S.atr[i];
    const mid = S.ema20[i];
    const zone = [mid - 0.25 * atr, mid + 0.25 * atr];
    const stop = dir === 'LONG' ? zone[0] - atr : zone[1] + atr;
    return Object.assign({ direction: dir, entry: { type: 'limit', zone, ref: mid }, stop, tag: 'pullback' }, TARGETS);
  }

  /** Liquidity sweep: wick beyond PDH/ASH (or PDL/ASL), close back inside → fade it at the next open. */
  function sweep(S, i, state, opts) {
    const buffer = opts && Number.isFinite(opts.sweepStopAtr) ? opts.sweepStopAtr : SWEEP_STOP_ATR;
    const k = S.candles[i];
    const lv = S.liq[i];
    const atr = S.atr[i];
    const day = Math.floor(k.t / (24 * HOUR_MS));
    const highs = [['PDH', lv.pdh], ['ASH', lv.ash]];
    const lows = [['PDL', lv.pdl], ['ASL', lv.asl]];
    const used = (state.sweepUsed = state.sweepUsed || new Set());
    for (const [id, level] of highs) {
      if (level !== null && k.h > level && k.c < level && !used.has(day + id)) {
        used.add(day + id);
        return Object.assign({ direction: 'SHORT', entry: { type: 'market' }, stop: k.h + buffer * atr, tag: 'sweep ' + id }, TARGETS);
      }
    }
    for (const [id, level] of lows) {
      if (level !== null && k.l < level && k.c > level && !used.has(day + id)) {
        used.add(day + id);
        return Object.assign({ direction: 'LONG', entry: { type: 'market' }, stop: k.l - buffer * atr, tag: 'sweep ' + id }, TARGETS);
      }
    }
    return null;
  }

  /** First H1 close outside the Asia range during the London morning (08:00–12:00 UTC); stop at mid-range. */
  function asiaBreakout(S, i, state) {
    const k = S.candles[i];
    const hour = new Date(k.t + HOUR_MS).getUTCHours();
    const lv = S.liq[i];
    if (hour < 9 || hour > 12 || lv.ash === null || i === 0) return null;
    const day = Math.floor(k.t / (24 * HOUR_MS));
    if (state.breakoutDay === day) return null;
    const prevClose = S.candles[i - 1].c;
    const mid = (lv.ash + lv.asl) / 2;
    let dir = null;
    if (k.c > lv.ash && prevClose <= lv.ash) dir = 'LONG';
    if (k.c < lv.asl && prevClose >= lv.asl) dir = 'SHORT';
    if (!dir) return null;
    state.breakoutDay = day;
    return Object.assign({ direction: dir, entry: { type: 'market' }, stop: mid, tag: 'asia-breakout' }, TARGETS);
  }

  const STRATEGIES = Object.freeze({ pullback, sweep, asiaBreakout });

  const api = { STRATEGIES, TARGETS, RISK_ATR, passesFilters, riskOk, liquidSession, macroBlocked, pullbackBias };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauLabStrategies = api;
})(typeof window !== 'undefined' ? window : globalThis);
