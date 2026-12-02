import type {
  Candle,
  ConfluenceChecklist,
  DirectionalBias,
  InstitutionalBriefing,
  InstitutionalZone,
  InterMarketSnapshot,
  LiquidityPool,
  MacroEvent,
  MacroImpact,
  NfpLockStatus,
  ParsedTradingViewSignal,
  PremiumDiscountMatrix,
  RiskCalculation,
  Timeframe,
  TradePlan,
  TradingSession,
} from '../types/trading';

const ALLOWED_XAU_SYMBOLS = new Set([
  'XAUUSD',
  'XAU/USD',
  'OANDA:XAUUSD',
  'FX:XAUUSD',
  'FOREXCOM:XAUUSD',
  'TVC:GOLD',
  'GOLD',
]);

/**
 * Determines institutional session / Killzone based on UTC time.
 * - ASIA: 00:00 - 06:59 UTC
 * - LONDON KILLZONE: 07:00 - 11:00 UTC
 * - NY KILLZONE: 12:00 - 16:59 UTC
 * - OFF-HOURS: 17:00 - 23:59 UTC
 */
export function getActiveSession(date: Date): TradingSession {
  const hour = date.getUTCHours();
  if (hour >= 0 && hour < 7) return 'ASIA';
  if (hour >= 7 && hour < 12) return 'LONDON KILLZONE';
  if (hour >= 12 && hour < 17) return 'NY KILLZONE';
  return 'OFF-HOURS';
}

/**
 * Evaluates NFP_LOCK / Extreme Volatility protection:
 * Locks automatically 30 minutes before (-30) through 15 minutes after (+15)
 * any high-impact US macro release (NFP, CPI, FOMC, Powell, PCE, PMI).
 */
export function evaluateNfpLock(events: MacroEvent[], nowMs: number): NfpLockStatus {
  const highImpact = events.filter((e) => e.impact === 'HIGH');
  let closestEvent: MacroEvent | null = null;
  let closestAbs = Infinity;
  let closestDeltaMin = 0;

  for (const ev of highImpact) {
    const deltaMinutes = (nowMs - ev.timestampMs) / 60000;
    // Inside lock window: [-30, +15]
    if (deltaMinutes >= -30 && deltaMinutes <= 15) {
      return {
        locked: true,
        modeLabel: 'NFP_LOCK / VOLATILITÉ EXTRÊME',
        activeEvent: ev,
        minutesDelta: Math.round(deltaMinutes),
        reason:
          deltaMinutes < 0
            ? `Publication ${ev.title} dans ${Math.abs(Math.round(deltaMinutes))} min — risque d'élargissement brutal des spreads et de chasse aux stops.`
            : `Publication ${ev.title} il y a ${Math.round(deltaMinutes)} min — risque élevé de mèches bidirectionnelles post-annonce.`,
        recommendation:
          'Exécution automatique suspendue. Attendre la clôture de la bougie M15 post-annonce et la création d’un nouveau FVG directionnel.',
      };
    }
    const absDelta = Math.abs(deltaMinutes);
    if (absDelta < closestAbs) {
      closestAbs = absDelta;
      closestEvent = ev;
      closestDeltaMin = Math.round(deltaMinutes);
    }
  }

  return {
    locked: false,
    modeLabel: 'RADAR NOMINAL',
    activeEvent: closestEvent,
    minutesDelta: closestEvent ? closestDeltaMin : null,
    reason: closestEvent
      ? `Aucune annonce US majeure dans la fenêtre [-30m / +15m]. Prochain événement : ${closestEvent.title}.`
      : 'Aucune publication macroéconomique à fort impact imminente.',
    recommendation: 'Fenêtre d’exécution institutionnelle ouverte sous réserve de confluence ≥ 5/6.',
  };
}

/**
 * Evaluates theoretical XAU/USD impact from US Macro data (Previous vs Consensus vs Actual).
 * Stronger-than-expected US data strengthens USD/Yields -> Baissier XAU/USD.
 * Softer-than-expected US data weakens USD/Yields -> Haussier XAU/USD.
 */
