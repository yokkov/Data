// Détection Smart Money Concepts : swings, pools de liquidité, sweeps, MSS, FVG, OB.
import { SWING_LOOKBACK, DISPLACEMENT_ATR, SWEEP_LOOKBACK } from './config.js';
import { tradingDayKey, nyMinutes } from './time.js';
import { ASIA_START_MIN, MIDNIGHT_OPEN_MIN, LONDON_OPEN_MIN } from './sessions.js';

/** Swings fractals confirmés (lookback bougies de chaque côté). */
export function findSwings(candles, lb = SWING_LOOKBACK) {
  const highs = [];
  const lows = [];
  for (let i = lb; i < candles.length - lb; i += 1) {
    let isHigh = true;
    let isLow = true;
    for (let k = 1; k <= lb; k += 1) {
      if (candles[i - k].h >= candles[i].h || candles[i + k].h > candles[i].h) isHigh = false;
      if (candles[i - k].l <= candles[i].l || candles[i + k].l < candles[i].l) isLow = false;
    }
    if (isHigh) highs.push({ i, price: candles[i].h });
    if (isLow) lows.push({ i, price: candles[i].l });
  }
  return { highs, lows };
}

/** Regroupe les swings quasi égaux (EQH / EQL). */
export function equalLevels(points, tolerance, pick = Math.max) {
  const levels = [];
  for (let a = 0; a < points.length; a += 1) {
    const group = points.filter((p) => Math.abs(p.price - points[a].price) <= tolerance);
    if (group.length < 2) continue;
    const price = pick(...group.map((p) => p.price));
    const formedAt = Math.max(...group.map((p) => p.i));
    if (!levels.some((l) => Math.abs(l.price - price) <= tolerance)) {
      levels.push({ price, count: group.length, formedAt });
    }
  }
  return levels;
}

/** Niveaux horaires institutionnels : Asia H/L, PDH/PDL, Midnight Open, London Open. */
export function sessionLevels(candles) {
  if (!candles.length) return {};
  const keys = candles.map((c) => tradingDayKey(c.t));
  const current = keys[keys.length - 1];
  const previous = [...new Set(keys)].filter((k) => k < current).pop();
  const today = candles.filter((_, i) => keys[i] === current);
  const prevDay = candles.filter((_, i) => keys[i] === previous);
  const asia = today.filter((c) => nyMinutes(c.t) >= ASIA_START_MIN);
  const openAt = (min) => today.find((c) => nyMinutes(c.t) === min)?.o ?? null;
  const asiaEnd = asia.length ? candles.indexOf(asia[asia.length - 1]) : -1;
  return {
    asiaHigh: asia.length ? Math.max(...asia.map((c) => c.h)) : null,
    asiaLow: asia.length ? Math.min(...asia.map((c) => c.l)) : null,
    asiaEnd,
    pdh: prevDay.length ? Math.max(...prevDay.map((c) => c.h)) : null,
    pdl: prevDay.length ? Math.min(...prevDay.map((c) => c.l)) : null,
    pdEnd: prevDay.length ? candles.indexOf(prevDay[prevDay.length - 1]) : -1,
    midnightOpen: openAt(MIDNIGHT_OPEN_MIN),
    londonOpen: openAt(LONDON_OPEN_MIN),
  };
}

/** Construit la liste des pools BSL (au-dessus) et SSL (en dessous). */
export function liquidityPools(candles, swings, levels, tolerance) {
  const pools = [];
  const add = (type, label, price, formedAt) => {
    if (price !== null && price !== undefined) pools.push({ type, label, price, formedAt });
  };
  add('BSL', 'ASIA HIGH', levels.asiaHigh, levels.asiaEnd);
  add('SSL', 'ASIA LOW', levels.asiaLow, levels.asiaEnd);
  add('BSL', 'PDH', levels.pdh, levels.pdEnd);
  add('SSL', 'PDL', levels.pdl, levels.pdEnd);
  equalLevels(swings.highs, tolerance, Math.max).forEach((l) => add('BSL', `EQH x${l.count}`, l.price, l.formedAt));
  equalLevels(swings.lows, tolerance, Math.min).forEach((l) => add('SSL', `EQL x${l.count}`, l.price, l.formedAt));
  // Un pool cassé par une clôture n'est plus de la liquidité disponible.
  return pools.filter((p) => !candles.slice(p.formedAt + 1)
    .some((c) => (p.type === 'BSL' ? c.c > p.price : c.c < p.price)));
}

