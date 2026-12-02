import { AlertTriangle, Check, X, Calculator, Activity, ShieldCheck } from 'lucide-react';
import type {
  ConfluenceChecklist,
  InterMarketSnapshot,
  MacroEvent,
  NfpLockStatus,
  RiskCalculation,
  SimulatedPosition,
  TradePlan,
} from '../types/trading';

interface RightIntelPanelProps {
  nfpStatus: NfpLockStatus;
  macroEvents: MacroEvent[];
  selectedEventId: string;
  onSelectEvent: (id: string) => void;
  onSimulateActualOutcome: (mode: 'SOFT' | 'HOT' | 'PENDING') => void;
  simulateNfpLock: boolean;
  onToggleSimulateNfp: () => void;
  interMarket: InterMarketSnapshot | null;
  atr: number | null;
  rsi: number | null;
  checklist: ConfluenceChecklist;
  tradePlan: TradePlan;
  equityInput: number;
  riskPercentInput: number;
  onEquityChange: (val: number) => void;
  onRiskPercentChange: (val: number) => void;
  riskCalc: RiskCalculation;
  activePosition: SimulatedPosition | null;
  onSimulateExecute: () => void;
  onClosePosition: (outcome: 'TP1' | 'TP2' | 'SL' | 'CANCEL') => void;
}

