import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, intermarket } from '../js/engine.js';
import { createEvent } from '../js/macro.js';
import { buildReport } from '../js/report.js';
import { bearishScenario, mirror } from './fixtures.mjs';

const candles = bearishScenario();
const now = candles[candles.length - 1].t;

test('analyse : setup baissier validé après sweep Asia High + MSS + FVG premium', () => {
  const a = analyze(candles, { now });
  assert.equal(a.ready, true);
  assert.equal(a.sweep.pool.label, 'ASIA HIGH');
  assert.equal(a.mss.type, 'MSS');
  assert.equal(a.plan.direction, 'SHORT');
  assert.equal(a.plan.entry, 2655.5);
  assert.ok(a.plan.stop > 2662);
  assert.equal(a.plan.tp1, 2644);
  assert.ok(a.plan.rr2 >= 2);
  assert.equal(a.score, 5);
  assert.equal(a.status, 'VALIDATED');
  assert.equal(a.priceState, 'NO_CHASE');
  assert.equal(a.session.label, 'LONDON KILLZONE');
});

test('analyse : biais HTF fourni porte le score à 6/6', () => {
  const a = analyze(candles, { now, htfOverride: 'BEARISH', dxy: 'UP', us10y: 'UP' });
  assert.equal(a.score, 6);
  assert.equal(a.intermarket.verdict, 'CONFLUENCE');
});

test('analyse : NFP imminent => NFP_LOCK et item news en échec', () => {
  const events = [createEvent({ type: 'NFP', t: now + 10 * 60 * 1000 })];
  const a = analyze(candles, { now, events });
  assert.equal(a.status, 'NFP_LOCK');
  assert.equal(a.lock.phase, 'PRE');
  assert.equal(a.checklist.find((c) => c.id === 'news').ok, false);
});

test('analyse : annonce dans 45 min => WATCHING (news non dégagée)', () => {
  const events = [createEvent({ type: 'CPI', t: now + 45 * 60 * 1000 })];
  const a = analyze(candles, { now, events });
  assert.equal(a.lock.locked, false);
  assert.equal(a.status, 'WATCHING');
});

test('analyse : scénario miroir haussier (sweep SSL)', () => {
  const a = analyze(mirror(candles), { now });
  assert.equal(a.sweep.side, 'SSL');
  assert.equal(a.plan.direction, 'LONG');
  assert.equal(a.status, 'VALIDATED');
  assert.ok(a.plan.stop < a.plan.entry && a.plan.tp2 > a.plan.tp1);
});

test('analyse : invalidation si le prix dépasse le stop', () => {
  const last = candles[candles.length - 1];
  const spike = [...candles.slice(0, -1), { ...last, h: 2664, c: 2663.5 }];
  const a = analyze(spike, { now });
  assert.notEqual(a.status, 'VALIDATED');
});

test('analyse : historique insuffisant', () => {
  const a = analyze(candles.slice(0, 10), { now });
  assert.equal(a.ready, false);
  assert.match(buildReport(a, { now, mode: 'SIM' }), /indisponible/);
});

test('intermarket : divergence, mixte, N/A', () => {
  assert.equal(intermarket('LONG', 'UP', 'UP').verdict, 'DIVERGENCE');
  assert.equal(intermarket('LONG', 'DOWN', 'UP').verdict, 'MIXTE');
  assert.equal(intermarket(null, 'UP', 'UP').verdict, 'N/A');
  assert.equal(intermarket('SHORT', null, undefined).verdict, 'N/A');
});

test('rapport : structure en 3 sections + disclaimer', () => {
  const events = [createEvent({ type: 'NFP', t: now + 5 * 60 * 1000, previous: 150, consensus: 180, actual: null })];
  const report = buildReport(analyze(candles, { now, events }), { next: events[0], now, mode: 'SIMULATION' });
  assert.match(report, /1\. CONTEXTE MACRO & SESSION/);
  assert.match(report, /2\. LECTURE INSTITUTIONNELLE/);
  assert.match(report, /3\. PLAN D'EXÉCUTION XAU\/USD/);
  assert.match(report, /NFP_LOCK/);
  assert.match(report, /ne constitue pas un conseil/);
  const clear = buildReport(analyze(candles, { now }), { next: null, now, mode: 'SIMULATION' });
  assert.match(clear, /Zone d'entrée/);
  assert.match(clear, /NO CHASING/);
});

test('rapport : pas de sweep => scan', () => {
  const flat = candles.slice(0, 30);
  const a = analyze(flat, { now: flat[29].t });
  const report = buildReport(a, { next: null, now, mode: 'SIM' });
  assert.match(report, /moteur en scan|Pas de plan/);
});
