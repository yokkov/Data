import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopMetricsBar } from './components/TopMetricsBar';
import { XauChartWorkspace } from './components/XauChartWorkspace';
import { RightIntelPanel } from './components/RightIntelPanel';
import { InstitutionalBriefingAndParser } from './components/InstitutionalBriefingAndParser';
import { SignalTapeConsole } from './components/SignalTapeConsole';
import {
  calculateXauPositionSize,
  computeAccountMetricsFromTrades,
  computeMacroImpact,
  evaluateInstitutionalSetup,
  evaluateNfpLock,
  generateDeterministicXauCandles,
  getActiveSession,
  parseTradingViewInput,
} from './engine/xauQuantitativeEngine';
import { buildMarketView, toChartCandles } from './engine/marketView';
import type { RawCandle } from './market/twelveData';
import type {
  Candle,
  ClosedTradeRecord,
  DirectionalBias,
  InterMarketSnapshot,
  LiveGroundingPayload,
  MacroEvent,
  ParsedTradingViewSignal,
  SignalTapeEntry,
  SimulatedPosition,
  Timeframe,
  TradingSession,
} from './types/trading';

// v2: v1 stored seeded fake trades that must not resurface as real statistics.
const STORAGE_TRADES_KEY = 'xau_institutional_closed_trades_v2';
const FEED_REFRESH_MS = 60_000;
/** Anchor of the synthetic DEMO series only. Never shown as a market price in LIVE mode. */
const DEMO_ANCHOR_PRICE = 2648.5;
const DEMO_HTF: Record<Timeframe, Timeframe> = { M5: 'H1', M15: 'H4', H1: 'H4', H4: 'H4' };

type FeedState =
  | { mode: 'DEMO'; reason: string }
  | {
      mode: 'LIVE_FEED';
      timeframe: Timeframe;
      htfTimeframe: string;
      candles: Candle[];
      htfCandles: Candle[];
      fetchedAtIso: string;
      staleReason: string | null;
    };

interface CandlesResponse {
  candles: RawCandle[];
  htfCandles: RawCandle[];
  htfTimeframe: string;
  fetchedAtIso: string;
  error?: string;
}

