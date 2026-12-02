/*
 * Causal indicator series for the strategy lab: every value at index i uses candles 0..i only.
 * Same formulas as js/engine.js (EMA seeded on the first value, Wilder RSI and ATR).
 */
(function (root) {
  'use strict';

  const HOUR_MS = 3600 * 1000;
  const DAY_MS = 24 * HOUR_MS;
  const H4_MS = 4 * HOUR_MS;
  const ATR_RANK_WINDOW = 720; // 30 days of H1

  function emaSeries(values, period) {
    const k = 2 / (period + 1);
    const out = new Array(values.length);
    values.forEach((v, i) => { out[i] = i === 0 ? v : v * k + out[i - 1] * (1 - k); });
    return out;
  }

  function rsiSeries(closes, period) {
    const out = new Array(closes.length).fill(null);
    let avgG = 0;
    let avgL = 0;
    for (let i = 1; i < closes.length; i++) {
      const ch = closes[i] - closes[i - 1];
      if (i <= period) {
        avgG += Math.max(ch, 0) / period;
        avgL += Math.max(-ch, 0) / period;
        if (i < period) continue;
      } else {
        avgG = (avgG * (period - 1) + Math.max(ch, 0)) / period;
        avgL = (avgL * (period - 1) + Math.max(-ch, 0)) / period;
      }
      out[i] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
    }
    return out;
  }

  function atrSeries(candles, period) {
    const out = new Array(candles.length).fill(null);
    let value = 0;
    for (let i = 1; i < candles.length; i++) {
      const c = candles[i];
      const pc = candles[i - 1].c;
      const tr = Math.max(c.h - c.l, Math.abs(c.h - pc), Math.abs(c.l - pc));
      if (i <= period) {
        value += tr / period;
        if (i === period) out[i] = value;
      } else {
        value = (value * (period - 1) + tr) / period;
        out[i] = value;
      }
    }
    return out;
  }

  /** Percentile rank (0..1) of atr[i] among the previous `window` values. */
  function atrRankSeries(atr, window) {
    const w = window || ATR_RANK_WINDOW;
    return atr.map((v, i) => {
      if (v === null || i < w) return null;
      let below = 0;
      for (let j = i - w; j < i; j++) if (atr[j] !== null && atr[j] < v) below++;
      return below / w;
    });
  }

  /** H4 trend regime seen at the close of each H1 candle, from fully closed H4 bars only. */
  function h4RegimeSeries(candles) {
    const buckets = new Map();
    candles.forEach((k) => buckets.set(Math.floor(k.t / H4_MS), { c: k.c })); // last H1 close of each H4 bar
    const keys = [...buckets.keys()].sort((a, b) => a - b);
    const closes = keys.map((b) => buckets.get(b).c);
    const e20 = emaSeries(closes, 20);
    const e50 = emaSeries(closes, 50);
    const regimeByBucket = new Map();
    keys.forEach((b, j) => {
      if (j < 50) return regimeByBucket.set(b, null);
      const up = closes[j] > e50[j] && e20[j] > e50[j];
      const down = closes[j] < e50[j] && e20[j] < e50[j];
      regimeByBucket.set(b, up ? 'UP' : down ? 'DOWN' : 'FLAT');
    });
    return candles.map((k) => {
      const lastClosed = Math.floor((k.t + HOUR_MS) / H4_MS) - 1;
      return regimeByBucket.has(lastClosed) ? regimeByBucket.get(lastClosed) : null;
    });
  }

  function dayStart(ms) {
    return Math.floor(ms / DAY_MS) * DAY_MS;
  }

  function isWeekendDay(ms) {
    const d = new Date(ms).getUTCDay();
    return d === 0 || d === 6;
  }

  /**
   * Liquidity levels known at the close of each candle (same definitions as engine.liquidityLevels):
   * PDH/PDL = previous weekday's range; ASH/ASL = Asia range 23:00–08:00 UTC, usable once complete.
   */
  function liquiditySeries(candles) {
    const days = new Map();
    const asia = new Map();
    const extend = (map, key, k) => {
      const r = map.get(key);
      map.set(key, r ? { h: Math.max(r.h, k.h), l: Math.min(r.l, k.l) } : { h: k.h, l: k.l });
    };
    candles.forEach((k) => {
      extend(days, dayStart(k.t), k);
      const asiaDay = dayStart(k.t + HOUR_MS); // 23:00 belongs to the next day's session
      if (k.t + HOUR_MS - asiaDay <= 8 * HOUR_MS) extend(asia, asiaDay, k);
    });
    return candles.map((k) => {
      const closeMs = k.t + HOUR_MS;
      const today = dayStart(k.t);
      let prev = null;
      for (let d = 1; d <= 7 && !prev; d++) {
        const day = today - d * DAY_MS;
        if (!isWeekendDay(day) && days.has(day)) prev = days.get(day);
      }
      const a = closeMs - today > 8 * HOUR_MS ? asia.get(today) : null;
      return { pdh: prev ? prev.h : null, pdl: prev ? prev.l : null, ash: a ? a.h : null, asl: a ? a.l : null };
    });
  }

  /** All series the strategies read, built once. */
  function buildSeries(candles, options) {
    const closes = candles.map((k) => k.c);
    const atr = atrSeries(candles, 14);
    return {
      candles,
      ema20: emaSeries(closes, 20),
      ema50: emaSeries(closes, 50),
      rsi: rsiSeries(closes, 14),
      atr,
      atrRank: atrRankSeries(atr, options && options.atrRankWindow),
      regime: h4RegimeSeries(candles),
      liq: liquiditySeries(candles),
    };
  }

  const api = { HOUR_MS, emaSeries, rsiSeries, atrSeries, atrRankSeries, h4RegimeSeries, liquiditySeries, buildSeries };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XauLabSeries = api;
})(typeof window !== 'undefined' ? window : globalThis);
