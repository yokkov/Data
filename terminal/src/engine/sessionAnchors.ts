import type { Candle } from '../types/trading';

export interface SessionAnchor {
  index: number;
  price: number;
}

const DAY_MS = 24 * 3600 * 1000;

/** Offset (ms) of `timeZone` versus UTC at instant `ms`, DST-aware via Intl. */
export function timeZoneOffsetMs(timeZone: string, ms: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** Most recent instant <= atMs at which the local clock in `timeZone` read `hour`:00. */
export function latestLocalHourMs(timeZone: string, hour: number, atMs: number): number {
  const local = new Date(atMs + timeZoneOffsetMs(timeZone, atMs));
  let localTarget = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hour);
  if (localTarget > local.getTime()) localTarget -= DAY_MS;
  // Convert local wall-clock back to UTC; second pass corrects a DST change in between.
  let utc = localTarget - timeZoneOffsetMs(timeZone, localTarget);
  utc = localTarget - timeZoneOffsetMs(timeZone, utc);
  return utc;
}

/**
 * Candle that opens the most recent local `hour`:00 session in `timeZone`
 * (first candle at or after that instant). Null if the history does not reach it.
 */
export function findSessionAnchor(candles: Candle[], timeZone: string, hour: number): SessionAnchor | null {
  if (candles.length === 0) return null;
  const lastMs = candles[candles.length - 1].time * 1000;
  const anchorMs = latestLocalHourMs(timeZone, hour, lastMs);
  if (candles[0].time * 1000 > anchorMs) return null;

  const index = candles.findIndex((c) => c.time * 1000 >= anchorMs);
  return index === -1 ? null : { index, price: candles[index].open };
}

export const findMidnightNyOpen = (candles: Candle[]) => findSessionAnchor(candles, 'America/New_York', 0);
export const findLondonOpen = (candles: Candle[]) => findSessionAnchor(candles, 'Europe/London', 8);
