import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateXauPositionSize,
  computeAccountMetricsFromTrades,
  computeMacroImpact,
  computePremiumDiscount,
  evaluateInstitutionalSetup,
  evaluateNfpLock,
  generateDeterministicXauCandles,
  getActiveSession,
  parseTradingViewInput,
} from './xauQuantitativeEngine';
import type { InstitutionalZone, LiquidityPool, MacroEvent, NfpLockStatus } from '../types/trading';

test('getActiveSession identifies Asia, London Killzone, NY Killzone, and Off-Hours', () => {
  assert.equal(getActiveSession(new Date('2026-12-02T03:30:00Z')), 'ASIA');
  assert.equal(getActiveSession(new Date('2026-12-02T08:15:00Z')), 'LONDON KILLZONE');
  assert.equal(getActiveSession(new Date('2026-12-02T14:30:00Z')), 'NY KILLZONE');
  assert.equal(getActiveSession(new Date('2026-12-02T20:00:00Z')), 'OFF-HOURS');
});

test('evaluateNfpLock activates -30m before and +15m after high-impact US news', () => {
  const nfpTime = Date.UTC(2026, 11, 4, 13, 30, 0);
  const events: MacroEvent[] = [
    {
      id: 'nfp-1',
      title: 'US Non-Farm Payrolls (NFP)',
      category: 'NFP',
      impact: 'HIGH',
      timestampMs: nfpTime,
      previous: '185K',
      consensus: '190K',
      actual: null,
      xauImpact: 'Neutre',
    },
  ];

  // 35 min before -> unlocked
  assert.equal(evaluateNfpLock(events, nfpTime - 35 * 60000).locked, false);
  // 30 min before -> locked
  const preLock = evaluateNfpLock(events, nfpTime - 30 * 60000);
  assert.equal(preLock.locked, true);
  assert.equal(preLock.modeLabel, 'NFP_LOCK / VOLATILITÉ EXTRÊME');
  // 15 min after -> locked
  assert.equal(evaluateNfpLock(events, nfpTime + 15 * 60000).locked, true);
  // 16 min after -> unlocked
  assert.equal(evaluateNfpLock(events, nfpTime + 16 * 60000).locked, false);
});

test('computeMacroImpact derives Haussier/Baissier/Neutre XAU impact correctly', () => {
  assert.equal(computeMacroImpact('185K', '190K', '245K'), 'Baissier');
  assert.equal(computeMacroImpact('185K', '190K', '120K'), 'Haussier');
  assert.equal(computeMacroImpact('190K', '190K', '191K'), 'Neutre');
});

test('computeMacroImpact flips the sign for inverse indicators (unemployment, jobless claims)', () => {
  assert.equal(computeMacroImpact('4.1%', '4.1%', '4.4%', 'US Unemployment Rate'), 'Haussier');
  assert.equal(computeMacroImpact('4.1%', '4.1%', '3.8%', 'US Unemployment Rate'), 'Baissier');
  assert.equal(computeMacroImpact('220K', '225K', '260K', 'Initial Jobless Claims'), 'Haussier');
  assert.equal(computeMacroImpact('3.3%', '3.2%', '3.6%', 'US Core CPI (YoY)'), 'Baissier');
});

test('computePremiumDiscount enforces Discount for Longs and Premium for Shorts', () => {
  const discount = computePremiumDiscount(2680, 2640, 2650);
  assert.equal(discount.zone, 'DISCOUNT');
  assert.equal(discount.longAllowed, true);
  assert.equal(discount.shortAllowed, false);

  const premium = computePremiumDiscount(2680, 2640, 2672);
  assert.equal(premium.zone, 'PREMIUM');
  assert.equal(premium.longAllowed, false);
  assert.equal(premium.shortAllowed, true);
});

test('calculateXauPositionSize computes exact XAU/USD lots and respects NFP lock', () => {
  const res = calculateXauPositionSize({
    equity: 100000,
    riskPercent: 1,
    entryPrice: 2650,
    stopLossPrice: 2645, // $5 stop -> $500 per 1.00 lot -> 2.00 lots for $1000 risk
    tp1Price: 2660,
    tp2Price: 2670,
    nfpLocked: false,
  });
  assert.equal(res.riskDollars, 1000);
  assert.equal(res.stopDistancePoints, 5);
  assert.equal(res.lotSize, 2);
  assert.equal(res.potentialProfitTp1, 2000);
  assert.equal(res.potentialProfitTp2, 4000);
  assert.equal(res.canExecute, true);

  const lockedRes = calculateXauPositionSize({
    equity: 100000,
    riskPercent: 1,
    entryPrice: 2650,
    stopLossPrice: 2645,
    tp1Price: 2660,
    tp2Price: 2670,
    nfpLocked: true,
  });
  assert.equal(lockedRes.canExecute, false);
});