export function computeMacroImpact(
  previousStr: string,
  consensusStr: string,
  actualStr: string | null
): MacroImpact {
  if (!actualStr) return 'Neutre';
  const parseNum = (v: string) => parseFloat(v.replace(/[^0-9.-]/g, ''));
  const consensus = parseNum(consensusStr);
  const actual = parseNum(actualStr);
  const previous = parseNum(previousStr);

  if (Number.isNaN(actual) || Number.isNaN(consensus)) return 'Neutre';
  const diff = actual - consensus;
  const threshold = Math.max(Math.abs(consensus) * 0.015, 0.05);

  if (Math.abs(diff) <= threshold) {
    if (!Number.isNaN(previous) && Math.abs(actual - previous) > threshold * 2) {
      return actual > previous ? 'Baissier' : 'Haussier';
    }
    return 'Neutre';
  }
  return diff > 0 ? 'Baissier' : 'Haussier';
}

/**
 * Evaluates Premium / Discount matrix (0% - 50% - 100%) on the active dealing range.
 * Strict ICT rule: Longs ONLY in Discount (< 50%), Shorts ONLY in Premium (> 50%).
 */
export function computePremiumDiscount(
  swingHigh: number,
  swingLow: number,
  currentPrice: number
): PremiumDiscountMatrix {
  const safeHigh = Math.max(swingHigh, swingLow + 0.01);
  const safeLow = Math.min(swingLow, safeHigh - 0.01);
  const range = safeHigh - safeLow;
  const equilibrium = Number(((safeHigh + safeLow) / 2).toFixed(2));
  const rawPct = ((currentPrice - safeLow) / range) * 100;
  const positionPercent = Number(Math.max(0, Math.min(100, rawPct)).toFixed(1));

  let zone: 'PREMIUM' | 'DISCOUNT' | 'EQUILIBRIUM' = 'EQUILIBRIUM';
  if (positionPercent >= 52) zone = 'PREMIUM';
  else if (positionPercent <= 48) zone = 'DISCOUNT';

  const longAllowed = positionPercent < 50;
  const shortAllowed = positionPercent > 50;

  let noChasingWarning: string | null = null;
  if (zone === 'EQUILIBRIUM') {
    noChasingWarning =
      'Prix proche de l’équilibre (50%) — zone neutre, éviter toute entrée en poursuite (no chasing).';
  }

  return {
    swingHigh: Number(safeHigh.toFixed(2)),
    swingLow: Number(safeLow.toFixed(2)),
    equilibrium,
    currentPrice: Number(currentPrice.toFixed(2)),
    positionPercent,
    zone,
    longAllowed,
    shortAllowed,
    noChasingWarning,
  };
}

/**
 * Calculates XAU/USD position size.
 * Contract spec: 1.00 standard lot = 100 troy oz -> $1.00 move = $100 PnL per 1.00 lot.
 */
export function calculateXauPositionSize(params: {
  equity: number;
  riskPercent: number;
  entryPrice: number;
  stopLossPrice: number;
  tp1Price: number;
  tp2Price: number;
  nfpLocked: boolean;
}): RiskCalculation {
  const equity = Math.max(100, params.equity);
  const riskPercent = Math.max(0.1, Math.min(10, params.riskPercent));
  const riskDollars = Number(((equity * riskPercent) / 100).toFixed(2));
  const stopDistancePoints = Number(Math.abs(params.entryPrice - params.stopLossPrice).toFixed(2));

  if (stopDistancePoints < 0.5) {
    return {
      equity,
      riskPercent,
      riskDollars,
      stopDistancePoints,
      lotSize: 0,
      potentialProfitTp1: 0,
      potentialProfitTp2: 0,
      canExecute: false,
      blockReason: 'Distance de Stop Loss invalide (< 0.50 $ sur XAU/USD).',
    };
  }

  // $100 per $1 move for 1.00 lot
  const rawLots = riskDollars / (stopDistancePoints * 100);
  const lotSize = Number(Math.max(0.01, Math.floor(rawLots * 100) / 100).toFixed(2));

  const tp1Dist = Math.abs(params.tp1Price - params.entryPrice);
  const tp2Dist = Math.abs(params.tp2Price - params.entryPrice);
  const potentialProfitTp1 = Number((lotSize * tp1Dist * 100).toFixed(2));
  const potentialProfitTp2 = Number((lotSize * tp2Dist * 100).toFixed(2));

  return {
    equity,
    riskPercent,
    riskDollars,
    stopDistancePoints,
    lotSize,
    potentialProfitTp1,
    potentialProfitTp2,
    canExecute: !params.nfpLocked,
    blockReason: params.nfpLocked
      ? 'NFP_LOCK actif : exécution automatique bloquée (-30m / +15m).'
      : null,
  };
}

