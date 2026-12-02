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
  computePremiumDiscount,
  evaluateInstitutionalSetup,
  evaluateNfpLock,
  generateDeterministicXauCandles,
  getActiveSession,
  parseTradingViewInput,
} from './engine/xauQuantitativeEngine';
import type {
  ClosedTradeRecord,
  DataFeedMode,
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

const STORAGE_TRADES_KEY = 'xau_institutional_closed_trades_v1';

function formatUtcHms(date: Date): string {
  return [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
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
  const [timeframe, setTimeframe] = useState<Timeframe>('M15');
  const [bias, setBias] = useState<DirectionalBias>('BULLISH');
  const [sessionOverride, setSessionOverride] = useState<'AUTO' | TradingSession>('AUTO');
  const [anchorPrice, setAnchorPrice] = useState<number>(2648.5);
  const [dailyChangePct, setDailyChangePct] = useState<number>(0.42);
  const [dataMode, setDataMode] = useState<DataFeedMode>('SIMULATION');
  const [isRefreshingLive, setIsRefreshingLive] = useState<boolean>(false);
  const [groundingSources, setGroundingSources] = useState<Array<{ title: string; uri: string }>>([]);

  // Indicator & Structure State
  const [atr, setAtr] = useState<number>(14.6);
  const [rsi, setRsi] = useState<number>(38.4);
  const [mssConfirmed, setMssConfirmed] = useState<boolean>(true);

  // Inter-market DXY / US10Y State
  const [interMarket, setInterMarket] = useState<InterMarketSnapshot>({
    dxyPrice: 105.42,
    dxyChangePct: -0.28,
    dxyBias: 'BEARISH',
    us10yYield: 4.19,
    us10yChangeBps: -3.5,
    us10yBias: 'BEARISH',
    xauConfluence: 'ALIGNED_BULLISH',
    summary: 'DXY et US10Y sous pression vendeuse, confluence haussière pour XAU/USD',
  });

  // Macro & NFP Radar State
  const [simulateNfpLock, setSimulateNfpLock] = useState<boolean>(false);
  const [macroEvents, setMacroEvents] = useState<MacroEvent[]>(() =>
    buildDefaultMacroEvents(Date.now())
  );
  const [selectedEventId, setSelectedEventId] = useState<string>('us-nfp-next');

  // Risk, Active Position & Closed Trade Journal
  const [startingEquity, setStartingEquity] = useState<number>(100000);
  const [riskPercentInput, setRiskPercentInput] = useState<number>(1);
  const [activePosition, setActivePosition] = useState<SimulatedPosition | null>(null);
  const [closedTrades, setClosedTrades] = useState<ClosedTradeRecord[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_TRADES_KEY);
      if (saved) return JSON.parse(saved) as ClosedTradeRecord[];
    } catch {
      // Ignore storage errors
    }
    return [
      {
        id: 'seed-1',
        direction: 'LONG',
        outcome: 'TP2',
        pnlDollars: 2450,
        rrRealized: 2.45,
        closedAt: '08:42:10',
      },
      {
        id: 'seed-2',
        direction: 'SHORT',
        outcome: 'SL',
        pnlDollars: -1030,
        rrRealized: -1,
        closedAt: '13:18:45',
      },
    ];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_TRADES_KEY, JSON.stringify(closedTrades));
    } catch {
      // Ignore storage errors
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
      message: 'SCAN XAU/USD M15 — Asia Low SSL swept, déplacement haussier actif',
    },
    {
      id: 'init-2',
      timestamp: formatUtcHms(new Date()),
      tag: 'SETUP',
      severity: 'bull',
      message: 'SETUP VALIDATED — Bullish MSS + FVG Discount détecté, matrice P/D favorable',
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

  const currentDate = useMemo(() => new Date(nowMs), [nowMs]);
  const liveSession = useMemo(() => getActiveSession(currentDate), [currentDate]);
  const session = sessionOverride === 'AUTO' ? liveSession : sessionOverride;
  const utcClock = useMemo(() => formatUtcHms(currentDate), [currentDate]);

  // Effective Macro Events (switches selected event inside -12m window when user toggles Simulate NFP_LOCK)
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

  const activeInterMarket = useMemo<InterMarketSnapshot>(() => {
    if (bias === 'BEARISH') {
      return {
        ...interMarket,
        dxyBias: 'BULLISH',
        dxyChangePct: Math.abs(interMarket.dxyChangePct),
        us10yBias: 'BULLISH',
        us10yChangeBps: Math.abs(interMarket.us10yChangeBps),
        xauConfluence: 'ALIGNED_BEARISH',
        summary: 'DXY et US10Y en rebond, pression baissière sur XAU/USD',
      };
    }
    return {
      ...interMarket,
      dxyBias: 'BEARISH',
      dxyChangePct: -Math.abs(interMarket.dxyChangePct),
      us10yBias: 'BEARISH',
      us10yChangeBps: -Math.abs(interMarket.us10yChangeBps),
      xauConfluence: 'ALIGNED_BULLISH',
      summary: 'DXY et US10Y sous pression vendeuse, confluence haussière pour XAU/USD',
    };
  }, [bias, interMarket]);

  const structure = useMemo(
    () =>
      generateDeterministicXauCandles({
        timeframe,
        anchorPrice,
        bias,
        nowMs,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timeframe, anchorPrice, bias]
  );

  const currentPrice = structure.candles[structure.candles.length - 1]?.close ?? anchorPrice;

  const pdMatrix = useMemo(
    () => computePremiumDiscount(structure.swingHigh, structure.swingLow, currentPrice),
    [structure.swingHigh, structure.swingLow, currentPrice]
  );

  const { checklist, tradePlan, briefing } = useMemo(
    () =>
      evaluateInstitutionalSetup({
        currentPrice,
        bias,
        session,
        nfpStatus,
        interMarket: activeInterMarket,
        pdMatrix,
        pools: structure.pools,
        zones: structure.zones,
        mssConfirmed,
        atr,
        rsi,
      }),
    [
      currentPrice,
      bias,
      session,
      nfpStatus,
      activeInterMarket,
      pdMatrix,
      structure.pools,
      structure.zones,
      mssConfirmed,
      atr,
      rsi,
    ]
  );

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

  const handleBiasChange = (nextBias: DirectionalBias) => {
    setBias(nextBias);
    appendTape(
      'SCAN',
      nextBias === 'BULLISH' ? 'bull' : 'bear',
      `SCAN XAU/USD ${timeframe} — Scénario basculé sur ${
        nextBias === 'BULLISH' ? 'SSL Sweep + Discount Long' : 'BSL Sweep + Premium Short'
      }`
    );
  };

  const handleToggleSimulateNfp = () => {
    const selected = macroEvents.find((e) => e.id === selectedEventId) ?? macroEvents[0];
    setSimulateNfpLock((prev) => {
      const next = !prev;
      if (next) {
        appendTape(
          'ALERT',
          'bear',
          `ALERT NFP_LOCK — ${selected.title} dans 12 min : exécution automatique suspendue`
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
        const impact = computeMacroImpact(ev.previous, ev.consensus, formatted);
        appendTape(
          'ALERT',
          impact === 'Haussier' ? 'bull' : impact === 'Baissier' ? 'bear' : 'info',
          `MACRO ${ev.category} RÉEL ${formatted} (Cons. ${ev.consensus}) — Impact théorique XAU/USD : ${impact}`
        );
        return { ...ev, actual: formatted, xauImpact: impact };
      })
    );
  };

  const handleApplyParsedSignal = useCallback(
    (sig: ParsedTradingViewSignal) => {
      if (!sig.accepted) {
        setParserFeedback({ ok: false, message: sig.error ?? 'Signal rejeté.' });
        appendTape('PARSER', 'bear', sig.error ?? 'Rejet actif non XAU/USD');
        return;
      }
      if (sig.price) setAnchorPrice(sig.price);
      if (sig.atr) setAtr(sig.atr);
      if (sig.rsi) setRsi(sig.rsi);
      if (sig.htfBias && sig.htfBias !== 'NEUTRAL') setBias(sig.htfBias);
      if (sig.mssConfirmed !== undefined) setMssConfirmed(sig.mssConfirmed);

      setParserFeedback({ ok: true, message: sig.rawSummary });
      appendTape('PARSER', 'bull', `PARSER XAU/USD — ${sig.rawSummary}`);
    },
    [appendTape]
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

      if (typeof data.price === 'number' && data.price > 1000) setAnchorPrice(data.price);
      if (typeof data.atr === 'number' && data.atr > 0) setAtr(data.atr);
      if (typeof data.rsi === 'number' && data.rsi > 0) setRsi(data.rsi);
      if (data.htfBias === 'BULLISH' || data.htfBias === 'BEARISH') setBias(data.htfBias);
      if (typeof data.mssConfirmed === 'boolean') setMssConfirmed(data.mssConfirmed);

      setParserFeedback({ ok: true, message: data.summaryFr || 'Capture XAU/USD analysée.' });
      appendTape('PARSER', 'bull', `VISION XAU/USD — ${data.summaryFr}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur d’analyse capture';
      setParserFeedback({ ok: false, message: msg });
      appendTape('ALERT', 'warn', msg);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleRefreshLive = async () => {
    setIsRefreshingLive(true);
    try {
      const res = await fetch('/api/market/live-grounding', { method: 'POST' });
      const data = (await res.json()) as LiveGroundingPayload & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Erreur de synchronisation live');
      }

      if (typeof data.xauPrice === 'number' && data.xauPrice > 1000) {
        const deltaPct = ((data.xauPrice - anchorPrice) / anchorPrice) * 100;
        setAnchorPrice(data.xauPrice);
        setDailyChangePct(Number(deltaPct.toFixed(2)));
        setDataMode('LIVE_GROUNDED');
      }
      if (typeof data.dxyPrice === 'number' || typeof data.us10yYield === 'number') {
        setInterMarket((prev) => ({
          ...prev,
          dxyPrice: data.dxyPrice ?? prev.dxyPrice,
          dxyBias: data.dxyBias ?? prev.dxyBias,
          us10yYield: data.us10yYield ?? prev.us10yYield,
          summary: data.macroNote || prev.summary,
        }));
      }
      if (data.nextHighImpactEvent) {
        const ev = data.nextHighImpactEvent;
        setMacroEvents((prev) =>
          prev.map((item) =>
            item.id === selectedEventId
              ? {
                  ...item,
                  title: ev.title || item.title,
                  previous: ev.previous || item.previous,
                  consensus: ev.consensus || item.consensus,
                  actual: ev.actual ?? null,
                  xauImpact: computeMacroImpact(
                    ev.previous || item.previous,
                    ev.consensus || item.consensus,
                    ev.actual ?? null
                  ),
                }
              : item
          )
        );
      }
      setGroundingSources(data.sources ?? []);
      appendTape(
        'GROUNDING',
        'bull',
        `LIVE GROUNDED — XAU/USD @ $${(data.xauPrice ?? anchorPrice).toFixed(2)} | ${data.macroNote}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Grounding indisponible';
      setDataMode('SIMULATION');
      appendTape('GROUNDING', 'warn', `${msg} — Mode SIMULATION actif`);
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
      `POSITION CLÔTURÉE (${outcome}) — ${pnlDollars >= 0 ? '+' : ''}$${pnlDollars.toFixed(2)} (${
        rrRealized >= 0 ? '+' : ''
      }${rrRealized}R)`
    );
  };

  const handleResetMetrics = () => {
    setClosedTrades([]);
    setActivePosition(null);
    appendTape('RISK', 'info', 'Journal de simulation réinitialisé à 0 trade.');
  };

  return (
    <div className="min-h-screen bg-[#080410] text-slate-100 flex flex-col">
      <TopMetricsBar
        spotPrice={currentPrice}
        dailyChangePct={dailyChangePct}
        dataMode={dataMode}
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
              candles={structure.candles}
              pools={structure.pools}
              zones={structure.zones}
              pdMatrix={pdMatrix}
              tradePlan={tradePlan}
              timeframe={timeframe}
              bias={bias}
              midnightNyOpen={structure.midnightNyOpen}
              londonOpen={structure.londonOpen}
              midnightNyIndex={structure.midnightNyIndex}
              londonOpenIndex={structure.londonOpenIndex}
              onTimeframeChange={setTimeframe}
              onBiasChange={handleBiasChange}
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
              interMarket={activeInterMarket}
              atr={atr}
              rsi={rsi}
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
