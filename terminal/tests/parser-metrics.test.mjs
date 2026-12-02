import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInput, isXauSymbol } from '../js/parser.js';
import { computeMetrics } from '../js/metrics.js';
import { runBacktest } from '../js/backtest.js';
import { generateCandles, simulateTick, createRng } from '../js/sim.js';
import { M15_MS } from '../js/config.js';

test('isXauSymbol accepte uniquement XAU/USD', () => {
  ['XAUUSD', 'XAU/USD', 'OANDA:XAUUSD', 'xauusd', 'FX:XAUUSD.PRO'].forEach((s) => assert.equal(isXauSymbol(s), true, s));
  ['EURUSD', 'BTCUSD', 'XAGUSD', 'AAPL', 42].forEach((s) => assert.equal(isXauSymbol(s), false, String(s)));
});

test('webhook TradingView XAU : extraction des indicateurs', () => {
  const r = parseInput('{"ticker":"OANDA:XAUUSD","close":"2658.40","rsi":71.2,"atr":"12,5","htf_bias":"bearish","dxy":"up"}');
  assert.equal(r.kind, 'webhook');
  assert.deepEqual(r.data, { price: 2658.4, rsi: 71.2, atr: 12.5, htfBias: 'BEARISH', dxy: 'UP' });
});

test('webhook d\'un autre actif rejeté', () => {
  const r = parseInput('{"ticker":"BINANCE:BTCUSDT","close":60000}');
  assert.equal(r.kind, 'error');
  assert.match(r.error, /XAU\/USD uniquement/);
});

test('valeurs clé=valeur et rejet d\'actif dans le texte', () => {
  assert.deepEqual(parseInput('RSI=42.5 ATR: 11.2 VWAP 2650.1 EMA50=2648').data, { rsi: 42.5, atr: 11.2, vwap: 2650.1, ema50: 2648 });
  assert.equal(parseInput('EURUSD RSI=40').kind, 'error');
  assert.equal(parseInput('bonjour').kind, 'error');
});

test('CSV OHLC avec en-tête et lignes invalides', () => {
  const csv = 'time,open,high,low,close\n2026-12-02T10:00:00Z,2650,2655,2648,2652\n2026-12-02T10:15:00Z,2652,2651,2649,2650\n1764669600,2650,2653,2649,2651';
  const r = parseInput(csv);
  assert.equal(r.kind, 'candles');
  assert.equal(r.data.length, 2);
  assert.equal(r.warnings.length, 1);
});

test('JSON tableau et objet candles', () => {
  const arr = [{ t: 1000, o: 1, h: 2, l: 0.5, c: 1.5 }, { t: 1000, o: 1, h: 2, l: 0.5, c: 1.5 }];
  assert.equal(parseInput(JSON.stringify(arr)).data.length, 1);
  assert.equal(parseInput(JSON.stringify({ symbol: 'XAUUSD', candles: arr })).kind, 'candles');
  assert.equal(parseInput('[{"x":1}]').kind, 'error');
});

test('données macro : précédent / consensus / réel', () => {
  const r = parseInput('{"event":"NFP","time":"2026-12-04T13:30:00Z","previous":150,"consensus":180,"actual":210}');
  assert.equal(r.kind, 'macro');
  assert.equal(r.data.t, Date.UTC(2026, 11, 4, 13, 30));
  assert.equal(parseInput('{"event":"GDP"}').kind, 'error');
});

test('entrées invalides', () => {
  assert.equal(parseInput('').kind, 'error');
  assert.equal(parseInput(null).kind, 'error');
  assert.equal(parseInput('{bad').error, 'JSON invalide');
  assert.equal(parseInput('"str"').kind, 'error');
  assert.equal(parseInput('{"foo":1}').kind, 'error');
  assert.equal(parseInput('x'.repeat(600000)).error, 'Entrée trop volumineuse');
});

test('computeMetrics : win rate, profit factor, drawdown', () => {
  const now = Date.UTC(2026, 11, 2, 15);
  const trades = [
    { pnl: 200, exitTime: now - 3 * 86400000 },
    { pnl: -100, exitTime: now - 2 * 86400000 },
    { pnl: -100, exitTime: now - 86400000 },
    { pnl: 300, exitTime: now - 1000 },
  ];
  const m = computeMetrics(trades, 10000, now);
  assert.equal(m.equity, 10300);
  assert.equal(m.winRate, 50);
  assert.equal(m.profitFactor, 2.5);
  assert.equal(m.sessionPnl, 300);
  assert.ok(Math.abs(m.maxDrawdownPct - (200 / 10200) * 100) < 1e-9);
  assert.equal(computeMetrics([], 1000).profitFactor, 0);
  assert.equal(computeMetrics([{ pnl: 5, exitTime: 1 }], 1000).profitFactor, Infinity);
});

test('simulation déterministe et ticks', () => {
  const end = Date.UTC(2026, 11, 2, 15, 7);
  const a = generateCandles({ count: 50, endTime: end, seed: 7 });
  const b = generateCandles({ count: 50, endTime: end, seed: 7 });
  assert.deepEqual(a, b);
  assert.equal(a.length, 50);
  assert.equal(a[49].t, Date.UTC(2026, 11, 2, 15, 0));
  assert.ok(a.every((c) => c.h >= Math.max(c.o, c.c) && c.l <= Math.min(c.o, c.c)));
  const rng = createRng(1);
  const ticked = simulateTick(a, end + 1000, rng);
  assert.equal(ticked.length, 50);
  assert.equal(ticked[49].t, a[49].t);
  const rolled = simulateTick(a, a[49].t + M15_MS, rng);
  assert.equal(rolled[49].t, a[49].t + M15_MS);
  assert.equal(rolled[49].o, a[49].c);
});

test('backtest walk-forward produit des trades cohérents', () => {
  const candles = generateCandles({ count: 500, endTime: Date.UTC(2026, 11, 2, 15), seed: 42 });
  const trades = runBacktest(candles, { equity: 10000, riskPct: 1 });
  assert.ok(Array.isArray(trades));
  for (const t of trades) {
    assert.ok(Number.isFinite(t.pnl));
    assert.ok(t.exitTime >= t.entryTime);
    assert.ok(t.lots >= 0.01);
    assert.ok(t.pnl >= -110, `perte bornée au risque (${t.pnl})`);
  }
});
