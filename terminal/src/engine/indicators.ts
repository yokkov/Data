import type { Candle } from '../types/trading';

export const DEFAULT_INDICATOR_PERIOD = 14;

/**
 * Average True Range using Wilder's smoothing.
 * Returns null when there are not enough candles (needs period + 1).
 */
export function computeAtr(candles: Candle[], period = DEFAULT_INDICATOR_PERIOD): number | null {
  if (period < 1 || candles.length < period + 1) return null;

  const trueRanges: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const { high, low } = candles[i];
    const prevClose = candles[i - 1].close;
    trueRanges.push(Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose)));
  }

  let atr = trueRanges.slice(0, period).reduce((sum, tr) => sum + tr, 0) / period;
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }
  return Number(atr.toFixed(2));
}

/**
 * Relative Strength Index using Wilder's smoothing.
 * Returns null when there are not enough candles (needs period + 1).
 */
export function computeRsi(candles: Candle[], period = DEFAULT_INDICATOR_PERIOD): number | null {
  if (period < 1 || candles.length < period + 1) return null;

  const changes = candles.slice(1).map((c, i) => c.close - candles[i].close);
  let avgGain = changes.slice(0, period).reduce((s, d) => s + Math.max(d, 0), 0) / period;
  let avgLoss = changes.slice(0, period).reduce((s, d) => s + Math.max(-d, 0), 0) / period;

  for (let i = period; i < changes.length; i++) {
    avgGain = (avgGain * (period - 1) + Math.max(changes[i], 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-changes[i], 0)) / period;
  }

  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}
