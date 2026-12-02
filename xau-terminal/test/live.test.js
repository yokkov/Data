'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/live.js');

const SPOT_TEXT = '{"currency":"USD","name":"Gold","price":3664.77002,"symbol":"XAU","updatedAt":"2026-12-02T20:21:16Z"}';

test('parseSpot reads a TinyFish fetch_content envelope', () => {
  const s = L.parseSpot({ results: [{ url: L.SPOT_URL, text: SPOT_TEXT }], errors: [] });
  assert.equal(s.price, 3664.77002);
  assert.equal(s.updatedAt, Date.parse('2026-12-02T20:21:16Z'));
});

test('parseSpot reads raw JSON text and rejects other symbols', () => {
  assert.equal(L.parseSpot(SPOT_TEXT).price, 3664.77002);
  assert.equal(L.parseSpot('{"symbol":"XAG","price":30}'), null);
  assert.equal(L.parseSpot('{"results":[]}'), null);
});

test('parseCandles strips tool-output markers and sorts oldest first', () => {
  const text = '<tool-output server="gemini-mcp">\n[[2000,3,4,2,3.5,0],[1000,1,2,0.5,1.5,1]]\n</tool-output>';
  const c = L.parseCandles(text);
  assert.deepEqual(c.map((k) => k.t), [1000, 2000]);
  assert.deepEqual(c[1], { t: 2000, o: 3, h: 4, l: 2, c: 3.5 });
});

test('parseCandles returns null on garbage', () => {
  assert.equal(L.parseCandles('nope'), null);
  assert.equal(L.parseCandles('[]'), null);
});

test('alignToSpot shifts all candles by the basis', () => {
  const { candles, basis } = L.alignToSpot([{ t: 1, o: 10, h: 12, l: 9, c: 11 }], 15);
  assert.equal(basis, 4);
  assert.deepEqual(candles[0], { t: 1, o: 14, h: 16, l: 13, c: 15 });
});

test('applySpot extends the forming candle immutably', () => {
  const src = [{ t: 1, o: 10, h: 12, l: 9, c: 11 }];
  const out = L.applySpot(src, 13);
  assert.deepEqual(out[0], { t: 1, o: 10, h: 13, l: 9, c: 13 });
  assert.equal(src[0].c, 11);
});

test('payloadOf falls back to the first text block', () => {
  assert.deepEqual(L.payloadOf({ content: [{ type: 'text', text: '[1]' }] }), [1]);
});

test('errorText maps connector codes to actionable French messages', () => {
  assert.match(L.errorText({ code: 'server_not_connected' }, 'Gemini'), /Ajoutez le connecteur Gemini/);
  assert.match(L.errorText({ code: 'needs_reauth' }, 'TinyFish'), /Reconnectez TinyFish/);
});
