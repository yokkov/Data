/*
 * XAU/USD terminal — pure analysis engine (no DOM).
 * Loaded as a classic script in the browser (window.XauEngine) and via require() in tests.
 */
(function (root) {
  'use strict';

  const SYMBOL = 'XAUUSD';
  const OZ_PER_LOT = 100;
  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;

  const RADAR = Object.freeze({
    PRE_ALERT_MS: 24 * HOUR,
    LOCK_BEFORE_MS: 30 * MINUTE,
    LOCK_AFTER_MS: 15 * MINUTE,
    POST_WINDOW_MS: 60 * MINUTE,
  });

  const SETUP = Object.freeze({
    ZONE_ATR: 0.25,
    SL_ATR: 1.0,
    TP1_R: 1.5,
    TP2_R: 3.0,
    RSI_OVERBOUGHT: 70,
    RSI_OVERSOLD: 30,
    MIN_RR: 2,
  });

  // Sessions in UTC hours [start, end). Asia wraps midnight.
  const SESSIONS = Object.freeze([
    { id: 'ASIA', label: 'Asie', start: 23, end: 8 },
    { id: 'LONDON', label: 'Londres', start: 7, end: 16 },
    { id: 'NEW_YORK', label: 'New York', start: 12, end: 21 },
  ]);

  // Scheduled high-impact events (UTC). Sources: BLS & Federal Reserve calendars.
  // Consensus/actual are left null unless provided by the user (never invented).
  const DEFAULT_EVENTS = Object.freeze([
    {
      id: 'NFP-2026-11',
      name: 'NFP — Employment Situation (nov. 2026)',
      time: '2026-12-04T13:30:00Z',
      impact: 'HIGH',
      previous: null,
      consensus: null,
      actual: null,
      unit: 'K',
    },
    {
      id: 'FOMC-2026-12',
      name: 'FOMC — Décision de taux',
      time: '2026-12-09T19:00:00Z',
      impact: 'HIGH',
      previous: null,
      consensus: null,
      actual: null,
      unit: '',
    },
  ]);

  function isFiniteNumber(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function round(v, digits) {
    const f = Math.pow(10, digits === undefined ? 2 : digits);
    return Math.round(v * f) / f;
  }

  function inSession(hour, session) {
    return session.start < session.end
      ? hour >= session.start && hour < session.end
      : hour >= session.start || hour < session.end;
  }

  function activeSessions(date) {
    const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
    return SESSIONS.filter((s) => inSession(hour, s));
  }

  function isWeekendClosed(date) {
    const day = date.getUTCDay();
    const hour = date.getUTCHours();
    if (day === 6) return true;
    if (day === 5 && hour >= 22) return true;
    if (day === 0 && hour < 22) return true;
    return false;
  }

  function sessionLabel(date) {
    if (isWeekendClosed(date)) return 'MARCHÉ FERMÉ';
    const list = activeSessions(date);
    if (list.length === 0) return 'INTER-SESSION';
    return list.map((s) => s.label).join(' + ');
  }

  /**
   * Classify the macro radar state relative to the nearest relevant event.
   * phase: LOCK (no-trade), POST (wait for confirmation), PRE_ALERT, CLEAR.
   */
  function radarStatus(now, events) {
    const t = now.getTime();
    const highs = (events || [])
      .filter((e) => e.impact === 'HIGH')
      .map((e) => Object.assign({}, e, { ts: Date.parse(e.time) }))
      .filter((e) => Number.isFinite(e.ts))
      .sort((a, b) => a.ts - b.ts);

    for (const e of highs) {
      const delta = e.ts - t;
      if (delta <= RADAR.LOCK_BEFORE_MS && delta >= -RADAR.LOCK_AFTER_MS) {
        return { phase: 'LOCK', event: e, deltaMs: delta };
      }
    }
    for (const e of highs) {
      const delta = e.ts - t;
      if (delta < -RADAR.LOCK_AFTER_MS && delta >= -RADAR.POST_WINDOW_MS) {
        return { phase: 'POST', event: e, deltaMs: delta };
      }
    }
    const next = highs.find((e) => e.ts > t);
    if (!next) return { phase: 'CLEAR', event: null, deltaMs: null };
    const delta = next.ts - t;
    return {
      phase: delta <= RADAR.PRE_ALERT_MS ? 'PRE_ALERT' : 'CLEAR',
      event: next,
      deltaMs: delta,
    };
  }

  function surprise(event) {
    if (!event || !isFiniteNumber(event.actual) || !isFiniteNumber(event.consensus)) return null;
    const diff = event.actual - event.consensus;
    // Strong US data → USD up → gold pressure down (first-order reading only).
    const goldImpact = diff > 0 ? 'BAISSIER' : diff < 0 ? 'HAUSSIER' : 'NEUTRE';
    return { diff: round(diff, 1), goldImpact };
  }

  function formatCountdown(ms) {
    if (!isFiniteNumber(ms)) return '--';
    const sign = ms < 0 ? 'T+' : 'T-';
    let s = Math.floor(Math.abs(ms) / 1000);
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    const pad = (n) => String(n).padStart(2, '0');
    return sign + (d > 0 ? d + 'j ' : '') + pad(h) + ':' + pad(m) + ':' + pad(s);
  }

  // ---------- Indicators ----------

  function ema(values, period) {
    if (!Array.isArray(values) || values.length === 0 || period < 1) return [];
    const k = 2 / (period + 1);
    return values.reduce((acc, v, i) => {
      acc.push(i === 0 ? v : v * k + acc[i - 1] * (1 - k));
      return acc;
    }, []);
  }

  function rsi(closes, period) {
    const p = period || 14;
    if (!Array.isArray(closes) || closes.length <= p) return null;
    let gain = 0;
    let loss = 0;
    for (let i = 1; i <= p; i++) {
      const ch = closes[i] - closes[i - 1];
      if (ch >= 0) gain += ch; else loss -= ch;
    }
    let avgG = gain / p;
    let avgL = loss / p;
    for (let i = p + 1; i < closes.length; i++) {
      const ch = closes[i] - closes[i - 1];
      avgG = (avgG * (p - 1) + Math.max(ch, 0)) / p;
      avgL = (avgL * (p - 1) + Math.max(-ch, 0)) / p;
    }
    if (avgL === 0) return 100;
    return 100 - 100 / (1 + avgG / avgL);
  }

  function atr(candles, period) {
    const p = period || 14;
    if (!Array.isArray(candles) || candles.length <= p) return null;
    const trs = candles.slice(1).map((c, i) => {
      const prevClose = candles[i].c;
      return Math.max(c.h - c.l, Math.abs(c.h - prevClose), Math.abs(c.l - prevClose));
    });
    let value = trs.slice(0, p).reduce((a, b) => a + b, 0) / p;
    for (let i = p; i < trs.length; i++) value = (value * (p - 1) + trs[i]) / p;
    return value;
  }

  function swingLevels(candles, lookback) {
    const slice = candles.slice(-(lookback || 48));
    if (slice.length === 0) return { support: null, resistance: null };
    return {
      support: Math.min.apply(null, slice.map((c) => c.l)),
      resistance: Math.max.apply(null, slice.map((c) => c.h)),
    };
  }

  function snapshotFromCandles(candles) {
    const closes = candles.map((c) => c.c);
    const e20 = ema(closes, 20);
    const e50 = ema(closes, 50);
    const levels = swingLevels(candles, 48);
    const timed = candles.length > 1 && candles.every((c) => Number.isFinite(c.t));
    return {
      missingCandles: timed ? countGaps(candles, DATA_QUALITY.WINDOW_MS).missing : null,
      price: closes[closes.length - 1],
      ema20: e20[e20.length - 1],
      ema50: e50[e50.length - 1],
      rsi: rsi(closes, 14),
      atr: atr(candles, 14),
      support: levels.support,
      resistance: levels.resistance,
    };
  }

  // Candle feeds can drop hours: too many holes in the recent window and the setup is not trusted.
  const DATA_QUALITY = Object.freeze({ WINDOW_MS: 72 * 3600 * 1000, MAX_MISSING: 3 });

  // ---------- Setup builder ----------

  function determineBias(m) {
    if (m.price > m.ema20 && m.ema20 > m.ema50) return 'HAUSSIER';
    if (m.price < m.ema20 && m.ema20 < m.ema50) return 'BAISSIER';
    return 'NEUTRE';
  }

  function levelsFor(bias, m) {
    const dir = bias === 'HAUSSIER' ? 1 : -1;
    const mid = m.ema20;
    const zone = [mid - SETUP.ZONE_ATR * m.atr, mid + SETUP.ZONE_ATR * m.atr];
    const sl = dir > 0 ? zone[0] - SETUP.SL_ATR * m.atr : zone[1] + SETUP.SL_ATR * m.atr;
    const risk = Math.abs(mid - sl);
    return {
      direction: dir > 0 ? 'LONG' : 'SHORT',
      entryZone: [round(zone[0]), round(zone[1])],
      entry: round(mid),
      stopLoss: round(sl),
      tp1: round(mid + dir * SETUP.TP1_R * risk),
      tp2: round(mid + dir * SETUP.TP2_R * risk),
      riskPerOz: round(risk),
      rrTp1: SETUP.TP1_R,
      rrTp2: SETUP.TP2_R,
    };
  }

  function buildChecklist(bias, m, radar, sessions) {
    const rsiOk = bias === 'HAUSSIER'
      ? m.rsi < SETUP.RSI_OVERBOUGHT
      : bias === 'BAISSIER' ? m.rsi > SETUP.RSI_OVERSOLD : false;
    const liquidSession = sessions.some((s) => s.id === 'LONDON' || s.id === 'NEW_YORK');
    return [
      { id: 'trend', label: 'Tendance EMA20/EMA50 alignée', ok: bias !== 'NEUTRE' },
      { id: 'rsi', label: 'RSI hors zone extrême (30–70)', ok: rsiOk },
      { id: 'session', label: 'Session liquide (Londres / NY)', ok: liquidSession },
      { id: 'macro', label: 'Aucun verrou macro (NFP/FOMC)', ok: radar.phase !== 'LOCK' && radar.phase !== 'POST' },
      { id: 'rr', label: 'R:R TP2 ≥ ' + SETUP.MIN_RR, ok: SETUP.TP2_R >= SETUP.MIN_RR },
    ].concat(isFiniteNumber(m.missingCandles) ? [{
      id: 'data',
      label: 'Historique complet (' + m.missingCandles + ' h manquantes / 72 h)',
      ok: m.missingCandles <= DATA_QUALITY.MAX_MISSING,
    }] : []);
  }

  /**
   * Build a structured XAU/USD setup.
   * status: NO_TRADE (macro lock), WAIT (checks failing), SETUP_VALIDATED.
   */
  function buildSetup(market, radar, sessions) {
    const required = ['price', 'ema20', 'ema50', 'rsi', 'atr'];
    const missing = required.filter((k) => !isFiniteNumber(market[k]));
    if (missing.length > 0) {
      return { status: 'INSUFFICIENT_DATA', missing, bias: 'NEUTRE', levels: null, checklist: [] };
    }
    const bias = determineBias(market);
    const checklist = buildChecklist(bias, market, radar, sessions || []);
    const levels = bias === 'NEUTRE' ? null : levelsFor(bias, market);
    let status = checklist.every((c) => c.ok) ? 'SETUP_VALIDATED' : 'WAIT';
    if (radar.phase === 'LOCK') status = 'NO_TRADE';
    return { status, bias, levels, checklist, missing: [] };
  }

  // ---------- Risk ----------

  function positionSize(equity, riskPct, entry, stopLoss) {
    if (![equity, riskPct, entry, stopLoss].every(isFiniteNumber)) return null;
    if (equity <= 0 || riskPct <= 0 || entry === stopLoss) return null;
    const riskAmount = equity * (riskPct / 100);
    const lossPerLot = Math.abs(entry - stopLoss) * OZ_PER_LOT;
    return { riskAmount: round(riskAmount), lots: round(riskAmount / lossPerLot, 2) };
  }

  // ---------- TradingView payload ----------

  const NUMERIC_KEYS = ['price', 'ema20', 'ema50', 'rsi', 'atr', 'support', 'resistance', 'vwap', 'dxy', 'us10y'];

  function parseTradingViewPayload(text) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (err) {
      return { ok: false, error: 'JSON invalide : ' + err.message };
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: 'Le payload doit être un objet JSON.' };
    }
    if (raw.symbol !== undefined) {
      const sym = String(raw.symbol).toUpperCase().replace(/[^A-Z]/g, '');
      if (!sym.endsWith(SYMBOL)) {
        return { ok: false, error: 'Symbole refusé : ' + raw.symbol + ' (terminal XAU/USD uniquement).' };
      }
    }
    const src = Object.assign({}, raw, { price: raw.price !== undefined ? raw.price : raw.close });
    const data = {};
    for (const key of NUMERIC_KEYS) {
      if (src[key] === undefined || src[key] === null) continue;
      const n = Number(src[key]);
      if (!Number.isFinite(n) || n < 0) return { ok: false, error: 'Valeur invalide pour "' + key + '".' };
      data[key] = n;
    }
    if (data.rsi !== undefined && data.rsi > 100) return { ok: false, error: 'RSI hors bornes (0–100).' };
    if (Object.keys(data).length === 0) return { ok: false, error: 'Aucun champ reconnu (' + NUMERIC_KEYS.join(', ') + ').' };
    return { ok: true, data };
  }


  // ---------- Liquidity levels ----------

  const DAY_MS = 24 * HOUR;

  function utcDayStart(ms) {
    const d = new Date(ms);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }

  function utcWeekStart(ms) {
    const day = utcDayStart(ms);
    const dow = (new Date(day).getUTCDay() + 6) % 7; // Monday = 0
    return day - dow * DAY_MS;
  }

  function rangeOf(candles, from, to) {
    const inRange = candles.filter((c) => Number.isFinite(c.t) && c.t >= from && c.t < to);
    if (inRange.length === 0) return null;
    return {
      high: Math.max.apply(null, inRange.map((c) => c.h)),
      low: Math.min.apply(null, inRange.map((c) => c.l)),
      count: inRange.length,
    };
  }

  // Minimum share of expected candles before a range is trusted (data feeds can drop whole days).
  const MIN_COVERAGE = 0.75;

  function candleInterval(candles) {
    const steps = [];
    for (let i = 1; i < candles.length; i++) {
      const d = candles[i].t - candles[i - 1].t;
      if (Number.isFinite(d) && d > 0) steps.push(d);
    }
    if (steps.length === 0) return null;
    steps.sort((a, b) => a - b);
    return steps[Math.floor(steps.length / 2)];
  }

  function covered(range, from, to, interval) {
    return !!range && !!interval && range.count >= MIN_COVERAGE * ((to - from) / interval);
  }

  /** The weekday right before today; null when its candles are missing (never falls back further). */
  function previousTradingDay(candles, todayStart, interval) {
    for (let k = 1; k <= 7; k++) {
      const from = todayStart - k * DAY_MS;
      const dow = new Date(from).getUTCDay();
      if (dow === 0 || dow === 6) continue;
      const r = rangeOf(candles, from, from + DAY_MS);
      return covered(r, from, from + DAY_MS, interval) ? r : null;
    }
    return null;
  }

  /** Missing candle slots between the first and last candle of the most recent `windowMs`. */
  function countGaps(candles, windowMs) {
    const interval = candleInterval(candles);
    if (!interval || candles.length < 2) return { missing: 0, interval };
    const end = candles[candles.length - 1].t;
    const recent = candles.filter((c) => c.t >= end - windowMs);
    let missing = 0;
    for (let i = 1; i < recent.length; i++) missing += Math.max(0, Math.round((recent[i].t - recent[i - 1].t) / interval) - 1);
    return { missing, interval };
  }

  /**
   * Classic gold liquidity references from timestamped candles (t = open time, UTC):
   * previous trading day high/low, Asian range (23:00–08:00 UTC), previous week high/low.
   */
  function liquidityLevels(candles, nowMs) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const today = utcDayStart(nowMs);
    const interval = candleInterval(candles);
    const levels = [];
    const pd = previousTradingDay(candles, today, interval);
    if (pd) {
      levels.push({ id: 'PDH', label: 'Plus haut veille', price: pd.high, partial: false });
      levels.push({ id: 'PDL', label: 'Plus bas veille', price: pd.low, partial: false });
    }
    const asiaFrom = today - HOUR;
    const asiaTo = today + 8 * HOUR;
    if (nowMs >= asiaFrom) {
      const asia = rangeOf(candles, asiaFrom, Math.min(asiaTo, nowMs + 1));
      if (asia) {
        const partial = nowMs < asiaTo;
        levels.push({ id: 'ASH', label: 'Haut Asie', price: asia.high, partial });
        levels.push({ id: 'ASL', label: 'Bas Asie', price: asia.low, partial });
      }
    }
    const week = utcWeekStart(nowMs);
    const pw = rangeOf(candles, week - 7 * DAY_MS, week);
    // Gold trades ~5 of 7 days: expect at least MIN_COVERAGE of the 5 trading days.
    if (pw && interval && pw.count >= MIN_COVERAGE * (5 * DAY_MS / interval)) {
      levels.push({ id: 'PWH', label: 'Plus haut sem. préc.', price: pw.high, partial: false });
      levels.push({ id: 'PWL', label: 'Plus bas sem. préc.', price: pw.low, partial: false });
    }
    return levels.map((l) => Object.assign({}, l, { price: round(l.price) }));
  }

  /**
   * Liquidity sweeps in the last `lookback` candles: wick through a level, close back inside.
   * High-side sweep → bearish reading, low-side sweep → bullish reading.
   */
  function detectSweeps(candles, levels, lookback) {
    const recent = candles.slice(-(lookback || 2));
    const out = [];
    for (const lv of levels) {
      if (lv.partial) continue;
      const isHigh = /H$/.test(lv.id);
      const hit = recent.find((c) => (isHigh ? c.h > lv.price && c.c < lv.price : c.l < lv.price && c.c > lv.price));
      if (hit) out.push({ id: lv.id, label: lv.label, price: lv.price, side: isHigh ? 'HAUT' : 'BAS', reading: isHigh ? 'BAISSIER' : 'HAUSSIER', t: hit.t });
    }
    return out;
  }

  const api = {
    SYMBOL, OZ_PER_LOT, RADAR, SETUP, SESSIONS, DEFAULT_EVENTS,
    activeSessions, isWeekendClosed, sessionLabel, radarStatus, surprise, formatCountdown,
    ema, rsi, atr, swingLevels, snapshotFromCandles,
    determineBias, buildSetup, positionSize, parseTradingViewPayload, round,
    liquidityLevels, detectSweeps, utcDayStart, utcWeekStart, countGaps, DATA_QUALITY,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
