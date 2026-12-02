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
import type { MacroEvent } from '../types/trading';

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

test('evaluateInstitutionalSetup scores 6/6 on aligned Discount setup and blocks on NFP_LOCK', () => {
  const { candles, pools, zones, swingHigh, swingLow } = generateDeterministicXauCandles({
    timeframe: 'M15',
    anchorPrice: 2648,
    bias: 'BULLISH',
  });
  assert.equal(candles.length, 48);
  const pdMatrix = computePremiumDiscount(swingHigh, swingLow, 2644);
  const setupOpen = evaluateInstitutionalSetup({
    currentPrice: 2644,
    bias: 'BULLISH',
    session: 'NY KILLZONE',
    nfpStatus: {
      locked: false,
      modeLabel: 'RADAR NOMINAL',
      activeEvent: null,
      minutesDelta: null,
      reason: 'Clear',
      recommendation: 'Open',
    },
    interMarket: {
      dxyPrice: 105.4,
      dxyChangePct: -0.32,
      dxyBias: 'BEARISH',
      us10yYield: 4.18,
      us10yChangeBps: -4,
      us10yBias: 'BEARISH',
      xauConfluence: 'ALIGNED_BULLISH',
      summary: 'DXY et US10Y en repli, soutien haussier pour XAU/USD',
    },
    pdMatrix,
    pools,
    zones,
    mssConfirmed: true,
    atr: 14.2,
    rsi: 41.5,
  });

  assert.equal(setupOpen.checklist.score, 6);
  assert.equal(setupOpen.tradePlan.direction, 'LONG');
  assert.equal(setupOpen.tradePlan.status, 'VALIDATED');

  const setupLocked = evaluateInstitutionalSetup({
    currentPrice: 2644,
    bias: 'BULLISH',
    session: 'NY KILLZONE',
    nfpStatus: {
      locked: true,
      modeLabel: 'NFP_LOCK / VOLATILITÉ EXTRÊME',
      activeEvent: null,
      minutesDelta: -10,
      reason: 'NFP dans 10m',
      recommendation: 'Attendre M15 + FVG',
    },
    interMarket: {
      dxyPrice: 105.4,
      dxyChangePct: -0.32,
      dxyBias: 'BEARISH',
      us10yYield: 4.18,
      us10yChangeBps: -4,
      us10yBias: 'BEARISH',
      xauConfluence: 'ALIGNED_BULLISH',
      summary: 'DXY et US10Y en repli',
    },
    pdMatrix,
    pools,
    zones,
    mssConfirmed: true,
    atr: 14.2,
    rsi: 41.5,
  });

  assert.equal(setupLocked.checklist.score, 5);
  assert.equal(setupLocked.tradePlan.status, 'BLOCKED_NFP');
  assert.equal(setupLocked.tradePlan.direction, 'WAIT');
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

test('generateDeterministicXauCandles exposes valid Midnight NY and London Open anchors', () => {
  const out = generateDeterministicXauCandles({
    timeframe: 'M15',
    anchorPrice: 2650,
    bias: 'BULLISH',
  });
  assert.equal(out.midnightNyIndex, 10);
  assert.equal(out.londonOpenIndex, 18);
  assert.ok(out.midnightNyOpen > 2000);
  assert.ok(out.londonOpen > 2000);
});