test('calculateXauPositionSize refuses to execute when the minimum lot would exceed the allowed risk', () => {
  const res = calculateXauPositionSize({
    equity: 1000,
    riskPercent: 1, // $10 allowed
    entryPrice: 2650,
    stopLossPrice: 2630, // $20 stop -> 0.01 lot risks $20
    tp1Price: 2680,
    tp2Price: 2700,
    nfpLocked: false,
  });
  assert.equal(res.lotSize, 0);
  assert.equal(res.canExecute, false);
  assert.match(res.blockReason ?? '', /Lot minimum/);
});

test('calculateXauPositionSize rounds lots down so the risk is never exceeded', () => {
  const res = calculateXauPositionSize({
    equity: 10000,
    riskPercent: 1, // $100
    entryPrice: 2650,
    stopLossPrice: 2643, // $7 stop -> 0.1428 lots
    tp1Price: 2660,
    tp2Price: 2670,
    nfpLocked: false,
  });
  assert.equal(res.lotSize, 0.14);
  assert.ok(res.lotSize * 7 * 100 <= res.riskDollars);
});

test('parseTradingViewInput accepts XAU/USD JSON and strictly rejects non-XAU assets', () => {
  const ok = parseTradingViewInput(
    JSON.stringify({
      ticker: 'OANDA:XAUUSD',
      price: 2648.5,
      rsi: 38.2,
      atr: 14.5,
      vwap: 2651.0,
      htf_bias: 'bullish',
      sweep: 'SSL',
      mss: true,
    })
  );
  assert.equal(ok.accepted, true);
  assert.equal(ok.ticker, 'XAU/USD');
  assert.equal(ok.price, 2648.5);
  assert.equal(ok.htfBias, 'BULLISH');
  assert.equal(ok.sweepType, 'SSL');

  const btc = parseTradingViewInput(JSON.stringify({ ticker: 'BTCUSD', price: 96000 }));
  assert.equal(btc.accepted, false);
  assert.match(btc.error ?? '', /exclusivement/i);

  const eurusdText = parseTradingViewInput('EURUSD price=1.0550 RSI=42');
  assert.equal(eurusdText.accepted, false);
});

const OPEN_RADAR: NfpLockStatus = {
  locked: false,
  modeLabel: 'RADAR NOMINAL',
  activeEvent: null,
  minutesDelta: null,
  reason: 'Clear',
  recommendation: 'Open',
};

const LONG_POOLS: LiquidityPool[] = [
  { id: 's', type: 'SSL', role: 'SWEPT', label: 'SSL balayée', price: 2640, swept: true, sweepCandleIndex: 10 },
  { id: 'i', type: 'BSL', role: 'INTERNAL', label: 'BSL interne', price: 2666, swept: false },
  { id: 'e', type: 'BSL', role: 'EXTERNAL', label: 'BSL externe', price: 2675, swept: false },
];

const LONG_FVG: InstitutionalZone = {
  id: 'fvg',
  kind: 'FVG',
  direction: 'BULLISH',
  label: 'Bullish FVG',
  top: 2647,
  bottom: 2644,
  startIndex: 12,
  endIndex: 20,
  mitigated: false,
};

function evaluateLong(overrides: Partial<Parameters<typeof evaluateInstitutionalSetup>[0]> = {}) {
  return evaluateInstitutionalSetup({
    currentPrice: 2645,
    bias: 'BULLISH',
    htfBias: 'BULLISH',
    session: 'NY KILLZONE',
    nfpStatus: OPEN_RADAR,
    interMarket: null,
    pdMatrix: computePremiumDiscount(2670, 2638, 2645),
    pools: LONG_POOLS,
    zones: [LONG_FVG],
    mssConfirmed: true,
    atr: 14.2,
    rsi: 41.5,
    ...overrides,
  });
}

test('evaluateInstitutionalSetup validates a long only when every detected input agrees', () => {
  const res = evaluateLong();

  assert.equal(res.checklist.score, 6);
  assert.equal(res.tradePlan.status, 'VALIDATED');
  assert.equal(res.tradePlan.direction, 'LONG');
  assert.equal(res.tradePlan.entryLow, 2644);
  assert.equal(res.tradePlan.entryHigh, 2647);
  assert.equal(res.tradePlan.tp1, 2666);
  assert.equal(res.tradePlan.tp2, 2675);
  assert.ok(res.tradePlan.stopLoss < 2638);
  assert.match(res.briefing.contexteMacro, /non synchronisé/);
});