export function RightIntelPanel({
  nfpStatus,
  macroEvents,
  selectedEventId,
  onSelectEvent,
  onSimulateActualOutcome,
  simulateNfpLock,
  onToggleSimulateNfp,
  interMarket,
  atr,
  rsi,
  checklist,
  tradePlan,
  equityInput,
  riskPercentInput,
  onEquityChange,
  onRiskPercentChange,
  riskCalc,
  activePosition,
  onSimulateExecute,
  onClosePosition,
}: RightIntelPanelProps) {
  const macroEvent = macroEvents.find((e) => e.id === selectedEventId) ?? macroEvents[0];

  const checklistItems = [
    { label: 'Biais HTF (H4/H1) aligné', ok: checklist.htfAligned },
    { label: 'Prise de liquidité (Sweep BSL/SSL) effectuée', ok: checklist.liquiditySwept },
    { label: 'Cassure de structure (MSS / CHoCH) confirmée', ok: checklist.mssConfirmed },
    { label: 'Retracement en zone Premium / Discount', ok: checklist.inPremiumDiscount },
    { label: 'Présence d’un Order Block ou FVG valide', ok: checklist.validObOrFvg },
    { label: 'Aucune annonce NFP/FOMC imminente', ok: checklist.noImminentNfp },
  ];

  const impactColor =
    macroEvent.xauImpact === 'Haussier'
      ? 'text-[#00ff9d]'
      : macroEvent.xauImpact === 'Baissier'
        ? 'text-[#ff2a6d]'
        : 'text-[#00f0ff]';

  return (
    <aside aria-label="Intel Institutionnel et Radar NFP" className="flex flex-col gap-4">
      {/* 1. Carte Macro / NFP & Corrélations */}
      <section className="terminal-panel-cyan rounded-lg p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#00f0ff]" aria-hidden="true" />
            <span>Radar NFP &amp; Macro US</span>
          </h2>
          <button
            type="button"
            onClick={onToggleSimulateNfp}
            className={`px-2.5 py-1 rounded border font-mono text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              simulateNfpLock
                ? 'border-[#ff2a6d]/60 bg-[#ff2a6d]/20 text-[#ff2a6d]'
                : 'border-[#b829ea]/50 bg-[#b829ea]/15 text-purple-200 hover:bg-[#b829ea]/25'
            }`}
          >
            {simulateNfpLock ? 'Désactiver Test NFP' : 'Simuler NFP_LOCK'}
          </button>
        </div>

        {/* NFP Lock Banner */}
        <div
          data-testid="nfp-status-box"
          className={`rounded border p-2.5 text-xs ${
            nfpStatus.locked
              ? 'border-[#ff2a6d]/70 bg-[#ff2a6d]/12 text-rose-100'
              : 'border-[#00ff9d]/35 bg-[#00ff9d]/8 text-emerald-100'
          }`}
        >
          <div className="flex items-center justify-between font-mono text-[11px] font-bold">
            <span className="flex items-center gap-1.5">
              {nfpStatus.locked ? (
                <AlertTriangle className="h-3.5 w-3.5 text-[#ff2a6d]" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-[#00ff9d]" aria-hidden="true" />
              )}
              {nfpStatus.modeLabel}
            </span>
            {nfpStatus.minutesDelta !== null && (
              <span className="tabular-nums">
                T{nfpStatus.minutesDelta >= 0 ? `+${nfpStatus.minutesDelta}` : nfpStatus.minutesDelta}m
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-200">{nfpStatus.reason}</p>
          {nfpStatus.locked && (
            <p className="mt-1 text-[11px] font-medium text-[#ff8fab]">
              {nfpStatus.recommendation}
            </p>
          )}
        </div>

        {/* Macro Calendar Event Selector + Précédent vs Consensus vs Réel */}
        <div className="rounded border border-slate-800 bg-[#080410] p-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label htmlFor="macro-event-select" className="sr-only">
              Événement macro US surveillé
            </label>
            <select
              id="macro-event-select"
              value={macroEvent.id}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="rounded border border-slate-700 bg-[#0d0718] px-2 py-1 font-mono text-[11px] font-medium text-white focus:border-[#00f0ff] focus:outline-none cursor-pointer max-w-[200px]"
            >
              {macroEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
            <span
              data-testid="macro-xau-impact"
              className={`font-mono text-[11px] font-semibold whitespace-nowrap ${impactColor}`}
            >
              Impact XAU : {macroEvent.xauImpact}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
            <div>
              <div className="text-slate-500">Précédent</div>
              <div className="font-semibold text-slate-200">{macroEvent.previous}</div>
            </div>
            <div>
              <div className="text-slate-500">Consensus</div>
              <div className="font-semibold text-[#00f0ff]">{macroEvent.consensus}</div>
            </div>
            <div>
              <div className="text-slate-500">Réel</div>
              <div data-testid="macro-actual-value" className="font-semibold text-white">
                {macroEvent.actual ?? 'En attente'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/70 pt-2 font-mono text-[10px]">
            <span className="text-slate-400">Simuler Réel:</span>
            <button
              type="button"
              onClick={() => onSimulateActualOutcome('SOFT')}
              className="rounded border border-[#00ff9d]/40 bg-[#00ff9d]/10 px-2 py-0.5 text-[#00ff9d] hover:bg-[#00ff9d]/20 cursor-pointer"
            >
              Sous Cons. (Haussier)
            </button>
            <button
              type="button"
              onClick={() => onSimulateActualOutcome('HOT')}
              className="rounded border border-[#ff2a6d]/40 bg-[#ff2a6d]/10 px-2 py-0.5 text-[#ff8fab] hover:bg-[#ff2a6d]/20 cursor-pointer"
            >
              Au-dessus (Baissier)
            </button>
            {macroEvent.actual && (
              <button
                type="button"
                onClick={() => onSimulateActualOutcome('PENDING')}
                className="rounded border border-slate-700 px-1.5 py-0.5 text-slate-300 hover:text-white cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* DXY, US10Y & ATR */}
        <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
          <div className="rounded border border-slate-800 bg-[#080410] p-2">
            <div className="text-[10px] text-slate-400">DXY BIAS</div>
            {interMarket ? (
              <>
                <div className="font-bold text-white">{interMarket.dxyPrice.toFixed(2)}</div>
                <div
                  className={`text-[10px] font-semibold ${
                    interMarket.dxyBias === 'BEARISH' ? 'text-[#00ff9d]' : 'text-[#ff2a6d]'
                  }`}
                >
                  {interMarket.dxyBias}
                  {interMarket.dxyChangePct !== null &&
                    ` (${interMarket.dxyChangePct >= 0 ? '+' : ''}${interMarket.dxyChangePct.toFixed(2)}%)`}
                </div>
              </>
            ) : (
              <div className="text-slate-500" title="Cliquer sur Sync Macro / DXY">— non synchronisé</div>
            )}
          </div>
          <div className="rounded border border-slate-800 bg-[#080410] p-2">
            <div className="text-[10px] text-slate-400">US10Y</div>
            {interMarket ? (
              <>
                <div className="font-bold text-white">{interMarket.us10yYield.toFixed(2)}%</div>
                {interMarket.us10yChangeBps !== null && (
                  <div className="text-[10px] text-slate-300">
                    {interMarket.us10yChangeBps >= 0 ? '+' : ''}
                    {interMarket.us10yChangeBps} bps
                  </div>
                )}
              </>
            ) : (
              <div className="text-slate-500">—</div>
            )}
          </div>
          <div className="rounded border border-slate-800 bg-[#080410] p-2">
            <div className="text-[10px] text-slate-400">ATR / RSI (14)</div>
            <div className="font-bold text-[#00f0ff]">{atr !== null ? `$${atr.toFixed(1)}` : '—'}</div>
            <div className="text-[10px] text-slate-300">RSI {rsi !== null ? rsi.toFixed(1) : '—'}</div>
          </div>
        </div>
      </section>

      {/* 2. Checklist de Confluence (Score /6) */}
      <section className="terminal-panel rounded-lg p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">
            Checklist de Confluence
          </h2>
          <span
            data-testid="confluence-score"
            className={`font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded border ${
              checklist.score >= 5
                ? 'border-[#00ff9d]/50 bg-[#00ff9d]/15 text-[#00ff9d]'
                : 'border-amber-400/50 bg-amber-400/10 text-amber-300'
            }`}
          >
            Score {checklist.score}/6
          </span>
        </div>

        <ul className="flex flex-col gap-1.5 text-xs">
          {checklistItems.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between gap-2 rounded border border-slate-800/80 bg-[#080410]/80 px-2.5 py-1.5"
            >
              <span className={item.ok ? 'text-slate-100' : 'text-slate-400'}>{item.label}</span>
              <span
                className={`font-mono text-xs font-bold shrink-0 flex items-center gap-1 ${
                  item.ok ? 'text-[#00ff9d]' : 'text-[#ff2a6d]'
                }`}
              >
                {item.ok ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>OK</span>
                  </>
                ) : (
                  <>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>NON</span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. Calculateur de Risque & Simulateur d'Exécution XAU/USD */}
      <section className="terminal-panel rounded-lg p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#b829ea]" aria-hidden="true" />
            <span>Calculateur de Risque XAU/USD</span>
          </h2>
          <span className="font-mono text-[10px] text-slate-400">1 lot = 100 oz</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="equity-input" className="block font-mono text-[11px] text-slate-400 mb-1">
              Capital ($)
            </label>
            <input
              id="equity-input"
              type="number"
              min={100}
              step={500}
              value={equityInput}
              onChange={(e) => onEquityChange(Number(e.target.value) || 0)}
              className="w-full rounded border border-slate-700 bg-[#080410] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white focus:border-[#00f0ff] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="risk-input" className="block font-mono text-[11px] text-slate-400 mb-1">
              Risque (%)
            </label>
            <input
              id="risk-input"
              type="number"
              min={0.1}
              max={10}
              step={0.25}
              value={riskPercentInput}
              onChange={(e) => onRiskPercentChange(Number(e.target.value) || 0.25)}
              className="w-full rounded border border-slate-700 bg-[#080410] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white focus:border-[#00f0ff] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded border border-[#b829ea]/35 bg-[#080410] p-2.5 font-mono text-xs tabular-nums">
          <div>
            <div className="text-[10px] text-slate-400">TAILLE DE LOT</div>
            <div data-testid="calculated-lot-size" className="text-base font-bold text-[#00f0ff]">
              {riskCalc.lotSize.toFixed(2)} lots
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">RISQUE ($) / SL</div>
            <div className="text-sm font-bold text-[#ff2a6d]">
              -${riskCalc.riskDollars.toFixed(2)} ({riskCalc.stopDistancePoints.toFixed(2)}$)
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">GAIN EST. TP1</div>
            <div className="font-semibold text-[#00ff9d]">
              +${riskCalc.potentialProfitTp1.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">GAIN EST. TP2</div>
            <div className="font-semibold text-[#00ff9d]">
              +${riskCalc.potentialProfitTp2.toFixed(2)}
            </div>
          </div>
        </div>

        {riskCalc.blockReason && !nfpStatus.locked && (
          <p
            data-testid="risk-block-reason"
            role="alert"
            className="rounded border border-amber-400/50 bg-amber-400/10 px-2.5 py-1.5 font-mono text-[11px] text-amber-300"
          >
            {riskCalc.blockReason}
          </p>
        )}

        {activePosition ? (
          <div
            data-testid="active-position-panel"
            className="rounded border border-[#00f0ff]/50 bg-[#0a0818] p-2.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="font-bold text-[#00f0ff]">
                POSITION ACTIVE : {activePosition.direction} {activePosition.lotSize.toFixed(2)} lot
              </span>
              <span className="text-slate-400">@ {activePosition.entryPrice.toFixed(2)}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => onClosePosition('TP1')}
                className="rounded border border-[#00ff9d]/50 bg-[#00ff9d]/15 py-1 text-[#00ff9d] hover:bg-[#00ff9d]/25 cursor-pointer"
              >
                Clôturer TP1
              </button>
              <button
                type="button"
                onClick={() => onClosePosition('TP2')}
                className="rounded border border-[#00ff9d]/70 bg-[#00ff9d]/25 py-1 font-bold text-[#00ff9d] hover:bg-[#00ff9d]/35 cursor-pointer"
              >
                Clôturer TP2
              </button>
              <button
                type="button"
                onClick={() => onClosePosition('SL')}
                className="rounded border border-[#ff2a6d]/60 bg-[#ff2a6d]/15 py-1 text-[#ff8fab] hover:bg-[#ff2a6d]/25 cursor-pointer"
              >
                Stop Loss
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSimulateExecute}
            disabled={!riskCalc.canExecute || tradePlan.status !== 'VALIDATED'}
            className={`w-full rounded px-4 py-2 font-mono text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              !riskCalc.canExecute || tradePlan.status !== 'VALIDATED'
                ? 'border border-[#ff2a6d]/50 bg-[#ff2a6d]/15 text-[#ff8fab] cursor-not-allowed'
                : 'border border-[#00ff9d]/60 bg-[#00ff9d]/20 text-[#00ff9d] hover:bg-[#00ff9d]/30'
            }`}
          >
            {nfpStatus.locked
              ? 'Exécution suspendue (NFP_LOCK)'
              : tradePlan.status === 'NO_CHASE_WAIT'
                ? 'En attente : setup non validé'
                : !riskCalc.canExecute
                  ? 'Taille de position impossible'
                  : `Simuler Ordre ${tradePlan.direction} (${riskCalc.lotSize.toFixed(2)} lot)`}
          </button>
        )}
      </section>
    </aside>
  );
}
