'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/macro.js');

const chart = (symbol, price, prev) => JSON.stringify({ chart: { result: [{ meta: { symbol, regularMarketPrice: price, chartPreviousClose: prev, regularMarketTime: 1796244641 } }], error: null } });

test('parseYahooChart reads price and change, wrapped by TinyFish or raw', () => {
  const raw = M.parseYahooChart(chart('DX-Y.NYB', 104.827, 104.72));
  assert.equal(raw.price, 104.827);
  assert.ok(Math.abs(raw.changePct - 0.1022) < 0.001);
  const wrapped = M.parseYahooChart({ results: [{ text: chart('^TNX', 5.076, 5.054) }] });
  assert.ok(Math.abs(wrapped.change - 0.022) < 1e-9);
  assert.equal(M.parseYahooChart('{"chart":{"result":null}}'), null);
});

test('PAYEMS levels become monthly NFP changes and fill the NFP event', () => {
  const csv = 'observation_date,PAYEMS\n2026-09-01,159128\n2026-10-01,159293\n2026-11-01,\n';
  const changes = M.payrollChanges(M.parseFredCsv(csv));
  assert.deepEqual(changes, { '2026-10': 165 });
  const events = [{ id: 'NFP-2026-10', kind: 'NFP', refMonth: '2026-10', actual: null, previous: null }];
  const out = M.applyPayrolls(events, { '2026-09': 60, '2026-10': 165 });
  assert.equal(out[0].actual, 165);
  assert.equal(out[0].previous, 60);
  assert.equal(events[0].actual, null);
});

test('macroReading: weaker dollar and lower yields support gold', () => {
  const dxy = { price: 104, changePct: -0.3 };
  const y = { price: 4.9, change: -0.05 };
  assert.deepEqual(M.macroReading(dxy, y, 'HAUSSIER'), { dollar: 'DOWN', yields: 'DOWN', pressure: 'SOUTIEN', vsBias: 'ALIGNÉ' });
  assert.equal(M.macroReading(dxy, y, 'BAISSIER').vsBias, 'CONTRAIRE');
  assert.equal(M.macroReading({ changePct: 0.05 }, { change: 0.01 }, 'NEUTRE').pressure, 'MIXTE');
  assert.equal(M.macroReading(null, y, 'HAUSSIER'), null);
});
