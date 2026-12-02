export type Timeframe = 'M5' | 'M15' | 'H1' | 'H4';

export type TradingSession = 'ASIA' | 'LONDON KILLZONE' | 'NY KILLZONE' | 'OFF-HOURS';

export type DirectionalBias = 'BULLISH' | 'BEARISH' | 'NEUTRAL';

export type MacroImpact = 'Haussier' | 'Baissier' | 'Neutre';

/**
 * DEMO: synthetic candles (no market data provider configured or reachable).
 * LIVE_FEED: OHLC candles fetched from the market data provider.
 */
export type DataFeedMode = 'DEMO' | 'LIVE_FEED';

/** Role of a liquidity pool in the active setup. */
export type LiquidityRole = 'SWEPT' | 'INTERNAL' | 'EXTERNAL';

export interface Candle {
  time: number; // Unix seconds
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  session: TradingSession;
}

export interface LiquidityPool {
  id: string;
  type: 'BSL' | 'SSL';
  label: string;
  price: number;
  role: LiquidityRole;
  swept: boolean;
  sweepCandleIndex?: number;
}

export interface InstitutionalZone {
  id: string;
  kind: 'OB' | 'FVG';
  direction: 'BULLISH' | 'BEARISH';
  label: string;
  top: number;
  bottom: number;
  startIndex: number;
  endIndex: number;
  mitigated: boolean;
}

export interface PremiumDiscountMatrix {
  swingHigh: number;
  swingLow: number;
  equilibrium: number; // 50%
  currentPrice: number;
  positionPercent: number; // 0 = low, 100 = high
  zone: 'PREMIUM' | 'DISCOUNT' | 'EQUILIBRIUM';
  longAllowed: boolean;
  shortAllowed: boolean;
  noChasingWarning: string | null;
}

export interface MacroEvent {
  id: string;
  title: string;
  category: 'NFP' | 'CPI' | 'FOMC' | 'POWELL' | 'PCE' | 'PMI';
  impact: 'HIGH' | 'MEDIUM';
  timestampMs: number;
  previous: string;
  consensus: string;
  actual: string | null;
  xauImpact: MacroImpact;
}

export interface NfpLockStatus {
  locked: boolean;
  modeLabel: 'NFP_LOCK / VOLATILITÉ EXTRÊME' | 'RADAR NOMINAL';
  activeEvent: MacroEvent | null;
  minutesDelta: number | null; // negative = before event, positive = after event
  reason: string;
  recommendation: string;
}

export interface InterMarketSnapshot {
  dxyPrice: number;
  dxyChangePct: number | null;
  dxyBias: DirectionalBias;
  us10yYield: number;
  us10yChangeBps: number | null;
  us10yBias: DirectionalBias;
  xauConfluence: 'ALIGNED_BULLISH' | 'ALIGNED_BEARISH' | 'DIVERGENT';
  summary: string;
}

export interface ConfluenceChecklist {
  htfAligned: boolean;
  liquiditySwept: boolean;
  mssConfirmed: boolean;
  inPremiumDiscount: boolean;
  validObOrFvg: boolean;
  noImminentNfp: boolean;
  score: number; // out of 6
}

export interface TradePlan {
  direction: 'LONG' | 'SHORT' | 'WAIT';
  entryLow: number;
  entryHigh: number;
  entryMid: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  rrTp1: number;
  rrTp2: number;
  status: 'VALIDATED' | 'BLOCKED_NFP' | 'NO_CHASE_WAIT';
}

export interface InstitutionalBriefing {
  contexteMacro: string;
  lectureInstitutionnelle: string;
  planExecution: string;
}

export interface RiskCalculation {
  equity: number;
  riskPercent: number;
  riskDollars: number;
  stopDistancePoints: number;
  lotSize: number;
  potentialProfitTp1: number;
  potentialProfitTp2: number;
  canExecute: boolean;
  blockReason: string | null;
}

export interface ParsedTradingViewSignal {
  accepted: boolean;
  error: string | null;
  ticker: string;
  price?: number;
  rsi?: number;
  atr?: number;
  vwap?: number;
  ema50?: number;
  ema200?: number;
  htfBias?: DirectionalBias;
  sweepType?: 'BSL' | 'SSL';
  sweepPrice?: number;
  mssConfirmed?: boolean;
  fvgZone?: { top: number; bottom: number };
  obZone?: { top: number; bottom: number };
  rawSummary: string;
}

export interface SignalTapeEntry {
  id: string;
  timestamp: string;
  tag: 'SCAN' | 'ALERT' | 'SETUP' | 'RISK' | 'PARSER' | 'GROUNDING';
  severity: 'info' | 'bull' | 'bear' | 'warn';
  message: string;
}

export interface AccountMetrics {
  equity: number;
  sessionPnlDollars: number;
  sessionPnlPercent: number;
  winRatePercent: number;
  profitFactor: number;
  maxDrawdownPercent: number;
}

export interface LiveGroundingPayload {
  xauPrice: number | null;
  dxyPrice: number | null;
  dxyBias: DirectionalBias | null;
  us10yYield: number | null;
  macroNote: string;
  nextHighImpactEvent: {
    title: string;
    dateLabel: string;
    previous: string;
    consensus: string;
    actual: string | null;
  } | null;
  sources: Array<{ title: string; uri: string }>;
  fetchedAtIso: string;
}

export interface SimulatedPosition {
  id: string;
  direction: 'LONG' | 'SHORT';
  entryPrice: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  lotSize: number;
  riskDollars: number;
  openedAt: string;
}

export interface ClosedTradeRecord {
  id: string;
  direction: 'LONG' | 'SHORT';
  outcome: 'TP1' | 'TP2' | 'SL';
  pnlDollars: number;
  rrRealized: number;
  closedAt: string;
}