/**
 * Strictly parses TradingView JSON webhook payloads or indicator dumps.
 * Enforces XAU/USD exclusivity: rejects any other ticker (BTC, EURUSD, NAS100, etc.).
 */
export function parseTradingViewInput(rawText: string): ParsedTradingViewSignal {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      accepted: false,
      error: 'Aucune donnée fournie. Collez une alerte JSON TradingView ou des valeurs d’indicateurs XAU/USD.',
      ticker: '',
      rawSummary: '',
    };
  }

  // Try JSON parse first
  if (trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown>;
      const rawTicker = String(json.ticker ?? json.symbol ?? json.pair ?? 'XAUUSD')
        .toUpperCase()
        .replace(/\s+/g, '');

      if (!ALLOWED_XAU_SYMBOLS.has(rawTicker)) {
        return {
          accepted: false,
          error: `Actif rejeté (${rawTicker}) : ce terminal traite exclusivement la paire XAU/USD (Or / Dollar US).`,
          ticker: rawTicker,
          rawSummary: '',
        };
      }

      const toNum = (v: unknown) => {
        const n = typeof v === 'number' ? v : parseFloat(String(v));
        return Number.isFinite(n) ? n : undefined;
      };

      const price = toNum(json.price ?? json.close ?? json.entry);
      const rsi = toNum(json.rsi);
      const atr = toNum(json.atr);
      const vwap = toNum(json.vwap);
      const ema50 = toNum(json.ema50 ?? json.ema_50);
      const ema200 = toNum(json.ema200 ?? json.ema_200);
      const rawBias = String(json.htf_bias ?? json.bias ?? json.trend ?? '').toUpperCase();
      const htfBias: DirectionalBias | undefined =
        rawBias.includes('BULL') || rawBias.includes('LONG') || rawBias.includes('HAUSS')
          ? 'BULLISH'
          : rawBias.includes('BEAR') || rawBias.includes('SHORT') || rawBias.includes('BAISS')
            ? 'BEARISH'
            : undefined;

      const rawSweep = String(json.sweep ?? json.liquidity_sweep ?? '').toUpperCase();
      const sweepType: 'BSL' | 'SSL' | undefined = rawSweep.includes('BSL')
        ? 'BSL'
        : rawSweep.includes('SSL')
          ? 'SSL'
          : undefined;
      const sweepPrice = toNum(json.sweep_price ?? json.liquidity_level);
      const mssConfirmed =
        typeof json.mss === 'boolean'
          ? json.mss
          : String(json.mss ?? json.choch ?? '').toLowerCase() === 'true' ||
            String(json.structure ?? '').toUpperCase().includes('MSS');

      const fvgZone =
        json.fvg && typeof json.fvg === 'object'
          ? {
              top: toNum((json.fvg as Record<string, unknown>).top) ?? 0,
              bottom: toNum((json.fvg as Record<string, unknown>).bottom) ?? 0,
            }
          : undefined;

      const obZone =
        json.ob && typeof json.ob === 'object'
          ? {
              top: toNum((json.ob as Record<string, unknown>).top) ?? 0,
              bottom: toNum((json.ob as Record<string, unknown>).bottom) ?? 0,
            }
          : undefined;

      return {
        accepted: true,
        error: null,
        ticker: 'XAU/USD',
        price,
        rsi,
        atr,
        vwap,
        ema50,
        ema200,
        htfBias,
        sweepType,
        sweepPrice,
        mssConfirmed,
        fvgZone: fvgZone && fvgZone.top > 0 && fvgZone.bottom > 0 ? fvgZone : undefined,
        obZone: obZone && obZone.top > 0 && obZone.bottom > 0 ? obZone : undefined,
        rawSummary: `Webhook JSON XAU/USD interprété (${price ? `@ ${price.toFixed(2)}` : 'niveaux mis à jour'})`,
      };
    } catch {
      return {
        accepted: false,
        error: 'JSON TradingView invalide. Vérifiez la syntaxe des accolades et guillemets.',
        ticker: '',
        rawSummary: '',
      };
    }
  }

  // Plain-text / indicator dump parsing
  const upper = trimmed.toUpperCase();
  const forbiddenAssets = [
    'BTC',
    'ETH',
    'SOL',
    'EURUSD',
    'GBPUSD',
    'USDJPY',
    'NAS100',
    'SPX500',
    'US30',
    'AAPL',
    'TSLA',
    'NVDA',
  ];
  for (const forbidden of forbiddenAssets) {
    if (new RegExp(`\\b${forbidden}\\b`).test(upper)) {
      return {
        accepted: false,
        error: `Actif rejeté (${forbidden}) : ce terminal est exclusivement dédié à XAU/USD.`,
        ticker: forbidden,
        rawSummary: '',
      };
    }
  }

  const extractMetric = (pattern: RegExp): number | undefined => {
    const match = trimmed.match(pattern);
    if (!match) return undefined;
    const val = parseFloat(match[1]);
    return Number.isFinite(val) ? val : undefined;
  };

  const price = extractMetric(/(?:PRICE|PRIX|XAUUSD|XAU\/USD|CLOSE)\s*[:=@]?\s*([0-9]{4}(?:\.[0-9]+)?)/i);
  const rsi = extractMetric(/RSI(?:\(\d+\))?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
  const atr = extractMetric(/ATR(?:\(\d+\))?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
  const vwap = extractMetric(/VWAP\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
  const ema50 = extractMetric(/EMA\s*50\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
  const ema200 = extractMetric(/EMA\s*200\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);

  const htfBias: DirectionalBias | undefined = /BULL|LONG|HAUSS/i.test(trimmed)
    ? 'BULLISH'
    : /BEAR|SHORT|BAISS/i.test(trimmed)
      ? 'BEARISH'
      : undefined;

  const sweepType: 'BSL' | 'SSL' | undefined = /\bBSL\b|ASIA\s*HIGH|PDH/i.test(trimmed)
    ? 'BSL'
    : /\bSSL\b|ASIA\s*LOW|PDL/i.test(trimmed)
      ? 'SSL'
      : undefined;

  const mssConfirmed = /\b(MSS|CHOCH|BOS)\b/i.test(trimmed);

  if (!price && !rsi && !atr && !vwap && !ema50 && !ema200 && !htfBias) {
    return {
      accepted: false,
      error:
        'Impossible d’extraire des indicateurs XAU/USD exploitables. Indiquez un prix, RSI, ATR, VWAP, EMA 50/200 ou un JSON TradingView.',
      ticker: 'XAU/USD',
      rawSummary: '',
    };
  }

  return {
    accepted: true,
    error: null,
    ticker: 'XAU/USD',
    price,
    rsi,
    atr,
    vwap,
    ema50,
    ema200,
    htfBias,
    sweepType,
    mssConfirmed,
    rawSummary: `Indicateurs texte XAU/USD extraits (${[
      price ? `Prix ${price.toFixed(2)}` : null,
      rsi ? `RSI ${rsi}` : null,
      atr ? `ATR ${atr}` : null,
      vwap ? `VWAP ${vwap}` : null,
    ]
      .filter(Boolean)
      .join(' · ')})`,
  };
}

/**
 * Generates deterministic, realistic XAU/USD candlestick sequences showing:
 * Asia range -> Liquidity Sweep (SSL or BSL) -> Impulsive MSS -> OB + FVG -> Retracement into Premium/Discount.
 */
export function generateDeterministicXauCandles(params: {
  timeframe: Timeframe;
  anchorPrice: number;
  bias: DirectionalBias;
  nowMs?: number;
}): {
  candles: Candle[];
  pools: LiquidityPool[];
  zones: InstitutionalZone[];
  swingHigh: number;
  swingLow: number;
  midnightNyOpen: number;
  londonOpen: number;
  midnightNyIndex: number;
  londonOpenIndex: number;
} {
  const { timeframe, anchorPrice, bias } = params;
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const stepSec =
    timeframe === 'M5' ? 300 : timeframe === 'M15' ? 900 : timeframe === 'H1' ? 3600 : 14400;

  // Deterministic pseudo-random helper seeded by timeframe & bias
  let seed = (timeframe === 'M5' ? 11 : timeframe === 'M15' ? 29 : timeframe === 'H1' ? 47 : 73) +
    (bias === 'BULLISH' ? 3 : 7);
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const count = 48;
  const scale = timeframe === 'M5' ? 0.55 : timeframe === 'M15' ? 1.0 : timeframe === 'H1' ? 1.8 : 3.1;
  const candles: Candle[] = [];

  // Build trajectory tailored to ICT pattern around anchorPrice
  const isBull = bias !== 'BEARISH';
  const base = anchorPrice;

  // Relative offsets to anchorPrice so current price sits right inside Discount (~34% for bull) or Premium (~66% for bear)
  const offsets: number[] = [];
  for (let i = 0; i < count; i++) {
    if (isBull) {
      if (i < 16) {
        // Asia consolidation range
        offsets.push(Math.sin(i * 0.7) * 2.1 * scale + 2.5 * scale);
      } else if (i < 22) {
        // Drop to sweep Asia Low / SSL
        const t = (i - 16) / 6;
        offsets.push((2.5 - t * 11.0) * scale);
      } else if (i === 22) {
        // Liquidity Sweep candle below SSL
        offsets.push(-9.5 * scale);
      } else if (i < 34) {
        // Impulsive MSS displacement upward leaving FVG & OB
        const t = (i - 22) / 11;
        offsets.push((-9.5 + t * 26.5) * scale);
      } else {
        // Controlled pullback into Discount FVG/OB (~34% of [swingLow, swingHigh])
        const t = (i - 34) / (count - 35);
        offsets.push((17.0 - t * 17.0) * scale);
      }
    } else {
      if (i < 16) {
        offsets.push(Math.cos(i * 0.7) * 2.1 * scale - 2.5 * scale);
      } else if (i < 22) {
        const t = (i - 16) / 6;
        offsets.push((-2.5 + t * 11.0) * scale);
      } else if (i === 22) {
        // BSL Sweep above Asia High / PDH
        offsets.push(9.5 * scale);
      } else if (i < 34) {
        const t = (i - 22) / 11;
        offsets.push((9.5 - t * 26.5) * scale);
      } else {
        // Controlled pullback into Premium FVG/OB (~66% of [swingLow, swingHigh])
        const t = (i - 34) / (count - 35);
        offsets.push((-17.0 + t * 17.0) * scale);
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const t = nowSec - (count - 1 - i) * stepSec;
    const d = new Date(t * 1000);
    const label = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    const prevClose = i === 0 ? base + offsets[0] - 0.6 * scale : candles[i - 1].close;
    const targetClose = base + offsets[i];
    const open = Number(prevClose.toFixed(2));
    const close = Number(targetClose.toFixed(2));
    const bodyHigh = Math.max(open, close);
    const bodyLow = Math.min(open, close);
    const wickUp = Number(((0.5 + nextRand() * 1.1) * scale).toFixed(2));
    const wickDown = Number(((0.5 + nextRand() * 1.1) * scale).toFixed(2));

    let high = Number((bodyHigh + wickUp).toFixed(2));
    let low = Number((bodyLow - wickDown).toFixed(2));

    if (i === 22 && isBull) {
      low = Number((bodyLow - 2.6 * scale).toFixed(2));
    }
    if (i === 22 && !isBull) {
      high = Number((bodyHigh + 2.6 * scale).toFixed(2));
    }

    candles.push({
      time: t,
      label,
      open,
      high,
      low,
      close,
      volume: Math.round(1100 + nextRand() * 2400 + (i >= 22 && i <= 34 ? 1800 : 0)),
      session: getActiveSession(d),
    });
  }

  const asiaCandles = candles.slice(0, 16);
  const asiaHigh = Math.max(...asiaCandles.map((c) => c.high));
  const asiaLow = Math.min(...asiaCandles.map((c) => c.low));

  const postSweepCandles = candles.slice(21);
  const swingHigh = Math.max(...postSweepCandles.map((c) => c.high));
  const swingLow = Math.min(...postSweepCandles.map((c) => c.low));

  const pools: LiquidityPool[] = isBull
    ? [
        {
          id: 'ssl-asia',
          type: 'SSL',
          label: 'Asia Low / SSL (Balayée)',
          price: Number(asiaLow.toFixed(2)),
          swept: true,
          sweepCandleIndex: 22,
        },
        {
          id: 'bsl-internal',
          type: 'BSL',
          label: 'Swing High / Liquidité Interne',
          price: Number(swingHigh.toFixed(2)),
          swept: false,
        },
        {
          id: 'bsl-external',
          type: 'BSL',
          label: 'PDH / Liquidité Externe',
          price: Number((swingHigh + 6.5 * scale).toFixed(2)),
          swept: false,
        },
      ]
    : [
        {
          id: 'bsl-asia',
          type: 'BSL',
          label: 'Asia High / BSL (Balayée)',
          price: Number(asiaHigh.toFixed(2)),
          swept: true,
          sweepCandleIndex: 22,
        },
        {
          id: 'ssl-internal',
          type: 'SSL',
          label: 'Swing Low / Liquidité Interne',
          price: Number(swingLow.toFixed(2)),
          swept: false,
        },
        {
          id: 'ssl-external',
          type: 'SSL',
          label: 'PDL / Liquidité Externe',
          price: Number((swingLow - 6.5 * scale).toFixed(2)),
          swept: false,
        },
      ];

  const obCandle = candles[23];
  const fvgBase = candles[26];
  const zones: InstitutionalZone[] = isBull
    ? [
        {
          id: 'ob-bull',
          kind: 'OB',
          direction: 'BULLISH',
          label: 'Bullish Order Block (M15)',
          top: Number((Math.max(obCandle.open, obCandle.close) + 0.7 * scale).toFixed(2)),
          bottom: Number((Math.min(obCandle.low, obCandle.open) - 0.5 * scale).toFixed(2)),
          startIndex: 22,
          endIndex: 47,
          mitigated: false,
        },
        {
          id: 'fvg-bull',
          kind: 'FVG',
          direction: 'BULLISH',
          label: 'Bullish FVG (Imbalance)',
          top: Number((Math.max(fvgBase.high, base + 1.2 * scale)).toFixed(2)),
          bottom: Number((Math.min(fvgBase.low, base - 1.8 * scale)).toFixed(2)),
          startIndex: 25,
          endIndex: 47,
          mitigated: false,
        },
      ]
    : [
        {
          id: 'ob-bear',
          kind: 'OB',
          direction: 'BEARISH',
          label: 'Bearish Order Block (M15)',
          top: Number((Math.max(obCandle.high, obCandle.open) + 0.5 * scale).toFixed(2)),
          bottom: Number((Math.min(obCandle.open, obCandle.close) - 0.7 * scale).toFixed(2)),
          startIndex: 22,
          endIndex: 47,
          mitigated: false,
        },
        {
          id: 'fvg-bear',
          kind: 'FVG',
          direction: 'BEARISH',
          label: 'Bearish FVG (Imbalance)',
          top: Number((Math.max(fvgBase.high, base + 1.8 * scale)).toFixed(2)),
          bottom: Number((Math.min(fvgBase.low, base - 1.2 * scale)).toFixed(2)),
          startIndex: 25,
          endIndex: 47,
          mitigated: false,
        },
      ];

  return {
    candles,
    pools,
    zones,
    swingHigh: Number(swingHigh.toFixed(2)),
    swingLow: Number(swingLow.toFixed(2)),
    midnightNyOpen: Number(candles[10].open.toFixed(2)),
    londonOpen: Number(candles[18].open.toFixed(2)),
    midnightNyIndex: 10,
    londonOpenIndex: 18,
  };
}

/**
 * Computes institutional account/backtest KPIs from closed simulated trades.
 */
export function computeAccountMetricsFromTrades(
  startingEquity: number,
  trades: Array<{ pnlDollars: number }>
): {
  equity: number;
  sessionPnlDollars: number;
  sessionPnlPercent: number;
  winRatePercent: number;
  profitFactor: number;
  maxDrawdownPercent: number;
} {
  let equity = startingEquity;
  let peak = startingEquity;
  let maxDd = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let wins = 0;

  for (const t of trades) {
    equity += t.pnlDollars;
    if (t.pnlDollars > 0) {
      grossProfit += t.pnlDollars;
      wins += 1;
    } else if (t.pnlDollars < 0) {
      grossLoss += Math.abs(t.pnlDollars);
    }
    if (equity > peak) peak = equity;
    const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
    if (dd > maxDd) maxDd = dd;
  }

  const sessionPnlDollars = Number((equity - startingEquity).toFixed(2));
  const sessionPnlPercent = Number(((sessionPnlDollars / startingEquity) * 100).toFixed(2));
  const winRatePercent = trades.length > 0 ? Number(((wins / trades.length) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLoss > 0
      ? Number((grossProfit / grossLoss).toFixed(2))
      : grossProfit > 0
        ? 9.99
        : 0;

  return {
    equity: Number(equity.toFixed(2)),
    sessionPnlDollars,
    sessionPnlPercent,
    winRatePercent,
    profitFactor,
    maxDrawdownPercent: Number(maxDd.toFixed(2)),
  };
}

/**
 * Evaluates full institutional setup, 6/6 Confluence Checklist, Trade Plan, and 3-part French Analysis.
 */
export function evaluateInstitutionalSetup(params: {
  currentPrice: number;
  bias: DirectionalBias;
  session: TradingSession;
  nfpStatus: NfpLockStatus;
  interMarket: InterMarketSnapshot;
  pdMatrix: PremiumDiscountMatrix;
  pools: LiquidityPool[];
  zones: InstitutionalZone[];
  mssConfirmed: boolean;
  atr: number;
  rsi: number;
}): {
  checklist: ConfluenceChecklist;
  tradePlan: TradePlan;
  briefing: InstitutionalBriefing;
} {
  const {
    currentPrice,
    bias,
    session,
    nfpStatus,
    interMarket,
    pdMatrix,
    pools,
    zones,
    mssConfirmed,
    atr,
    rsi,
  } = params;

  const isBull = bias !== 'BEARISH';
  const htfAligned =
    (isBull && interMarket.xauConfluence === 'ALIGNED_BULLISH') ||
    (!isBull && interMarket.xauConfluence === 'ALIGNED_BEARISH');
  const liquiditySwept = pools.some(
    (p) => p.swept && ((isBull && p.type === 'SSL') || (!isBull && p.type === 'BSL'))
  );
  const inPremiumDiscount = isBull ? pdMatrix.longAllowed : pdMatrix.shortAllowed;
  const activeZone =
    zones.find((z) => z.kind === 'FVG' && z.direction === (isBull ? 'BULLISH' : 'BEARISH')) ??
    zones[0];
  const validObOrFvg = Boolean(activeZone);
  const noImminentNfp = !nfpStatus.locked;

  const checks = [
    htfAligned,
    liquiditySwept,
    mssConfirmed,
    inPremiumDiscount,
    validObOrFvg,
    noImminentNfp,
  ];
  const score = checks.filter(Boolean).length;

  const entryLow = activeZone ? activeZone.bottom : Number((currentPrice - 1.8).toFixed(2));
  const entryHigh = activeZone ? activeZone.top : Number((currentPrice + 1.8).toFixed(2));
  const entryMid = Number(((entryLow + entryHigh) / 2).toFixed(2));

  const sweptPool = pools.find((p) => p.swept);
  const internalPool = pools.find((p) => !p.swept && p.label.includes('Interne'));
  const externalPool = pools.find((p) => !p.swept && p.label.includes('Externe'));

  const stopBuffer = Math.max(2.2, Number((atr * 0.35).toFixed(2)));
  const stopLoss = isBull
    ? Number(((sweptPool ? Math.min(sweptPool.price, pdMatrix.swingLow) : entryLow) - stopBuffer).toFixed(2))
    : Number(((sweptPool ? Math.max(sweptPool.price, pdMatrix.swingHigh) : entryHigh) + stopBuffer).toFixed(2));

  const riskDist = Math.max(1.0, Math.abs(entryMid - stopLoss));
  const tp1 = internalPool
    ? internalPool.price
    : Number((isBull ? entryMid + riskDist * 1.8 : entryMid - riskDist * 1.8).toFixed(2));
  const tp2 = externalPool
    ? externalPool.price
    : Number((isBull ? entryMid + riskDist * 3.2 : entryMid - riskDist * 3.2).toFixed(2));

  const rrTp1 = Number((Math.abs(tp1 - entryMid) / riskDist).toFixed(2));
  const rrTp2 = Number((Math.abs(tp2 - entryMid) / riskDist).toFixed(2));

  let direction: 'LONG' | 'SHORT' | 'WAIT' = isBull ? 'LONG' : 'SHORT';
  let status: 'VALIDATED' | 'BLOCKED_NFP' | 'NO_CHASE_WAIT' = 'VALIDATED';

  if (nfpStatus.locked) {
    direction = 'WAIT';
    status = 'BLOCKED_NFP';
  } else if (!inPremiumDiscount || score < 4) {
    direction = 'WAIT';
    status = 'NO_CHASE_WAIT';
  }

  const macroEventLabel = nfpStatus.activeEvent
    ? `${nfpStatus.activeEvent.title} (Préc: ${nfpStatus.activeEvent.previous} | Cons: ${nfpStatus.activeEvent.consensus}${
        nfpStatus.activeEvent.actual ? ` | Réel: ${nfpStatus.activeEvent.actual}` : ''
      })`
    : 'Calendrier US dégagé';

  const contexteMacro = `Session active : ${session}. État Radar Macro : ${nfpStatus.modeLabel} (${macroEventLabel}). Corrélations inter-marchés : DXY à ${interMarket.dxyPrice.toFixed(
    2
  )} (${interMarket.dxyChangePct >= 0 ? '+' : ''}${interMarket.dxyChangePct.toFixed(
    2
  )}%) et US10Y à ${interMarket.us10yYield.toFixed(2)}% (${
    interMarket.us10yChangeBps >= 0 ? '+' : ''
  }${interMarket.us10yChangeBps} bps) — ${interMarket.summary}. Volatilité ATR(14) : ${atr.toFixed(
    2
  )} $ | RSI(14) : ${rsi.toFixed(1)}.`;

  const lectureInstitutionnelle = `${
    sweptPool
      ? `Prise de liquidité confirmée sur ${sweptPool.label} @ ${sweptPool.price.toFixed(2)}`
      : 'En attente de prise de liquidité (BSL/SSL)'
  }, suivie d’un ${
    mssConfirmed ? 'changement de structure impulsif (MSS / CHoCH)' : 'test de structure non encore validé'
  }. Prix actuel (${currentPrice.toFixed(2)}) situé à ${pdMatrix.positionPercent}% du range actif (Zone ${
    pdMatrix.zone
  }, Équilibre 50% @ ${pdMatrix.equilibrium.toFixed(2)}). POI actif : ${
    activeZone ? `${activeZone.label} [${entryLow.toFixed(2)} – ${entryHigh.toFixed(2)}]` : 'Aucun POI net'
  }. Score de confluence : ${score}/6.`;

  const planExecution =
    status === 'BLOCKED_NFP'
      ? `ATTENTE OBLIGATOIRE (NFP_LOCK) — Nouvelle prise de position suspendue (${nfpStatus.recommendation}). Niveaux surveillés après clôture M15 : Zone ${entryLow.toFixed(
          2
        )}–${entryHigh.toFixed(2)}, Invalidation ${stopLoss.toFixed(2)}, TP1 ${tp1.toFixed(
          2
        )}, TP2 ${tp2.toFixed(2)}.`
      : status === 'NO_CHASE_WAIT'
        ? `ATTENTE / NO CHASING — Le prix n’est pas dans la matrice ${
            isBull ? 'Discount (<50%)' : 'Premium (>50%)'
          } ou la confluence est insuffisante (${score}/6). Patienter pour un retracement vers ${entryLow.toFixed(
            2
          )}–${entryHigh.toFixed(2)} (SL ${stopLoss.toFixed(2)}).`
        : `${direction} XAU/USD VALIDÉ (${score}/6) — Zone d’entrée : ${entryLow.toFixed(
            2
          )} à ${entryHigh.toFixed(2)} (Mid ${entryMid.toFixed(2)}) | Stop Loss (Invalidation) : ${stopLoss.toFixed(
            2
          )} | TP1 (Liquidité interne) : ${tp1.toFixed(2)} (R:R 1:${rrTp1}) | TP2 (Liquidité externe) : ${tp2.toFixed(
            2
          )} (R:R 1:${rrTp2}).`;

  return {
    checklist: {
      htfAligned,
      liquiditySwept,
      mssConfirmed,
      inPremiumDiscount,
      validObOrFvg,
      noImminentNfp,
      score,
    },
    tradePlan: {
      direction,
      entryLow,
      entryHigh,
      entryMid,
      stopLoss,
      tp1,
      tp2,
      rrTp1,
      rrTp2,
      status,
    },
    briefing: {
      contexteMacro,
      lectureInstitutionnelle,
      planExecution,
    },
  };
}
