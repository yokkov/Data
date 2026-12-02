'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { emaSeries, rsiSeries, atrSeries, h4RegimeSeries, liquiditySeries, buildSeries } = require('../lab/series.js');
const { stepPosition, openFromSignal, runConfig } = require('../lab/executor.js');
const { evaluate, stats } = require('../lab/evaluate.js');
const E = require('../js/engine.js');

const H = 3600 * 1000;
const start = Date.parse('2026-11-02T00:00:00Z'); // Monday
const wave = (n) => Array.from({ length: n }, (_, i) => {
  const b = 3500 + Math.sin(i / 5) * 20 + i * 0.1;
  return { t: start + i * H, o: b - 1, h: b + 3, l: b - 3, c: b };
});

test('lab indicator series match the engine on the last candle', () => {
  const c = wave(200);
  const closes = c.map((k) => k.c);
  assert.ok(Math.abs(emaSeries(closes, 20)[199] - E.ema(closes, 20)[199]) < 1e-9);
  assert.ok(Math.abs(rsiSeries(closes, 14)[199] - E.rsi(closes, 14)) < 1e-9);
  assert.ok(Math.abs(atrSeries(c, 14)[199] - E.atr(c, 14)) < 1e-9);
});

test('series never look ahead: values up to i are unchanged when later candles change', () => {
  const a = wave(400);
  const b = a.slice(0, 300).concat(a.slice(300).map((k) => Object.assign({}, k, { h: k.h + 500, c: k.c + 400 })));
  const sa = buildSeries(a);
  const sb = buildSeries(b);
  for (const i of [100, 250, 299]) {
    assert.equal(sa.ema50[i], sb.ema50[i]);
    assert.equal(sa.atr[i], sb.atr[i]);
    assert.equal(sa.regime[i], sb.regime[i]);
    assert.deepEqual(sa.liq[i], sb.liq[i]);
  }
});

test('H4 regime only uses H4 bars closed by the candle close', () => {
  const c = wave(400);
  const r = h4RegimeSeries(c);
  const changed = c.map((k, i) => (i === 303 ? Object.assign({}, k, { c: k.c + 1000 }) : k));
  // Candle 303 closes the H4 bar 300–303: only from index 303 on may the regime differ.
  assert.deepEqual(h4RegimeSeries(changed).slice(0, 303), r.slice(0, 303));
});

test('Asia range is used only after 08:00 UTC and PDH skips the weekend', () => {
  const c = wave(24 * 8);
  const liq = liquiditySeries(c);
  const at = (iso) => liq[c.findIndex((k) => k.t === Date.parse(iso))];
  assert.equal(at('2026-11-03T06:00:00Z').ash, null);
  assert.notEqual(at('2026-11-03T08:00:00Z').ash, null);
  const mon = at('2026-11-09T10:00:00Z');
  const fri = c.filter((k) => k.t >= Date.parse('2026-11-06T00:00:00Z') && k.t < Date.parse('2026-11-07T00:00:00Z'));
  assert.equal(mon.pdh, Math.max(...fri.map((k) => k.h)));
});

test('PARTIAL banks half at TP1 then the rest at breakeven; TRAIL ratchets the stop', () => {
  const sig = { direction: 'LONG', stop: 98, tp1R: 1.5, tp2R: 3 };
  const p = openFromSignal(sig, 100, 0);
  const S = { atr: [1, 1, 1] };
  const r = stepPosition(p, { o: 100.5, h: 103.2, l: 99.9, c: 101 }, 1, S, { exit: 'PARTIAL' });
  assert.equal(r.reason, 'TP1_PUIS_BE');
  assert.equal(r.closedR, 0.75);
  const t = stepPosition(p, { o: 100.5, h: 103.2, l: 100.2, c: 103 }, 1, S, { exit: 'TRAIL' }).position;
  assert.equal(t.stop, 101);
  assert.equal(t.open, 0.5);
});

test('evaluate applies the protocol on both halves', () => {
  const mk = (i, r) => ({ i, r, direction: i % 2 ? 'LONG' : 'SHORT' });
  const good = Array.from({ length: 120 }, (_, k) => mk(k, k % 3 === 0 ? -1 : 1));
  assert.equal(evaluate(good, 60).validated, true);
  const badSecondHalf = good.map((t) => (t.i >= 60 ? Object.assign({}, t, { r: -Math.abs(t.r) }) : t));
  assert.equal(evaluate(badSecondHalf, 60).validated, false);
  assert.equal(stats([]).n, 0);
});

test('runConfig trades nothing on a flat market', () => {
  const flat = Array.from({ length: 800 }, (_, i) => ({ t: start + i * H, o: 100, h: 100.2, l: 99.8, c: 100 }));
  const S = buildSeries(flat);
  for (const strategy of ['pullback', 'sweep', 'asiaBreakout']) {
    assert.equal(runConfig(S, { strategy, exit: 'BE', costPerOz: 0.4, eventTimes: [] }).length, 0);
  }
});
