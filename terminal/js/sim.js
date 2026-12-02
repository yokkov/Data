// Générateur SIMULATION : bougies synthétiques déterministes (aucune cotation réelle).
import { M15_MS } from './config.js';
import { nyMinutes } from './time.js';

/** PRNG déterministe (mulberry32). */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng) {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** Volatilité relative selon la session (Killzones plus actives). */
function sessionVol(t) {
  const m = nyMinutes(t);
  if (m >= 420 && m < 660) return 1.6;
  if (m >= 120 && m < 300) return 1.3;
  if (m >= 1200) return 0.7;
  return 0.9;
}

function nextCandle(prev, t, rng, state) {
  const vol = state.baseVol * sessionVol(t);
  if (rng() < 0.04) state.drift = (rng() - 0.5) * vol * 0.6;
  const o = prev ? prev.c : state.base;
  const steps = 6;
  let price = o;
  let h = o;
  let l = o;
  for (let s = 0; s < steps; s += 1) {
    price += state.drift / steps + gaussian(rng) * vol / Math.sqrt(steps);
    price += (state.base - price) * 0.0015;
    h = Math.max(h, price);
    l = Math.min(l, price);
  }
  const wick = Math.abs(gaussian(rng)) * vol * 0.35;
  return { t, o, h: h + wick * rng(), l: l - wick * rng(), c: price };
}

/** Génère `count` bougies M15 se terminant à la bougie contenant `endTime`. */
export function generateCandles({ count = 400, endTime = Date.now(), base = 2650, seed = 42, baseVol = 2.2 } = {}) {
  const rng = createRng(seed);
  const state = { base, baseVol, drift: 0 };
  const lastOpen = Math.floor(endTime / M15_MS) * M15_MS;
  const candles = [];
  for (let k = count - 1; k >= 0; k -= 1) {
    candles.push(nextCandle(candles[candles.length - 1], lastOpen - k * M15_MS, rng, state));
  }
  return candles.map((c) => roundCandle(c));
}

function roundCandle(c) {
  const r = (v) => Math.round(v * 100) / 100;
  return { t: c.t, o: r(c.o), h: r(c.h), l: r(c.l), c: r(c.c) };
}

/** Fait évoluer la dernière bougie (tick) ou ouvre une nouvelle bougie M15 si nécessaire. */
export function simulateTick(candles, now, rng, baseVol = 2.2) {
  const last = candles[candles.length - 1];
  const open = Math.floor(now / M15_MS) * M15_MS;
  const move = gaussian(rng) * baseVol * sessionVol(now) * 0.18;
  if (open > last.t) {
    const c = last.c;
    return [...candles.slice(1), roundCandle({ t: open, o: c, h: c, l: c, c })];
  }
  const price = last.c + move;
  const updated = roundCandle({ ...last, c: price, h: Math.max(last.h, price), l: Math.min(last.l, price) });
  return [...candles.slice(0, -1), updated];
}
