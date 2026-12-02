import type { Candle, DirectionalBias, InstitutionalZone, LiquidityPool } from '../types/trading';

/**
 * Smart Money Concepts detection on real OHLC data.
 *
 * Every function here is pure and only looks at candles that are already closed
 * at the point of evaluation: a swing point at index i is only usable once the
 * `strength` candles to its right have printed (no look-ahead bias).
 */

export const DEFAULT_SWING_STRENGTH = 2;
/** Fallback dealing-range lookback when no liquidity sweep is found. */
export const DEFAULT_RANGE_LOOKBACK = 40;

export type SetupDirection = 'BULLISH' | 'BEARISH';

export interface SwingPoint {
  index: number;
  price: number;
  kind: 'HIGH' | 'LOW';
}

export interface LiquiditySweep {
  side: 'BSL' | 'SSL';
  level: number;
  swingIndex: number;
  sweepIndex: number;
  /** Wick extreme of the sweep candle (low for SSL, high for BSL). */
  wickExtreme: number;
}

export interface StructureBreak {
  direction: SetupDirection;
  kind: 'BOS' | 'MSS';
  level: number;
  swingIndex: number;
  breakIndex: number;
}

export interface SetupDetection {
  direction: SetupDirection;
  sweep: LiquiditySweep | null;
  structureShift: StructureBreak | null;
  pools: LiquidityPool[];
  zones: InstitutionalZone[];
  dealingRange: { high: number; low: number };
}

export function findSwingPoints(
  candles: Candle[],
  strength = DEFAULT_SWING_STRENGTH
): SwingPoint[] {
  const swings: SwingPoint[] = [];
  for (let i = strength; i < candles.length - strength; i++) {
    const left = candles.slice(i - strength, i);
    const right = candles.slice(i + 1, i + 1 + strength);
    const { high, low } = candles[i];

    if (left.every((c) => c.high < high) && right.every((c) => c.high <= high)) {
      swings.push({ index: i, price: high, kind: 'HIGH' });
    }
    if (left.every((c) => c.low > low) && right.every((c) => c.low >= low)) {
      swings.push({ index: i, price: low, kind: 'LOW' });
    }
  }
  return swings;
}

/**
 * A sweep is the first candle that trades beyond a confirmed swing and closes back
 * inside it. If a candle closes beyond the swing first, the level was broken, not swept.
 */
export function detectLiquiditySweeps(
  candles: Candle[],
  swings: SwingPoint[],
  strength = DEFAULT_SWING_STRENGTH
): LiquiditySweep[] {
  const sweeps: LiquiditySweep[] = [];
  for (const swing of swings) {
    const isHigh = swing.kind === 'HIGH';
    for (let j = swing.index + strength + 1; j < candles.length; j++) {
      const c = candles[j];
      const closedBeyond = isHigh ? c.close > swing.price : c.close < swing.price;
      if (closedBeyond) break;
      const wickedBeyond = isHigh ? c.high > swing.price : c.low < swing.price;
      if (wickedBeyond) {
        sweeps.push({
          side: isHigh ? 'BSL' : 'SSL',
          level: swing.price,
          swingIndex: swing.index,
          sweepIndex: j,
          wickExtreme: isHigh ? c.high : c.low,
        });
        break;
      }
    }
  }
  return sweeps.sort((a, b) => a.sweepIndex - b.sweepIndex);
}

/**
 * Walks candles in order and records every close beyond the latest confirmed swing.
 * A break against the prevailing trend is an MSS (CHoCH); with the trend it is a BOS.
 */
export function detectStructureBreaks(
  candles: Candle[],
  swings: SwingPoint[],
  strength = DEFAULT_SWING_STRENGTH
): StructureBreak[] {
  const breaks: StructureBreak[] = [];
  let trend: DirectionalBias = 'NEUTRAL';
  let lastHigh: SwingPoint | null = null;
  let lastLow: SwingPoint | null = null;
  let highBroken = false;
  let lowBroken = false;

  for (let j = 0; j < candles.length; j++) {
    for (const s of swings) {
      if (s.index + strength + 1 !== j) continue;
      if (s.kind === 'HIGH') {
        lastHigh = s;
        highBroken = false;
      } else {
        lastLow = s;
        lowBroken = false;
      }
    }

    const { close } = candles[j];
    if (lastHigh && !highBroken && close > lastHigh.price) {
      breaks.push({
        direction: 'BULLISH',
        kind: trend === 'BEARISH' ? 'MSS' : 'BOS',
        level: lastHigh.price,
        swingIndex: lastHigh.index,
        breakIndex: j,
      });
      trend = 'BULLISH';
      highBroken = true;
    }
    if (lastLow && !lowBroken && close < lastLow.price) {
      breaks.push({
        direction: 'BEARISH',
        kind: trend === 'BULLISH' ? 'MSS' : 'BOS',
        level: lastLow.price,
        swingIndex: lastLow.index,
        breakIndex: j,
      });
      trend = 'BEARISH';
      lowBroken = true;
    }
  }
  return breaks;
}