test('evaluateInstitutionalSetup blocks on NFP_LOCK', () => {
  const res = evaluateLong({ nfpStatus: { ...OPEN_RADAR, locked: true, modeLabel: 'NFP_LOCK / VOLATILITÉ EXTRÊME' } });
  assert.equal(res.checklist.score, 5);
  assert.equal(res.tradePlan.status, 'BLOCKED_NFP');
  assert.equal(res.tradePlan.direction, 'WAIT');
});

test('evaluateInstitutionalSetup takes HTF alignment from the detected HTF bias, not the scenario', () => {
  const res = evaluateLong({ htfBias: 'BEARISH' });
  assert.equal(res.checklist.htfAligned, false);
  assert.equal(res.checklist.score, 5);

  const neutral = evaluateLong({ htfBias: 'NEUTRAL' });
  assert.equal(neutral.checklist.htfAligned, false);
});

test('evaluateInstitutionalSetup ignores mitigated or opposite-direction zones and waits without a POI', () => {
  const res = evaluateLong({
    zones: [
      { ...LONG_FVG, mitigated: true },
      { ...LONG_FVG, id: 'bear', direction: 'BEARISH' },
    ],
  });
  assert.equal(res.checklist.validObOrFvg, false);
  assert.equal(res.tradePlan.status, 'NO_CHASE_WAIT');
});

test('evaluateInstitutionalSetup waits when no sweep or structure shift was detected', () => {
  const res = evaluateLong({ pools: LONG_POOLS.filter((p) => p.role !== 'SWEPT'), mssConfirmed: false });
  assert.equal(res.checklist.liquiditySwept, false);
  assert.equal(res.checklist.mssConfirmed, false);
  assert.equal(res.checklist.score, 4);
  assert.equal(res.tradePlan.status, 'NO_CHASE_WAIT');
});

test('evaluateInstitutionalSetup falls back to R multiples when targets are not beyond the entry', () => {
  const res = evaluateLong({
    pools: [
      LONG_POOLS[0],
      { ...LONG_POOLS[1], price: 2640 },
      { ...LONG_POOLS[2], price: 2641 },
    ],
  });
  assert.ok(res.tradePlan.tp1 > res.tradePlan.entryMid);
  assert.ok(res.tradePlan.tp2 > res.tradePlan.tp1);
  assert.equal(res.tradePlan.rrTp1, 1.8);
});

test('evaluateInstitutionalSetup always places TP2 beyond TP1, even with a far internal target', () => {
  const res = evaluateLong({ pools: [LONG_POOLS[0], { ...LONG_POOLS[1], price: 2700 }] });
  assert.equal(res.tradePlan.tp1, 2700);
  assert.ok(res.tradePlan.tp2 > res.tradePlan.tp1, `TP2 ${res.tradePlan.tp2} <= TP1 ${res.tradePlan.tp1}`);

  const short = evaluateLong({
    bias: 'BEARISH',
    htfBias: 'BEARISH',
    pools: [{ id: 'i', type: 'SSL', role: 'INTERNAL', label: 'SSL interne', price: 2600, swept: false }],
  });
  assert.ok(short.tradePlan.tp2 < short.tradePlan.tp1);
});

test('computeAccountMetricsFromTrades computes Equity, Win Rate, Profit Factor, and Max DD accurately', () => {
  const res = computeAccountMetricsFromTrades(100000, [
    { pnlDollars: 1500 },
    { pnlDollars: -1000 },
    { pnlDollars: 2200 },
  ]);
  assert.equal(res.equity, 102700);
  assert.equal(res.sessionPnlDollars, 2700);
  assert.equal(res.sessionPnlPercent, 2.7);
  assert.equal(res.winRatePercent, 66.7);
  assert.equal(res.profitFactor, 3.7);
  assert.equal(res.maxDrawdownPercent, 0.99);
});

test('generateDeterministicXauCandles returns 48 coherent demo candles', () => {
  const { candles } = generateDeterministicXauCandles({ timeframe: 'M15', anchorPrice: 2650, bias: 'BULLISH' });
  assert.equal(candles.length, 48);
  for (const c of candles) {
    assert.ok(c.high >= Math.max(c.open, c.close));
    assert.ok(c.low <= Math.min(c.open, c.close));
  }
});
