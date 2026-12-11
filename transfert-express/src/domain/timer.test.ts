import { describe, expect, it } from 'vitest';
import { elapsedSec, pauseTimer, startTimer } from './timer';
import { createTicket } from './tickets';

const base = createTicket(
  { clientName: 'A', clientPhone: '', sourceModel: '', targetModel: '', imei: '', priceEur: 0, input: { source: 'apple', target: 'apple', volume: 'small', critical: [] } },
  new Date(0),
  'T',
);

describe('chronomètre de banc', () => {
  it('cumule les sessions et survit à une pause', () => {
    const t0 = Date.parse('2026-12-11T10:00:00Z');
    const started = { ...base, ...startTimer(base, t0) };
    expect(elapsedSec(started, t0 + 90_000)).toBe(90);
    const paused = { ...started, ...pauseTimer(started, t0 + 90_000) };
    expect(paused.timerStartedAt).toBeNull();
    expect(elapsedSec(paused, t0 + 999_000)).toBe(90);
    const resumed = { ...paused, ...startTimer(paused, t0 + 200_000) };
    expect(elapsedSec(resumed, t0 + 230_000)).toBe(120);
  });

  it('démarrer deux fois ne remet pas le chrono à zéro', () => {
    const t0 = 1_000_000;
    const started = { ...base, ...startTimer(base, t0) };
    expect(startTimer(started, t0 + 5000)).toEqual({});
  });
});
