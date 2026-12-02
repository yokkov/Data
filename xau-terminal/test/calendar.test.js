'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/calendar.js');

test('08:30 ET is 13:30 UTC in winter and 12:30 UTC in summer', () => {
  assert.equal(C.easternToUtc('2026-12-04', 8, 30), '2026-12-04T13:30:00.000Z');
  assert.equal(C.easternToUtc('2026-07-02', 8, 30), '2026-07-02T12:30:00.000Z');
});

test('DST switches on the second Sunday of March and the first Sunday of November', () => {
  assert.equal(C.easternOffsetHours('2026-03-07'), 5);
  assert.equal(C.easternOffsetHours('2026-03-08'), 4);
  assert.equal(C.easternOffsetHours('2026-10-31'), 4);
  assert.equal(C.easternOffsetHours('2026-11-01'), 5);
});

test('calendar holds the next NFP, CPI and FOMC with official times', () => {
  const all = C.allEvents();
  const byId = (id) => all.find((e) => e.id === id);
  assert.equal(byId('NFP-2026-11').time, '2026-12-04T13:30:00.000Z');
  assert.equal(byId('CPI-2026-11').time, '2026-12-10T13:30:00.000Z');
  assert.equal(byId('FOMC-2026-12-09').time, '2026-12-09T19:00:00.000Z');
  assert.ok(all.every((e) => e.impact === 'HIGH'));
  assert.equal(new Set(all.map((e) => e.id)).size, all.length);
});

test('shutdown-delayed 2025 releases keep their reference month', () => {
  const ids = C.allEvents().map((e) => e.id);
  assert.ok(ids.includes('NFP-2025-09'));
  assert.ok(ids.includes('CPI-2025-11'));
});
