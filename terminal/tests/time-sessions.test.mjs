import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nyToUtc, nyParts, tradingDayKey, formatDuration, formatClock, nyMinutes } from '../js/time.js';
import { getSession, isMarketOpen } from '../js/sessions.js';

test('nyToUtc gère heure d\'hiver et heure d\'été', () => {
  assert.equal(nyToUtc(2026, 12, 4, 8, 30), Date.UTC(2026, 11, 4, 13, 30));
  assert.equal(nyToUtc(2026, 7, 1, 8, 30), Date.UTC(2026, 6, 1, 12, 30));
});

test('nyParts renvoie le jour de semaine NY', () => {
  assert.equal(nyParts(nyToUtc(2026, 12, 4, 8, 30)).weekday, 5);
  assert.equal(nyMinutes(nyToUtc(2026, 12, 4, 0, 0)), 0);
});

test('le jour de trading bascule à 17:00 New York', () => {
  assert.equal(tradingDayKey(nyToUtc(2026, 12, 2, 16, 59)), '2026-12-02');
  assert.equal(tradingDayKey(nyToUtc(2026, 12, 2, 17, 0)), '2026-12-03');
});

test('getSession identifie les killzones', () => {
  assert.equal(getSession(nyToUtc(2026, 12, 2, 3, 0)).label, 'LONDON KILLZONE');
  assert.equal(getSession(nyToUtc(2026, 12, 2, 8, 0)).label, 'NY KILLZONE');
  assert.equal(getSession(nyToUtc(2026, 12, 2, 21, 0)).label, 'ASIA');
  assert.equal(getSession(nyToUtc(2026, 12, 2, 12, 0)).label, 'OFF-HOURS');
});

test('marché fermé le week-end et pendant la pause 17h-18h', () => {
  assert.equal(isMarketOpen(nyToUtc(2026, 12, 5, 12, 0)), false);
  assert.equal(isMarketOpen(nyToUtc(2026, 12, 4, 17, 30)), false);
  assert.equal(isMarketOpen(nyToUtc(2026, 12, 6, 17, 0)), false);
  assert.equal(isMarketOpen(nyToUtc(2026, 12, 6, 18, 30)), true);
  assert.equal(isMarketOpen(nyToUtc(2026, 12, 2, 17, 30)), false);
  assert.equal(getSession(nyToUtc(2026, 12, 5, 12, 0)).marketOpen, false);
});

test('formatDuration et formatClock', () => {
  assert.equal(formatDuration(3_725_000), '01h 02m 05s');
  assert.equal(formatDuration(90_061_000), '1j 01h 01m');
  assert.equal(formatDuration(-5), '00h 00m 00s');
  assert.equal(formatClock(nyToUtc(2026, 12, 2, 14, 28)), '14:28:00');
});