function formatUtcHms(date: Date): string {
  return [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

function loadClosedTrades(): ClosedTradeRecord[] {
  try {
    const saved = window.localStorage.getItem(STORAGE_TRADES_KEY);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is ClosedTradeRecord =>
        Boolean(t) &&
        typeof t === 'object' &&
        typeof (t as ClosedTradeRecord).pnlDollars === 'number' &&
        !String((t as ClosedTradeRecord).id).startsWith('seed-')
    );
  } catch {
    return [];
  }
}

function buildDefaultMacroEvents(baseNowMs: number): MacroEvent[] {
  return [
    {
      id: 'us-nfp-next',
      title: 'US Non-Farm Payrolls (NFP)',
      category: 'NFP',
      impact: 'HIGH',
      timestampMs: baseNowMs + 4 * 3600 * 1000,
      previous: '185K',
      consensus: '190K',
      actual: null,
      xauImpact: 'Neutre',
    },
    {
      id: 'us-cpi-next',
      title: 'US Core CPI (YoY)',
      category: 'CPI',
      impact: 'HIGH',
      timestampMs: baseNowMs + 26 * 3600 * 1000,
      previous: '3.3%',
      consensus: '3.2%',
      actual: null,
      xauImpact: 'Neutre',
    },
    {
      id: 'us-fomc-next',
      title: 'FOMC Rate Decision & Powell',
      category: 'FOMC',
      impact: 'HIGH',
      timestampMs: baseNowMs + 72 * 3600 * 1000,
      previous: '4.50%',
      consensus: '4.25%',
      actual: null,
      xauImpact: 'Neutre',
    },
    {
      id: 'us-pce-next',
      title: 'US Core PCE Price Index',
      category: 'PCE',
      impact: 'HIGH',
      timestampMs: baseNowMs + 110 * 3600 * 1000,
      previous: '2.8%',
      consensus: '2.7%',
      actual: null,
      xauImpact: 'Neutre',
    },
  ];
}

export default function App() {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [demoEpochMs] = useState<number>(() => Date.now());
  const [timeframe, setTimeframe] = useState<Timeframe>('M15');
  const [scenario, setScenario] = useState<DirectionalBias>('BULLISH');
  const [sessionOverride, setSessionOverride] = useState<'AUTO' | TradingSession>('AUTO');
  const [demoAnchorPrice, setDemoAnchorPrice] = useState<number>(DEMO_ANCHOR_PRICE);
  const [feed, setFeed] = useState<FeedState>({ mode: 'DEMO', reason: 'connexion au flux…' });
  const [isRefreshingLive, setIsRefreshingLive] = useState<boolean>(false);
  const [groundingSources, setGroundingSources] = useState<Array<{ title: string; uri: string }>>([]);

  // Inter-market DXY / US10Y: unknown until synchronised (never pre-filled with fake values)
  const [interMarket, setInterMarket] = useState<InterMarketSnapshot | null>(null);

  // Macro & NFP Radar State
  const [simulateNfpLock, setSimulateNfpLock] = useState<boolean>(false);
  const [macroEvents, setMacroEvents] = useState<MacroEvent[]>(() =>
    buildDefaultMacroEvents(Date.now())
  );
  const [selectedEventId, setSelectedEventId] = useState<string>('us-nfp-next');

  // Risk, Active Position & Closed Trade Journal (simulation only, starts empty)
  const [startingEquity, setStartingEquity] = useState<number>(100000);
  const [riskPercentInput, setRiskPercentInput] = useState<number>(1);
  const [activePosition, setActivePosition] = useState<SimulatedPosition | null>(null);
  const [closedTrades, setClosedTrades] = useState<ClosedTradeRecord[]>(loadClosedTrades);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_TRADES_KEY, JSON.stringify(closedTrades));
    } catch {
      // Storage unavailable (private mode): the journal simply is not persisted.
    }
  }, [closedTrades]);

  const accountMetrics = useMemo(
    () => computeAccountMetricsFromTrades(startingEquity, closedTrades),
    [startingEquity, closedTrades]
  );

  // Parser & Image State
  const [parserFeedback, setParserFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState<boolean>(false);

  // Signal Tape Logs
  const [tapeEntries, setTapeEntries] = useState<SignalTapeEntry[]>(() => [
    {
      id: 'init-1',
      timestamp: formatUtcHms(new Date()),
      tag: 'SCAN',
      severity: 'info',
      message: 'Initialisation — récupération des bougies XAU/USD…',
    },
  ]);

  const appendTape = useCallback(
    (tag: SignalTapeEntry['tag'], severity: SignalTapeEntry['severity'], message: string) => {
      setTapeEntries((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: formatUtcHms(new Date()),
          tag,
          severity,
          message,
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  // Live UTC Clock tick (1s)
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Market data feed: real candles from the server, refreshed every minute.
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch(`/api/market/candles?timeframe=${timeframe}`);
        const data = (await res.json()) as CandlesResponse;
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        if (cancelled) return;
        setFeed({
          mode: 'LIVE_FEED',
          timeframe,
          htfTimeframe: data.htfTimeframe,
          candles: toChartCandles(data.candles),
          htfCandles: toChartCandles(data.htfCandles),
          fetchedAtIso: data.fetchedAtIso,
          staleReason: null,
        });
      } catch (err) {
        if (cancelled) return;
        const reason = err instanceof Error ? err.message : 'Flux de données indisponible';
        setFeed((prev) => {
          // Keep the last real candles on a transient failure rather than switching to synthetic ones.
          if (prev.mode === 'LIVE_FEED' && prev.timeframe === timeframe) {
            return prev.staleReason === reason ? prev : { ...prev, staleReason: reason };
          }
          return prev.mode === 'DEMO' && prev.reason === reason ? prev : { mode: 'DEMO', reason };
        });
      }
    };

    void load();
    const id = window.setInterval(() => void load(), FEED_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [timeframe]);

  const feedStatusKey =
    feed.mode === 'LIVE_FEED' ? `live|${feed.timeframe}|${feed.staleReason ?? ''}` : `demo|${feed.reason}`;
  useEffect(() => {
    if (feed.mode === 'LIVE_FEED') {
      if (feed.staleReason) {
        appendTape('ALERT', 'warn', `FLUX — rafraîchissement échoué (${feed.staleReason}) : dernières bougies réelles conservées`);
      } else {
        appendTape('SCAN', 'info', `FLUX LIVE — ${feed.candles.length} bougies XAU/USD ${feed.timeframe} + ${feed.htfTimeframe} (HTF)`);
      }
    } else if (feed.reason !== 'connexion au flux…') {
      appendTape('ALERT', 'warn', `MODE DÉMO — ${feed.reason} Les bougies affichées sont synthétiques.`);
    }
    // Log only when the feed status itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedStatusKey]);

  const currentDate = useMemo(() => new Date(nowMs), [nowMs]);
  const liveSession = useMemo(() => getActiveSession(currentDate), [currentDate]);
  const session = sessionOverride === 'AUTO' ? liveSession : sessionOverride;
  const utcClock = useMemo(() => formatUtcHms(currentDate), [currentDate]);

  // Effective Macro Events (moves the selected event inside the lock window when simulating NFP_LOCK)
  const effectiveEvents = useMemo<MacroEvent[]>(() => {
    return macroEvents.map((ev) => {
      if (simulateNfpLock && ev.id === selectedEventId) {
        return {
          ...ev,
          timestampMs: nowMs + 12 * 60000,
        };
      }
      return ev;
    });
  }, [macroEvents, simulateNfpLock, selectedEventId, nowMs]);

  const nfpStatus = useMemo(
    () => evaluateNfpLock(effectiveEvents, nowMs),
    [effectiveEvents, nowMs]
  );

  const scenarioDirection = scenario === 'BEARISH' ? 'BEARISH' : 'BULLISH';

  const demoSeries = useMemo(() => {
    const params = { anchorPrice: demoAnchorPrice, bias: scenarioDirection, nowMs: demoEpochMs } as const;
    return {
      candles: generateDeterministicXauCandles({ ...params, timeframe }).candles,
      htfCandles: generateDeterministicXauCandles({ ...params, timeframe: DEMO_HTF[timeframe] }).candles,
    };
  }, [demoAnchorPrice, scenarioDirection, demoEpochMs, timeframe]);

  const series = feed.mode === 'LIVE_FEED' ? feed : demoSeries;

  const view = useMemo(
    () => buildMarketView(series.candles, series.htfCandles, scenarioDirection),
    [series.candles, series.htfCandles, scenarioDirection]
  );
  const { setup, pdMatrix, currentPrice } = view;

  const { checklist, tradePlan, briefing } = useMemo(
    () =>
      evaluateInstitutionalSetup({
        currentPrice,
        bias: scenarioDirection,
        htfBias: view.htfBias,
        session,
        nfpStatus,
        interMarket,
        pdMatrix,
        pools: setup.pools,
        zones: setup.zones,
        mssConfirmed: setup.structureShift !== null,
        atr: view.atr,
        rsi: view.rsi,
      }),
    [currentPrice, scenarioDirection, view, session, nfpStatus, interMarket, pdMatrix, setup]
  );

  // Log detection changes (keyed on candle times so a refresh with the same structure stays quiet).
  const sweepTime = setup.sweep ? series.candles[setup.sweep.sweepIndex]?.time : null;
  const shiftTime = setup.structureShift ? series.candles[setup.structureShift.breakIndex]?.time : null;
  const detectionKey = `${feed.mode}|${timeframe}|${scenarioDirection}|${sweepTime}|${shiftTime}|${view.htfBias}`;
  useEffect(() => {
    const parts = [
      setup.sweep
        ? `${setup.sweep.side} balayée @ ${setup.sweep.level.toFixed(2)}`
        : `aucune prise de liquidité ${scenarioDirection === 'BULLISH' ? 'SSL' : 'BSL'} valide`,
      setup.structureShift
        ? `${setup.structureShift.kind} @ ${setup.structureShift.level.toFixed(2)}`
        : 'pas de cassure de structure',
      `HTF ${view.htfBias}`,
    ];
    appendTape(
      'SCAN',
      setup.sweep && setup.structureShift ? (scenarioDirection === 'BULLISH' ? 'bull' : 'bear') : 'info',
      `SCAN XAU/USD ${timeframe} ${scenarioDirection === 'BULLISH' ? 'LONG' : 'SHORT'}${
        feed.mode === 'DEMO' ? ' (DÉMO)' : ''
      } — ${parts.join(' · ')}`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detectionKey]);

  const riskCalc = useMemo(
    () =>
      calculateXauPositionSize({
        equity: accountMetrics.equity,
        riskPercent: riskPercentInput,
        entryPrice: tradePlan.entryMid,
        stopLossPrice: tradePlan.stopLoss,
        tp1Price: tradePlan.tp1,
        tp2Price: tradePlan.tp2,
        nfpLocked: nfpStatus.locked,
      }),
    [accountMetrics.equity, riskPercentInput, tradePlan, nfpStatus.locked]
  );

  const handleScenarioChange = (next: DirectionalBias) => {
    setScenario(next);
  };

  const handleToggleSimulateNfp = () => {
    const selected = macroEvents.find((e) => e.id === selectedEventId) ?? macroEvents[0];
    setSimulateNfpLock((prev) => {
      const next = !prev;
      if (next) {
        appendTape(
          'ALERT',
          'bear',
          `ALERT NFP_LOCK (simulé) — ${selected.title} dans 12 min : exécution suspendue`
        );
      } else {
        appendTape('ALERT', 'bull', 'RADAR NOMINAL — Fenêtre NFP_LOCK levée');
      }
      return next;
    });
  };

  const handleSimulateActualOutcome = (mode: 'SOFT' | 'HOT' | 'PENDING') => {
    setMacroEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== selectedEventId) return ev;
        if (mode === 'PENDING') {
          return { ...ev, actual: null, xauImpact: 'Neutre' };
        }
        const consNum = parseFloat(ev.consensus.replace(/[^0-9.-]/g, ''));
        const suffix = ev.consensus.replace(/[0-9.-]/g, '');
        const delta = Math.max(0.2, Math.abs(consNum) * 0.12);
        const simulatedVal = mode === 'HOT' ? consNum + delta : consNum - delta;
        const formatted = Number.isInteger(consNum)
          ? `${Math.round(simulatedVal)}${suffix}`
          : `${simulatedVal.toFixed(2)}${suffix}`;
        const impact = computeMacroImpact(ev.previous, ev.consensus, formatted, ev.title);
        appendTape(
          'ALERT',
          impact === 'Haussier' ? 'bull' : impact === 'Baissier' ? 'bear' : 'info',
          `MACRO ${ev.category} RÉEL (simulé) ${formatted} (Cons. ${ev.consensus}) — Impact théorique XAU/USD : ${impact}`
        );
        return { ...ev, actual: formatted, xauImpact: impact };
      })
    );
  };

  /**
   * External signals (TradingView / chart screenshots) only choose the scenario to evaluate.
   * Structure, indicators and price always come from the candles, so they are logged for comparison.
   */
  const handleApplyParsedSignal = useCallback(
    (sig: ParsedTradingViewSignal) => {
      if (!sig.accepted) {
        setParserFeedback({ ok: false, message: sig.error ?? 'Signal rejeté.' });
        appendTape('PARSER', 'bear', sig.error ?? 'Rejet actif non XAU/USD');
        return;
      }
      if (sig.htfBias === 'BULLISH' || sig.htfBias === 'BEARISH') setScenario(sig.htfBias);
      if (feed.mode === 'DEMO' && sig.price) setDemoAnchorPrice(sig.price);

      const comparison = [
        sig.rsi !== undefined ? `RSI TV ${sig.rsi} / calculé ${view.rsi ?? 'n/d'}` : null,
        sig.atr !== undefined ? `ATR TV ${sig.atr} / calculé ${view.atr ?? 'n/d'}` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      setParserFeedback({ ok: true, message: sig.rawSummary });
      appendTape('PARSER', 'bull', `PARSER XAU/USD — ${sig.rawSummary}${comparison ? ` (${comparison})` : ''}`);
    },
    [appendTape, feed.mode, view.rsi, view.atr]
  );

  const handleRawParseRequest = (raw: string) => {
    const parsed = parseTradingViewInput(raw);
    handleApplyParsedSignal(parsed);
  };

  const handleAnalyzeImage = async (file: File, notes: string) => {
    setIsAnalyzingImage(true);
    setParserFeedback(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Lecture image impossible'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/analyze/chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type || 'image/png',
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Échec analyse capture');
      }
      if (data.isXauUsd === false) {
        const msg = data.rejectionReason || 'Actif rejeté : la capture ne concerne pas XAU/USD.';
        setParserFeedback({ ok: false, message: msg });
        appendTape('PARSER', 'bear', msg);
        return;
      }

      if (data.htfBias === 'BULLISH' || data.htfBias === 'BEARISH') setScenario(data.htfBias);

      setParserFeedback({ ok: true, message: data.summaryFr || 'Capture XAU/USD analysée.' });
      appendTape('PARSER', 'bull', `VISION XAU/USD (lecture IA, indicative) — ${data.summaryFr}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur d’analyse capture';
      setParserFeedback({ ok: false, message: msg });
      appendTape('ALERT', 'warn', msg);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  /** Web-search grounding: macro context and DXY/US10Y only. Prices come from the candle feed. */
  const handleRefreshLive = async () => {
    setIsRefreshingLive(true);
    try {
      const res = await fetch('/api/market/live-grounding', { method: 'POST' });
      const data = (await res.json()) as LiveGroundingPayload & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Erreur de synchronisation macro');
      }

      if (typeof data.dxyPrice === 'number' && typeof data.us10yYield === 'number') {
        const dxyBias = data.dxyBias ?? 'NEUTRAL';
        setInterMarket({
          dxyPrice: data.dxyPrice,
          dxyChangePct: null,
          dxyBias,
          us10yYield: data.us10yYield,
          us10yChangeBps: null,
          us10yBias: 'NEUTRAL',
          xauConfluence:
            dxyBias === 'BEARISH' ? 'ALIGNED_BULLISH' : dxyBias === 'BULLISH' ? 'ALIGNED_BEARISH' : 'DIVERGENT',
          summary: data.macroNote || 'Contexte macro synchronisé',
        });
      } else {
        appendTape('GROUNDING', 'warn', 'DXY / US10Y non fournis par la recherche : inter-marché inchangé');
      }
      if (data.nextHighImpactEvent) {
        const ev = data.nextHighImpactEvent;
        setMacroEvents((prev) =>
          prev.map((item) => {
            if (item.id !== selectedEventId) return item;
            const title = ev.title || item.title;
            const previous = ev.previous || item.previous;
            const consensus = ev.consensus || item.consensus;
            const actual = ev.actual ?? null;
            return {
              ...item,
              title,
              previous,
              consensus,
              actual,
              xauImpact: computeMacroImpact(previous, consensus, actual, title),
            };
          })
        );
      }
      setGroundingSources(data.sources ?? []);
      const webPrice =
        typeof data.xauPrice === 'number' ? ` | XAU indicatif (recherche web) ${data.xauPrice.toFixed(2)}` : '';
      appendTape('GROUNDING', 'info', `MACRO SYNC — ${data.macroNote}${webPrice}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Synchronisation macro indisponible';
      appendTape('GROUNDING', 'warn', msg);
    } finally {
      setIsRefreshingLive(false);
    }
  };

  const handleSimulateExecute = () => {
    if (!riskCalc.canExecute || tradePlan.status !== 'VALIDATED') return;
    if (tradePlan.direction !== 'LONG' && tradePlan.direction !== 'SHORT') return;

    const pos: SimulatedPosition = {
      id: `pos-${Date.now()}`,
      direction: tradePlan.direction,
      entryPrice: tradePlan.entryMid,
      stopLoss: tradePlan.stopLoss,
      tp1: tradePlan.tp1,
      tp2: tradePlan.tp2,
      lotSize: riskCalc.lotSize,
      riskDollars: riskCalc.riskDollars,
      openedAt: utcClock,
    };
    setActivePosition(pos);
    appendTape(
      'RISK',
      tradePlan.direction === 'LONG' ? 'bull' : 'bear',
      `ORDRE SIMULÉ OUVERT ${tradePlan.direction} XAU/USD — ${riskCalc.lotSize.toFixed(2)} lots @ ${tradePlan.entryMid.toFixed(
        2
      )} | SL ${tradePlan.stopLoss.toFixed(2)} | TP1 ${tradePlan.tp1.toFixed(2)} | TP2 ${tradePlan.tp2.toFixed(2)}`
    );
  };

  const handleClosePosition = (outcome: 'TP1' | 'TP2' | 'SL' | 'CANCEL') => {
    if (!activePosition) return;
    if (outcome === 'CANCEL') {
      setActivePosition(null);
      return;
    }

    const exitPrice =
      outcome === 'TP1'
        ? activePosition.tp1
        : outcome === 'TP2'
          ? activePosition.tp2
          : activePosition.stopLoss;
    const priceDiff =
      activePosition.direction === 'LONG'
        ? exitPrice - activePosition.entryPrice
        : activePosition.entryPrice - exitPrice;
    const pnlDollars = Number((activePosition.lotSize * priceDiff * 100).toFixed(2));
    const rrRealized = Number((pnlDollars / Math.max(1, activePosition.riskDollars)).toFixed(2));

    const record: ClosedTradeRecord = {
      id: `tr-${Date.now()}`,
      direction: activePosition.direction,
      outcome,
      pnlDollars,
      rrRealized,
      closedAt: utcClock,
    };

    setClosedTrades((prev) => [...prev, record]);
    setActivePosition(null);
    appendTape(
      'RISK',
      pnlDollars >= 0 ? 'bull' : 'bear',
      `POSITION SIMULÉE CLÔTURÉE (${outcome}) — ${pnlDollars >= 0 ? '+' : ''}$${pnlDollars.toFixed(2)} (${
        rrRealized >= 0 ? '+' : ''
      }${rrRealized}R)`
    );
  };

  const handleResetMetrics = () => {
    setClosedTrades([]);
    setActivePosition(null);
    appendTape('RISK', 'info', 'Journal de simulation réinitialisé à 0 trade.');
  };

  const feedDetail =
    feed.mode === 'LIVE_FEED'
      ? `TWELVE DATA ${feed.timeframe}/${feed.htfTimeframe} · ${formatUtcHms(new Date(feed.fetchedAtIso))} UTC${
          feed.staleReason ? ' · ⚠ RAFRAÎCHISSEMENT ÉCHOUÉ' : ''
        }`
      : feed.reason;

  return (
    <div className="min-h-screen bg-[#080410] text-slate-100 flex flex-col">
      <TopMetricsBar
        spotPrice={currentPrice}
        dailyChangePct={view.changeSinceNyOpenPct}
        dataMode={feed.mode}
        feedDetail={feedDetail}
        session={session}
        sessionOverride={sessionOverride}
        onSessionOverrideChange={setSessionOverride}
        utcClock={utcClock}
        nfpStatus={nfpStatus}
        metrics={accountMetrics}
        hasClosedTrades={closedTrades.length > 0}
        onResetMetrics={handleResetMetrics}
        isRefreshingLive={isRefreshingLive}
        onRefreshLive={handleRefreshLive}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          {/* Center Workspace: Chart + Structured Analysis + Parser */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <XauChartWorkspace
              candles={view.candles}
              pools={setup.pools}
              zones={setup.zones}
              pdMatrix={pdMatrix}
              tradePlan={tradePlan}
              timeframe={timeframe}
              bias={scenarioDirection}
              midnightNyOpen={view.midnightNy?.price ?? null}
              londonOpen={view.londonOpen?.price ?? null}
              midnightNyIndex={view.midnightNy?.index ?? null}
              londonOpenIndex={view.londonOpen?.index ?? null}
              onTimeframeChange={setTimeframe}
              onBiasChange={handleScenarioChange}
            />

            <InstitutionalBriefingAndParser
              briefing={briefing}
              groundingSources={groundingSources}
              onApplyParsedSignal={handleApplyParsedSignal}
              onAnalyzeImage={handleAnalyzeImage}
              isAnalyzingImage={isAnalyzingImage}
              parserFeedback={parserFeedback}
              onRawParseRequest={handleRawParseRequest}
            />
          </div>

          {/* Right Panel: Radar NFP, Confluence /6, Risk Calculator & Active Position */}
          <div className="lg:col-span-4">
            <RightIntelPanel
              nfpStatus={nfpStatus}
              macroEvents={effectiveEvents}
              selectedEventId={selectedEventId}
              onSelectEvent={setSelectedEventId}
              onSimulateActualOutcome={handleSimulateActualOutcome}
              simulateNfpLock={simulateNfpLock}
              onToggleSimulateNfp={handleToggleSimulateNfp}
              interMarket={interMarket}
              atr={view.atr}
              rsi={view.rsi}
              checklist={checklist}
              tradePlan={tradePlan}
              equityInput={startingEquity}
              riskPercentInput={riskPercentInput}
              onEquityChange={(v) => setStartingEquity(v)}
              onRiskPercentChange={(v) => setRiskPercentInput(v)}
              riskCalc={riskCalc}
              activePosition={activePosition}
              onSimulateExecute={handleSimulateExecute}
              onClosePosition={handleClosePosition}
            />
          </div>
        </div>

        <SignalTapeConsole
          entries={tapeEntries}
          onClear={() => setTapeEntries([])}
        />
      </main>

      <footer className="border-t border-[#b829ea]/20 bg-[#06030c] px-4 py-3 text-center font-mono text-[11px] text-slate-400">
        XAU/USD Institutional Engine — Outil d&apos;aide à la décision et de simulation quantitatif, ne constitue pas un conseil en investissement.
      </footer>
    </div>
  );
}