/** Trend bias = direction of the most recent structure break. */
export function detectTrendBias(
  candles: Candle[],
  strength = DEFAULT_SWING_STRENGTH
): DirectionalBias {
  const breaks = detectStructureBreaks(candles, findSwingPoints(candles, strength), strength);
  return breaks.length > 0 ? breaks[breaks.length - 1].direction : 'NEUTRAL';
}

/**
 * Three-candle imbalances. A gap is mitigated once a later candle fills it completely.
 */
export function detectFairValueGaps(candles: Candle[], minSize = 0): InstitutionalZone[] {
  const zones: InstitutionalZone[] = [];
  const lastIndex = candles.length - 1;

  for (let i = 2; i < candles.length; i++) {
    const first = candles[i - 2];
    const third = candles[i];

    if (third.low > first.high && third.low - first.high >= minSize) {
      const bottom = first.high;
      const top = third.low;
      const filledAt = findIndexAfter(candles, i, (c) => c.low <= bottom);
      zones.push(
        buildZone('FVG', 'BULLISH', `Bullish FVG`, top, bottom, i - 1, filledAt ?? lastIndex, filledAt !== null)
      );
    }
    if (third.high < first.low && first.low - third.high >= minSize) {
      const top = first.low;
      const bottom = third.high;
      const filledAt = findIndexAfter(candles, i, (c) => c.high >= top);
      zones.push(
        buildZone('FVG', 'BEARISH', `Bearish FVG`, top, bottom, i - 1, filledAt ?? lastIndex, filledAt !== null)
      );
    }
  }
  return zones;
}

/**
 * Order block = last opposite-coloured candle before the displacement that broke structure.
 * It is invalidated once a later candle closes through it.
 */
export function findOrderBlock(
  candles: Candle[],
  direction: SetupDirection,
  fromIndex: number,
  breakIndex: number
): InstitutionalZone | null {
  const isBull = direction === 'BULLISH';
  for (let i = breakIndex - 1; i >= fromIndex; i--) {
    const c = candles[i];
    const isOpposite = isBull ? c.close < c.open : c.close > c.open;
    if (!isOpposite) continue;

    const invalidatedAt = findIndexAfter(candles, breakIndex, (later) =>
      isBull ? later.close < c.low : later.close > c.high
    );
    return buildZone(
      'OB',
      direction,
      `${isBull ? 'Bullish' : 'Bearish'} Order Block`,
      c.high,
      c.low,
      i,
      invalidatedAt ?? candles.length - 1,
      invalidatedAt !== null
    );
  }
  return null;
}

/**
 * Detects the ICT sequence for one direction on real candles:
 * liquidity sweep -> structure shift -> OB / FVG left by the displacement.
 * Missing steps are reported as null / empty, never invented.
 */
