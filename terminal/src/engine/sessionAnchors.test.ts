import test from 'node:test';
import assert from 'node:assert/strict';
import { findLondonOpen, findMidnightNyOpen, latestLocalHourMs } from './sessionAnchors';
import type { Candle } from '../types/trading';

function hourlyCandles(startUtcMs: number, count: number): Candle[] {
  return Array.from({ length: count }, (_, i) => ({
    time: startUtcMs / 1000 + i * 3600,
    label: String(i),
    open: 4000 + i,
    high: 4001 + i,
    low: 3999 + i,
    close: 4000.5 + i,
    volume: 0,
    session: 'ASIA' as const,
  }));
}

test('latestLocalHourMs follows US daylight saving time for midnight New York', () => {
  // Winter (EST, UTC-5): midnight NY = 05:00 UTC
  assert.equal(
    latestLocalHourMs('America/New_York', 0, Date.UTC(2026, 11, 2, 12)),
    Date.UTC(2026, 11, 2, 5)
  );
  // Summer (EDT, UTC-4): midnight NY = 04:00 UTC
  assert.equal(
    latestLocalHourMs('America/New_York', 0, Date.UTC(2026, 6, 15, 12)),
    Date.UTC(2026, 6, 15, 4)
  );
  // Before today's midnight NY -> previous day's
  assert.equal(
    latestLocalHourMs('America/New_York', 0, Date.UTC(2026, 11, 2, 3)),
    Date.UTC(2026, 11, 1, 5)
  );
});

test('findMidnightNyOpen and findLondonOpen locate the anchor candles in real timestamps', () => {
  const candles = hourlyCandles(Date.UTC(2026, 11, 1, 20), 20); // 20:00 UTC Dec 1 -> 15:00 UTC Dec 2

  const ny = findMidnightNyOpen(candles);
  const ldn = findLondonOpen(candles);

  assert.equal(ny?.index, 9); // 05:00 UTC
  assert.equal(ny?.price, 4009);
  assert.equal(ldn?.index, 12); // 08:00 London = 08:00 UTC in winter
});

test('findSessionAnchor returns null when the history does not reach the anchor', () => {
  const candles = hourlyCandles(Date.UTC(2026, 11, 2, 10), 3);
  assert.equal(findMidnightNyOpen(candles), null);
  assert.equal(findMidnightNyOpen([]), null);
});
