import type { Candle, DirectionalBias, PremiumDiscountMatrix } from '../types/trading';
import type { RawCandle } from '../market/twelveData';
import { computeAtr, computeRsi } from './indicators';
import { findLondonOpen, findMidnightNyOpen, type SessionAnchor } from './sessionAnchors';
import { detectSetup, detectTrendBias, type SetupDetection, type SetupDirection } from './smcDetection';
import { computePremiumDiscount, getActiveSession } from './xauQuantitativeEngine';

/** FVGs smaller than this fraction of ATR are treated as noise. */
export const MIN_FVG_ATR_FRACTION = 0.1;

export interface MarketView {
  candles: Candle[];
  currentPrice: number;
  setup: SetupDetection;
  htfBias: DirectionalBias;
  atr: number | null;
  rsi: number | null;
  pdMatrix: PremiumDiscountMatrix;
  midnightNy: SessionAnchor | null;
  londonOpen: SessionAnchor | null;
  /** % change since the midnight New York open (the usual "daily" reference for gold). */
  changeSinceNyOpenPct: number | null;
}

export function toChartCandles(raw: RawCandle[]): Candle[] {
  return raw.map((c) => {
    const d = new Date(c.time * 1000);
    return {
      ...c,
      label: `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`,
      session: getActiveSession(d),
    };
  });
}

export function buildMarketView(
  candles: Candle[],
  htfCandles: Candle[],
  scenario: SetupDirection
): MarketView {
  if (candles.length === 0) {
    throw new Error('buildMarketView requires at least one candle');
  }

  const currentPrice = candles[candles.length - 1].close;
  const atr = computeAtr(candles);
  const setup = detectSetup(candles, scenario, {
    minFvgSize: atr !== null ? atr * MIN_FVG_ATR_FRACTION : 0,
  });
  const midnightNy = findMidnightNyOpen(candles);

  return {
    candles,
    currentPrice,
    setup,
    htfBias: detectTrendBias(htfCandles),
    atr,
    rsi: computeRsi(candles),
    pdMatrix: computePremiumDiscount(setup.dealingRange.high, setup.dealingRange.low, currentPrice),
    midnightNy,
    londonOpen: findLondonOpen(candles),
    changeSinceNyOpenPct: midnightNy
      ? Number((((currentPrice - midnightNy.price) / midnightNy.price) * 100).toFixed(2))
      : null,
  };
}
