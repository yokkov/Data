// Lance : node --test tools/analyseur-panic-full/analyse.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} };
new Function('module', code)(mod);
const A = mod.exports;

test('parses a two-line .ips file and unescapes panicString', () => {
  const p = A.parseLog(A.EXAMPLE);
  assert.equal(p.meta.os, 'iPhone OS 18.3.2 (22D82)');
  assert.equal(p.meta.bugType, '210');
  assert.match(p.text, /\nservice returned not alive/);
  assert.match(p.head, /^userspace watchdog timeout/);
});

test('extracts panicString from truncated JSON', () => {
  const p = A.parseLog('{"product":"iPhone15,2","panicString":"panic(cpu 1 caller 0x1): foo\\nbar');
  assert.equal(p.text, 'panic(cpu 1 caller 0x1): foo\nbar');
});

test('keeps plain text (OCR) as is', () => {
  const p = A.parseLog('panic(cpu 0 caller 0xabc): SMC PANIC');
  assert.equal(p.text, 'panic(cpu 0 caller 0xabc): SMC PANIC');
});

test('detects model group and exact device name', () => {
  assert.equal(A.detectModel('"product":"iPhone14,4"'), 'm13');
  assert.equal(A.deviceName('"product":"iPhone14,4"'), 'iPhone 13 mini');
  assert.equal(A.detectModel('iPhone13,2'), 'other');
  assert.equal(A.deviceName('iPhone13,2'), 'iPhone 12');
  assert.equal(A.detectModel('rien'), '');
});

test('missing sensor PRS0 points to charge port and drops the watchdog hint', () => {
  const p = A.parseLog(A.EXAMPLE);
  const r = A.analyse(p.text, 'g13', []);
  assert.equal(r.missing, 'PRS0');
  assert.equal(r.hits.length, 1);
  assert.match(r.hits[0].title, /Connecteur de charge/);
});

test('sensor names outside the missing list are ignored', () => {
  const r = A.analyse('PRS0 mentioned elsewhere', 'g13', []);
  assert.equal(r.hits.length, 0);
});

test('reads SMC codes, including OCR mistakes', () => {
  const vals = A.smcValues('SMC PANIC (S.sensor array 0 is 0x4O000, 0xl0000)').map(v => v.value);
  assert.deepEqual(vals, [0x40000, 0x10000]);
  assert.equal(A.cleanHex(' Ox8OO '), '0x800');
});

test('decodes direct and combined SMC codes', () => {
  assert.deepEqual(A.decode(0x500000, 'g14'), { parts: ['Batterie'], rest: 0, exact: true });
  const c = A.decode(0x4800, 'g13');
  assert.equal(c.exact, false);
  assert.equal(c.parts.length, 2);
  assert.equal(c.rest, 0);
});

test('unknown model flags the code instead of guessing', () => {
  const r = A.analyse('sensor array 1 is 0x800', '', []);
  assert.equal(r.hits.length, 1);
  assert.equal(r.hits[0].conf, 'low');
  assert.match(r.hits[0].basis, /choisis le modèle/);
});

test('workshop rules come first, in order, without duplicates', () => {
  const rules = [{ k: 'ans2', c: 'NAND' }, { k: 'Recoverable', c: 'Carte mère' }, { k: 'ans2', c: 'NAND' }];
  const r = A.analyse('ANS2 Recoverable Panic', 'g13', rules);
  assert.deepEqual(r.hits.slice(0, 2).map(h => h.title), ['NAND', 'Carte mère']);
  assert.equal(r.hits.filter(h => h.mine).length, 2);
});

test('report is plain text with the hits numbered', () => {
  const p = A.parseLog(A.EXAMPLE);
  const r = A.analyse(p.text, 'g13', []);
  const txt = A.report(p, 'g13', r, 'iPhone 13');
  assert.match(txt, /Appareil : iPhone 13/);
  assert.match(txt, /1\. Connecteur de charge/);
});

test('reads hex codes written without 0x when they contain letters', () => {
  assert.deepEqual(A.smcValues('S.sensor array 2 is a1').map(v => v.value), [0xa1]);
});

test('iPhone 13: 0x1800 = charge port + front sensors (iFixit example)', () => {
  const r = A.analyse('S.sensor array 0 is 0x1800', 'g13', []);
  assert.deepEqual(r.hits.map(h => h.title).sort(), ['Connecteur de charge (nappe)', 'Nappe capteurs avant']);
  assert.ok(r.hits.find(h => h.title === 'Nappe capteurs avant').note);
});

test('iPhone 13: 0x4000 is the battery', () => {
  assert.deepEqual(A.decode(0x4000, 'g13').parts, ['Batterie']);
});

test('iPhone 16 Pro: decimal code 3145728 = charge port', () => {
  const r = A.analyse('sensor array 0 is 3145728', 'p16', []);
  assert.equal(r.hits[0].title, 'Connecteur de charge (nappe)');
  assert.equal(r.hits[0].conf, 'high');
});

test('iPhone 14 Pro: 0xC0000 = charge port + front sensors (iFixit example)', () => {
  assert.equal(A.decode(0xc0000, 'p14').parts.length, 2);
});

test('SMC codes keep their position in the log', () => {
  const v = A.smcValues('S.sensor array 0-1 is 0x0, 0x800\nS.sensor array 2 is 0x41');
  assert.deepEqual(v.map(c => [c.array, c.word, c.words]), [['0-1', 2, 2], ['2', 1, 1]]);
  const r = A.analyse('S.sensor array 0-1 is 0x0, 0x800', 'g13', []);
  assert.equal(r.hits[0].pos, 'sensor array 0-1, mot 2/2');
});

test('each hit has signature, candidate part and confirmation tests', () => {
  const r = A.analyse(A.parseLog(A.EXAMPLE).text, 'g13', []);
  const h = r.hits[0];
  assert.ok(h.why && h.title && h.tests.length && h.basis);
  assert.equal(h.conf, 'high');
});

test('hits are sorted: workshop rules, then confidence high → low', () => {
  const t = 'ANS2 panic, no successful checkins, S.sensor array 0 is 0x800';
  const r = A.analyse(t, 'g13', [{ k: 'checkins', c: 'Ma pièce' }]);
  assert.deepEqual(r.hits.map(h => h.mine ? 'mine' : h.conf), ['mine', 'high', 'medium', 'low']);
});

test('software signatures propose software tests', () => {
  const r = A.analyse('Undefined Kernel Instruction', 'g13', []);
  assert.equal(r.hits[0].conf, 'low');
  assert.match(r.hits[0].tests[1], /restaurer/);
});

test('report lists confidence, signature and test for each hit', () => {
  const p = A.parseLog(A.EXAMPLE);
  const txt = A.report(p, 'g13', A.analyse(p.text, 'g13', []), 'iPhone 13');
  assert.match(txt, /confiance élevée/);
  assert.match(txt, /Signature : Capteur PRS0 absent/);
  assert.match(txt, /Test : Inspecter/);
});