/**
 * Sweep = mèche au-delà d'un pool (nouvel extrême local) puis clôture de retour
 * à l'intérieur, sans clôture ultérieure au-delà du niveau (sinon c'est une cassure).
 */
export function detectSweep(candles, pools, lookback = SWEEP_LOOKBACK) {
  const from = Math.max(0, candles.length - lookback);
  for (let i = candles.length - 1; i >= from; i -= 1) {
    const c = candles[i];
    const prior = candles.slice(Math.max(0, i - lookback), i);
    const isNewHigh = prior.every((x) => c.h >= x.h);
    const isNewLow = prior.every((x) => c.l <= x.l);
    for (const pool of pools) {
      if (pool.formedAt >= i) continue;
      const isBsl = pool.type === 'BSL';
      if (isBsl ? !isNewHigh : !isNewLow) continue;
      const pierced = isBsl ? c.h > pool.price && c.c < pool.price : c.l < pool.price && c.c > pool.price;
      if (!pierced) continue;
      const after = candles.slice(i + 1);
      const broken = after.some((x) => (isBsl ? x.c > pool.price : x.c < pool.price));
      if (broken) continue;
      const extreme = isBsl
        ? Math.max(c.h, ...after.map((x) => x.h))
        : Math.min(c.l, ...after.map((x) => x.l));
      return { side: pool.type, pool, index: i, extreme, direction: isBsl ? 'SHORT' : 'LONG' };
    }
  }
  return null;
}

/** MSS / CHoCH : clôture au-delà du dernier swing opposé après le sweep, avec déplacement. */
export function detectMSS(candles, sweep, swings, atrValue) {
  if (!sweep) return null;
  const isShort = sweep.direction === 'SHORT';
  const refs = (isShort ? swings.lows : swings.highs).filter((s) => s.i < sweep.index);
  const ref = refs[refs.length - 1];
  if (!ref) return null;
  for (let j = sweep.index + 1; j < candles.length; j += 1) {
    const c = candles[j];
    const broke = isShort ? c.c < ref.price : c.c > ref.price;
    if (!broke) continue;
    const body = Math.abs(c.c - c.o);
    const displacement = body >= DISPLACEMENT_ATR * atrValue;
    return { index: j, level: ref.price, displacement, type: displacement ? 'MSS' : 'CHoCH' };
  }
  return null;
}

/** Fair Value Gaps dans la direction donnée, non comblés, entre from et la fin. */
export function findFVGs(candles, from, direction) {
  const gaps = [];
  for (let i = Math.max(2, from); i < candles.length; i += 1) {
    const a = candles[i - 2];
    const c = candles[i];
    const gap = direction === 'SHORT'
      ? (a.l > c.h ? { top: a.l, bottom: c.h } : null)
      : (a.h < c.l ? { top: c.l, bottom: a.h } : null);
    if (!gap) continue;
    const later = candles.slice(i + 1);
    const filled = later.some((x) => (direction === 'SHORT' ? x.h >= gap.top : x.l <= gap.bottom));
    if (!filled) gaps.push({ ...gap, index: i - 1 });
  }
  return gaps;
}

/** Order Block : dernière bougie opposée avant le déplacement. */
export function findOrderBlock(candles, sweep, mss) {
  if (!sweep || !mss) return null;
  const isShort = sweep.direction === 'SHORT';
  for (let i = mss.index - 1; i >= Math.max(0, sweep.index - 2); i -= 1) {
    const c = candles[i];
    const opposite = isShort ? c.c > c.o : c.c < c.o;
    if (opposite) return { top: c.h, bottom: c.l, index: i };
  }
  return null;
}

/** Matrice Premium / Discount sur le range actif (Fibonacci 0-50-100). */
export function dealingRange(candles, sweep) {
  if (!sweep) return null;
  const leg = candles.slice(sweep.index);
  const high = Math.max(...leg.map((c) => c.h));
  const low = Math.min(...leg.map((c) => c.l));
  return { high, low, eq: (high + low) / 2 };
}

/** Position d'un prix dans le range : 0 = bas, 1 = haut. */
export function rangePosition(range, price) {
  if (!range || range.high === range.low) return 0.5;
  return (price - range.low) / (range.high - range.low);
}

export { DISPLACEMENT_ATR };
