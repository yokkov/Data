import { ATR_PERIOD, H1_MS } from './config.js';

/** Average True Range (moyenne simple des True Ranges). */
export function atr(candles, period = ATR_PERIOD) {
  if (candles.length < 2) return candles.length ? candles[0].h - candles[0].l : 0;
  const start = Math.max(1, candles.length - period);
  let sum = 0;
  for (let i = start; i < candles.length; i += 1) {
    const c = candles[i];
    const prevClose = candles[i - 1].c;
    sum += Math.max(c.h - c.l, Math.abs(c.h - prevClose), Math.abs(c.l - prevClose));
  }
  return sum / (candles.length - start);
}

/** EMA sur une série de nombres ; retourne la dernière valeur. */
export function ema(values, period) {
  if (!values.length) return NaN;
  const k = 2 / (period + 1);
  return values.reduce((acc, v, i) => (i === 0 ? v : v * k + acc * (1 - k)), values[0]);
}

/** Agrège des bougies M15 vers une unité supérieure (H1 par défaut). */
export function aggregate(candles, frameMs = H1_MS) {
  const buckets = new Map();
  for (const c of candles) {
    const key = Math.floor(c.t / frameMs) * frameMs;
    const prev = buckets.get(key);
    buckets.set(key, prev
      ? { t: key, o: prev.o, h: Math.max(prev.h, c.h), l: Math.min(prev.l, c.l), c: c.c }
      : { t: key, o: c.o, h: c.h, l: c.l, c: c.c });
  }
  return [...buckets.values()].sort((a, b) => a.t - b.t);
}

/** Biais HTF : prix H1 vs EMA 20/50 H1. */
export function htfBias(candles) {
  const h1 = aggregate(candles);
  if (h1.length < 20) return { bias: 'NEUTRAL', detail: 'Historique H1 insuffisant' };
  const closes = h1.map((c) => c.c);
  const fast = ema(closes, 20);
  const slow = ema(closes, Math.min(50, closes.length));
  const last = closes[closes.length - 1];
  if (last > slow && fast > slow) return { bias: 'BULLISH', detail: `H1 > EMA50 (${slow.toFixed(2)})` };
  if (last < slow && fast < slow) return { bias: 'BEARISH', detail: `H1 < EMA50 (${slow.toFixed(2)})` };
  return { bias: 'NEUTRAL', detail: 'H1 en range autour de l\'EMA50' };
}
