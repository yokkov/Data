/*
 * Candidate strategy, paper only: the one configuration that passed the lab protocol (see LAB.md).
 *   Liquidity sweep (PDH/PDL/ASH/ASL) + H4 trend regime + ATR band (30-day rank), long AND short,
 *   entry at the next H1 open, 50 % at TP1 (1.5 R), stop to entry, rest trailed 2 ATR behind each close.
 * It runs on Coinbase PAXG-USD H1, the source it was validated on (about 850 h are needed for the
 * 30-day ATR rank), and replays the same code as the backtest (lab/executor.js) on closed candles.
 * Prices are shown on the XAU spot scale by adding the spot − PAXG basis.
 */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const LS = node ? require('../lab/series.js') : root.XauLabSeries;
  const LX = node ? require('../lab/executor.js') : root.XauLabExecutor;
  const Lv = node ? require('./live.js') : root.XauLive;
  const M = node ? require('./macro.js') : root.XauMacro;

  const HOUR_MS = 3600 * 1000;
  const CONFIG = Object.freeze({ strategy: 'sweep', regime: true, volFilter: true, exit: 'TRAIL', timeStopBars: 0, costPerOz: 0.4 });
  const REFERENCE = Object.freeze({
    computedOn: '2026-12-02', source: 'Coinbase PAXG-USD H1', from: '2025-05-01', to: '2026-12-02',
    trades: 114, expectancyR: 0.25, profitFactor: 1.44, firstHalfR: 0.17, secondHalfR: 0.32, longR: 0.29, shortR: 0.2,
    mcDrawdown95R: 16.5, confidence90: [-0.06, 0.5],
  });
  const MIN_CANDLES = 800;
  const MAX_MISSING = 3;
  const CHUNK_HOURS = 300; // Coinbase returns at most 300 candles per request
  const OVERLAP_HOURS = 50; // older chunks overlap the latest one, so a page left open ~2 days stays contiguous
  const BASE_URL = 'https://api.exchange.coinbase.com/products/PAXG-USD/candles?granularity=3600';

  /** Latest 300 h, then two older fixed windows (older candles never change). */
  function coinbaseUrls(nowMs) {
    const hour = Math.floor(nowMs / HOUR_MS) * HOUR_MS;
    const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
    const end1 = hour - (CHUNK_HOURS - OVERLAP_HOURS) * HOUR_MS;
    const end2 = end1 - CHUNK_HOURS * HOUR_MS;
    return [
      BASE_URL,
      BASE_URL + '&start=' + iso(end1 - CHUNK_HOURS * HOUR_MS) + '&end=' + iso(end1),
      BASE_URL + '&start=' + iso(end2 - CHUNK_HOURS * HOUR_MS) + '&end=' + iso(end2),
    ];
  }

  /** Coinbase rows [time_s, low, high, open, close, volume] (raw, or wrapped by TinyFish) → {t,o,h,l,c}. */
  function parseCoinbase(payload) {
    const text = M.fetchedText(payload);
    const rows = Lv.extractJson(typeof text === 'string' ? text : payload);
    if (!Array.isArray(rows)) return null;
    const out = rows
      .filter((r) => Array.isArray(r) && r.length >= 5 && r.slice(0, 5).every((v) => Number.isFinite(Number(v))))
      .map((r) => ({ t: Number(r[0]) * 1000, o: Number(r[3]), h: Number(r[2]), l: Number(r[1]), c: Number(r[4]) }));
    return out.length ? out : null;
  }

  /** Merge chunks, dedupe by time, keep closed candles only (oldest first). */
  function mergeCandles(lists, nowMs) {
    const byT = new Map();
    lists.filter(Boolean).forEach((list) => list.forEach((k) => byT.set(k.t, k)));
    return [...byT.values()].filter((k) => k.t + HOUR_MS <= nowMs).sort((a, b) => a.t - b.t);
  }

  function missingCandles(candles) {
    let missing = 0;
    for (let i = 1; i < candles.length; i++) missing += Math.max(0, Math.round((candles[i].t - candles[i - 1].t) / HOUR_MS) - 1);
    return missing;
  }

  function run(candles, eventTimes) {
    return LX.simulate(LS.buildSeries(candles), Object.assign({ eventTimes }, CONFIG));
  }

  /**
   * Analyse closed candles. Returns { ready, reason?, position, pending, trades, last, events } where events
   * lists what happened on the LAST closed candle: SIGNAL (enter at next open), ENTRY, TP1, EXIT.
   */
  function analyze(candles, eventTimes, nowMs) {
    const closed = candles.filter((k) => k.t + HOUR_MS <= nowMs);
    if (closed.length < MIN_CANDLES) return { ready: false, reason: 'Historique insuffisant (' + closed.length + '/' + MIN_CANDLES + ' h).' };
    const missing = missingCandles(closed);
    if (missing > MAX_MISSING) return { ready: false, reason: 'Historique Coinbase incomplet (' + missing + ' h manquantes).' };
    const now = run(closed, eventTimes);
    const before = run(closed.slice(0, -1), eventTimes);
    const last = closed[closed.length - 1];
    const events = [];
    if (now.pending) events.push({ type: 'SIGNAL', signal: now.pending });
    if (now.position && (!before.position || before.position.openedAt !== now.position.openedAt)) events.push({ type: 'ENTRY', position: now.position });
    if (now.position && now.position.tp1Hit && before.position && !before.position.tp1Hit) events.push({ type: 'TP1', position: now.position });
    now.trades.filter((t) => t.time === last.t).forEach((t) => events.push({ type: 'EXIT', trade: t }));
    return { ready: true, position: now.position, pending: now.pending, trades: now.trades, last, events };
  }

  const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '--');
  const REASONS = { SL: 'stop initial', STOP_APRES_TP1: 'stop suiveur / point mort', TP1_PUIS_BE: 'TP1 puis point mort', TP2: 'objectif', TEMPS: 'stop temps' };

  /** French line for an event, prices on the XAU scale (basis = spot − last PAXG close). */
  function describeEvent(ev, basis) {
    const x = (p) => f2(p + (basis || 0));
    if (ev.type === 'SIGNAL') {
      const s = ev.signal;
      const entry = s.entryEstimate;
      const risk = Math.abs(entry - s.stop);
      const tp1 = entry + (s.direction === 'LONG' ? 1 : -1) * s.tp1R * risk;
      return '🧪 CANDIDATE ' + s.direction + ' (' + s.tag + ') : entrée à l’ouverture ~' + x(entry) + ' · SL ' + x(s.stop) +
        ' · TP1 ' + x(tp1) + ' (50 %) puis stop suiveur 2 ATR.';
    }
    if (ev.type === 'ENTRY') return '🧪 CANDIDATE position ' + ev.position.direction + ' ouverte @ ' + x(ev.position.entry) + ' · SL ' + x(ev.position.stop) + '.';
    if (ev.type === 'TP1') return '🧪 CANDIDATE TP1 atteint : 50 % encaissés, stop au point d’entrée ' + x(ev.position.entry) + '.';
    const t = ev.trade;
    return '🧪 CANDIDATE sortie ' + t.direction + ' (' + (REASONS[t.reason] || t.reason) + ') : ' + (t.r >= 0 ? '+' : '') + t.r.toFixed(2) + ' R.';
  }

  /** Attach the entry estimate (last close) to a pending signal for display. */
  function withEstimate(result) {
    if (!result.ready || !result.pending) return result;
    const pending = Object.assign({}, result.pending, { entryEstimate: result.last.c });
    return Object.assign({}, result, {
      pending,
      events: result.events.map((e) => (e.type === 'SIGNAL' ? { type: 'SIGNAL', signal: pending } : e)),
    });
  }

  /** Merge newly closed trades opened since activation into the stored forward record (immutable). */
  function mergeForward(record, trades) {
    const key = (t) => t.openedAt + ':' + t.direction;
    const known = new Set(record.trades.map(key));
    const fresh = trades.filter((t) => t.openedAt >= record.activatedAt && !known.has(key(t)))
      .map((t) => ({ openedAt: t.openedAt, closedAt: t.time, direction: t.direction, tag: t.tag, reason: t.reason, r: Math.round(t.r * 1000) / 1000 }));
    return fresh.length ? Object.assign({}, record, { trades: record.trades.concat(fresh) }) : record;
  }

  const api = {
    CONFIG, REFERENCE, coinbaseUrls, parseCoinbase, mergeCandles, missingCandles,
    analyze: (candles, eventTimes, nowMs) => withEstimate(analyze(candles, eventTimes, nowMs)),
    describeEvent, mergeForward,
  };
  if (node) module.exports = api;
  else root.XauCandidate = api;
})(typeof window !== 'undefined' ? window : globalThis);
