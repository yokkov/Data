import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultCalendar, estimatedNfp, lockState, nextEvent, isNewsImminent, surpriseImpact, createEvent, upsertEvent } from '../js/macro.js';
import { positionSize } from '../js/risk.js';
import { nyToUtc, nyParts } from '../js/time.js';

const MIN = 60 * 1000;
const nfp = nyToUtc(2026, 12, 4, 8, 30);

test('calendrier par défaut contient le NFP du 4 décembre 2026 08:30 NY', () => {
  const events = defaultCalendar(nyToUtc(2026, 12, 2, 12, 0));
  assert.ok(events.some((e) => e.type === 'NFP' && e.t === nfp && e.source === 'BLS'));
  assert.ok(events.some((e) => e.type === 'FOMC'));
  assert.ok(events.every((e, i) => i === 0 || events[i - 1].t <= e.t));
  const estimated = events.filter((e) => e.source.startsWith('ESTIMATION'));
  assert.ok(estimated.length >= 1);
});

test('estimatedNfp renvoie le premier vendredi à 08:30', () => {
  const t = estimatedNfp(2027, 2);
  const p = nyParts(t);
  assert.equal(p.weekday, 5);
  assert.ok(p.day <= 7);
  assert.equal(p.hour, 8);
});

test('NFP_LOCK actif de -30 min à +15 min', () => {
  const events = [createEvent({ type: 'NFP', t: nfp })];
  assert.equal(lockState(nfp - 31 * MIN, events).locked, false);
  assert.equal(lockState(nfp - 30 * MIN, events).phase, 'PRE');
  assert.equal(lockState(nfp + 5 * MIN, events).phase, 'POST');
  assert.equal(lockState(nfp + 14 * MIN, events).releaseIn, MIN);
  assert.equal(lockState(nfp + 15 * MIN, events).locked, false);
});

test('nextEvent et isNewsImminent', () => {
  const events = [createEvent({ type: 'NFP', t: nfp }), createEvent({ type: 'CPI', t: nfp + 86400000 })];
  assert.equal(nextEvent(nfp + 10 * MIN, events).type, 'NFP');
  assert.equal(nextEvent(nfp + 20 * MIN, events).type, 'CPI');
  assert.equal(nextEvent(nfp + 3 * 86400000, events), null);
  assert.equal(isNewsImminent(nfp - 50 * MIN, events), true);
  assert.equal(isNewsImminent(nfp - 90 * MIN, events), false);
});

test('surpriseImpact : NFP fort => baissier XAU, faible => haussier', () => {
  const base = { type: 'NFP', previous: 150, consensus: 180 };
  assert.equal(surpriseImpact({ ...base, actual: 250 }).bias, 'BAISSIER');
  assert.equal(surpriseImpact({ ...base, actual: 90 }).bias, 'HAUSSIER');
  assert.equal(surpriseImpact({ ...base, actual: 180 }).bias, 'NEUTRE');
  assert.equal(surpriseImpact({ ...base, actual: null }).bias, 'EN ATTENTE');
  assert.equal(surpriseImpact({ type: 'POWELL' }).bias, 'NEUTRE');
});

test('createEvent valide les entrées et upsertEvent est immuable', () => {
  assert.throws(() => createEvent({ type: 'BTC', t: 1 }), /inconnu/);
  assert.throws(() => createEvent({ type: 'CPI', t: NaN }), /invalide/);
  const e = createEvent({ type: 'CPI', t: 10 });
  const list = [];
  const next = upsertEvent(list, e);
  assert.equal(list.length, 0);
  assert.equal(upsertEvent(next, { ...e, actual: 3.1 }).length, 1);
});

test('positionSize : 10 000 $ à 1% avec stop de 5 $ => 0.20 lot', () => {
  const r = positionSize({ equity: 10000, riskPct: 1, entry: 2655, stop: 2660 });
  assert.equal(r.lots, 0.2);
  assert.equal(r.riskAmount, 100);
  assert.equal(r.effectiveRisk, 100);
  assert.equal(r.valuePerDollar, 20);
});

test('positionSize arrondit vers le bas et signale le minimum', () => {
  assert.equal(positionSize({ equity: 10000, riskPct: 1, entry: 2655, stop: 2662.3 }).lots, 0.13);
  assert.equal(positionSize({ equity: 100, riskPct: 0.5, entry: 2655, stop: 2675 }).belowMinimum, true);
});

test('positionSize rejette les entrées invalides', () => {
  assert.throws(() => positionSize({ equity: -1, riskPct: 1, entry: 1, stop: 2 }), /positif/);
  assert.throws(() => positionSize({ equity: 1000, riskPct: 9, entry: 1, stop: 2 }), /Risque/);
  assert.throws(() => positionSize({ equity: 1000, riskPct: 1, entry: 2, stop: 2 }), /stop/);
  assert.throws(() => positionSize({ equity: 1000, riskPct: 1, entry: 'a', stop: 2 }), /numériques/);
});