export function detectSetup(
  candles: Candle[],
  direction: SetupDirection,
  options: { strength?: number; minFvgSize?: number; rangeLookback?: number } = {}
): SetupDetection {
  const strength = options.strength ?? DEFAULT_SWING_STRENGTH;
  const isBull = direction === 'BULLISH';

  if (candles.length === 0) {
    return { direction, sweep: null, structureShift: null, pools: [], zones: [], dealingRange: { high: 0, low: 0 } };
  }

  const swings = findSwingPoints(candles, strength);
  const sweeps = detectLiquiditySweeps(candles, swings, strength).filter(
    (s) => s.side === (isBull ? 'SSL' : 'BSL')
  );
  const sweep = latestValidSweep(candles, sweeps, isBull);

  const structureShift = sweep
    ? detectStructureBreaks(candles, swings, strength).find(
        (b) => b.direction === direction && b.breakIndex > sweep.sweepIndex
      ) ?? null
    : null;

  const zones: InstitutionalZone[] = [];
  if (sweep && structureShift) {
    const fvgs = detectFairValueGaps(candles, options.minFvgSize ?? 0).filter(
      (z) =>
        z.direction === direction &&
        z.startIndex >= sweep.sweepIndex &&
        z.startIndex <= structureShift.breakIndex + 1
    );
    zones.push(...fvgs);
    const ob = findOrderBlock(candles, direction, sweep.sweepIndex, structureShift.breakIndex);
    if (ob) zones.push(ob);
  }

  const rangeStart = sweep
    ? sweep.sweepIndex
    : Math.max(0, candles.length - (options.rangeLookback ?? DEFAULT_RANGE_LOOKBACK));
  const rangeCandles = candles.slice(rangeStart);
  const dealingRange = {
    high: Math.max(...rangeCandles.map((c) => c.high)),
    low: Math.min(...rangeCandles.map((c) => c.low)),
  };

  return {
    direction,
    sweep,
    structureShift,
    pools: buildPools(candles, swings, sweep, isBull),
    zones,
    dealingRange,
  };
}

/** Latest sweep whose wick extreme has not been closed through since (setup still alive). */
function latestValidSweep(
  candles: Candle[],
  sweeps: LiquiditySweep[],
  isBull: boolean
): LiquiditySweep | null {
  for (let k = sweeps.length - 1; k >= 0; k--) {
    const s = sweeps[k];
    const invalidated = candles
      .slice(s.sweepIndex + 1)
      .some((c) => (isBull ? c.close < s.wickExtreme : c.close > s.wickExtreme));
    if (!invalidated) return s;
  }
  return null;
}

/**
 * Targets are intact swing levels on the opposite side of price:
 * INTERNAL = nearest one, EXTERNAL = farthest one.
 */
function buildPools(
  candles: Candle[],
  swings: SwingPoint[],
  sweep: LiquiditySweep | null,
  isBull: boolean
): LiquidityPool[] {
  const pools: LiquidityPool[] = [];
  if (sweep) {
    pools.push({
      id: `swept-${sweep.swingIndex}`,
      type: sweep.side,
      role: 'SWEPT',
      label: `${sweep.side} balayée`,
      price: round2(sweep.level),
      swept: true,
      sweepCandleIndex: sweep.sweepIndex,
    });
  }

  const currentPrice = candles[candles.length - 1].close;
  const targetKind = isBull ? 'HIGH' : 'LOW';
  const intact = swings
    .filter((s) => s.kind === targetKind)
    .filter((s) => (isBull ? s.price > currentPrice : s.price < currentPrice))
    .filter((s) =>
      candles.slice(s.index + 1).every((c) => (isBull ? c.high <= s.price : c.low >= s.price))
    )
    .sort((a, b) => (isBull ? a.price - b.price : b.price - a.price));

  const side = isBull ? 'BSL' : 'SSL';
  if (intact.length > 0) {
    const nearest = intact[0];
    pools.push({
      id: `internal-${nearest.index}`,
      type: side,
      role: 'INTERNAL',
      label: `${side} interne (swing)`,
      price: round2(nearest.price),
      swept: false,
    });
  }
  if (intact.length > 1) {
    const farthest = intact[intact.length - 1];
    pools.push({
      id: `external-${farthest.index}`,
      type: side,
      role: 'EXTERNAL',
      label: `${side} externe (swing)`,
      price: round2(farthest.price),
      swept: false,
    });
  }
  return pools;
}

function findIndexAfter(
  candles: Candle[],
  afterIndex: number,
  predicate: (c: Candle) => boolean
): number | null {
  for (let j = afterIndex + 1; j < candles.length; j++) {
    if (predicate(candles[j])) return j;
  }
  return null;
}

function buildZone(
  kind: InstitutionalZone['kind'],
  direction: SetupDirection,
  label: string,
  top: number,
  bottom: number,
  startIndex: number,
  endIndex: number,
  mitigated: boolean
): InstitutionalZone {
  return {
    id: `${kind.toLowerCase()}-${direction.toLowerCase()}-${startIndex}`,
    kind,
    direction,
    label,
    top: round2(top),
    bottom: round2(bottom),
    startIndex,
    endIndex,
    mitigated,
  };
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}
