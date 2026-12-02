import { RefreshCw, ShieldAlert, Radio, Clock } from 'lucide-react';
import type {
  AccountMetrics,
  DataFeedMode,
  NfpLockStatus,
  TradingSession,
} from '../types/trading';

interface TopMetricsBarProps {
  spotPrice: number;
  dailyChangePct: number | null;
  dataMode: DataFeedMode;
  feedDetail: string;
  session: TradingSession;
  sessionOverride: 'AUTO' | TradingSession;
  onSessionOverrideChange: (val: 'AUTO' | TradingSession) => void;
  utcClock: string;
  nfpStatus: NfpLockStatus;
  metrics: AccountMetrics;
  hasClosedTrades: boolean;
  onResetMetrics: () => void;
  isRefreshingLive: boolean;
  onRefreshLive: () => void;
}

export function TopMetricsBar({
  spotPrice,
  dailyChangePct,
  dataMode,
  feedDetail,
  session,
  sessionOverride,
  onSessionOverrideChange,
  utcClock,
  nfpStatus,
  metrics,
  hasClosedTrades,
  onResetMetrics,
  isRefreshingLive,
  onRefreshLive,
}: TopMetricsBarProps) {
  const isPnlPositive = metrics.sessionPnlDollars >= 0;

  return (
    <header className="border-b border-[#b829ea]/35 bg-[#0a0514]/95 px-4 py-2.5">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2">
        {/* Row 1: Identity, Spot Price, Feed Mode & NFP Lock Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 border border-[#b829ea]/50 bg-[#120822] px-2.5 py-1 rounded">
              <span className="font-display text-xs font-bold tracking-wider text-white whitespace-nowrap">
                XAU/USD ONLY
              </span>
              <span className="text-[#b829ea]" aria-hidden="true">•</span>
              <span className="font-mono text-[11px] font-semibold text-[#00f0ff] whitespace-nowrap">
                INSTITUTIONAL ENGINE
              </span>
            </div>

            <div className="flex items-center gap-2 border border-slate-800 bg-[#0d0718] px-2.5 py-1 rounded">
              <span className="font-mono text-sm font-bold tabular-nums text-white">
                ${spotPrice.toFixed(2)}
              </span>
              {dailyChangePct !== null && (
                <span
                  title="Variation depuis l'ouverture de minuit New York"
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    dailyChangePct >= 0 ? 'text-[#00ff9d]' : 'text-[#ff2a6d]'
                  }`}
                >
                  {dailyChangePct >= 0 ? '+' : ''}
                  {dailyChangePct.toFixed(2)}%
                </span>
              )}
            </div>

            <div
              className={`flex items-center gap-1.5 border px-2.5 py-1 rounded font-mono text-[11px] font-medium ${
                dataMode === 'LIVE_FEED'
                  ? 'border-[#00ff9d]/40 bg-[#00ff9d]/10 text-[#00ff9d]'
                  : 'border-amber-400/60 bg-amber-400/15 text-amber-300'
              }`}
              data-testid="feed-mode-badge"
              title={feedDetail}
            >
              <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {dataMode === 'LIVE_FEED'
                  ? `LIVE · ${feedDetail}`
                  : 'DÉMO — BOUGIES SYNTHÉTIQUES'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`flex items-center gap-1.5 border px-2.5 py-1 rounded font-mono text-[11px] font-semibold ${
                nfpStatus.locked
                  ? 'border-[#ff2a6d]/60 bg-[#ff2a6d]/15 text-[#ff2a6d]'
                  : 'border-[#00ff9d]/35 bg-[#00ff9d]/10 text-[#00ff9d]'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{nfpStatus.modeLabel}</span>
            </div>

            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isRefreshingLive}
              aria-label="Actualiser les cotations XAU/USD et le calendrier macro en temps réel"
              className="flex items-center gap-1.5 rounded border border-[#00f0ff]/50 bg-[#00f0ff]/10 px-3 py-1 font-mono text-xs font-semibold text-[#00f0ff] transition-colors hover:bg-[#00f0ff]/20 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshingLive ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRefreshingLive ? 'Sync...' : 'Sync Macro / DXY'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Active Killzone Session + Account / Backtest Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/70 pt-2">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <Clock className="h-3.5 w-3.5 text-[#00f0ff] shrink-0" aria-hidden="true" />
            <span className="text-slate-400">SESSION ACTIVE:</span>
            <span
              data-testid="active-session-label"
              className={`font-semibold whitespace-nowrap ${
                session.includes('KILLZONE') ? 'text-[#00ff9d]' : 'text-amber-300'
              }`}
            >
              {session}
            </span>
            <span className="text-slate-500 tabular-nums">· {utcClock} UTC</span>
            <label htmlFor="session-override-select" className="sr-only">
              Sélecteur de session Killzone
            </label>
            <select
              id="session-override-select"
              value={sessionOverride}
              onChange={(e) => onSessionOverrideChange(e.target.value as 'AUTO' | TradingSession)}
              className="ml-1 rounded border border-slate-800 bg-[#0d0718] px-1.5 py-0.5 font-mono text-[10px] text-slate-300 focus:border-[#00f0ff] focus:outline-none cursor-pointer"
            >
              <option value="AUTO">Auto UTC</option>
              <option value="ASIA">ASIA</option>
              <option value="LONDON KILLZONE">LONDON KILLZONE</option>
              <option value="NY KILLZONE">NY KILLZONE</option>
              <option value="OFF-HOURS">OFF-HOURS</option>
            </select>
          </div>

          <dl className="flex flex-wrap items-center gap-5 text-xs">
            <div className="flex items-baseline gap-1.5">
              <dt className="font-mono text-[10px] text-slate-400">EQUITY</dt>
              <dd data-testid="metric-equity" className="font-mono font-semibold tabular-nums text-white">
                ${metrics.equity.toLocaleString('en-US', { minimumFractionDigits: 0 })}
              </dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt className="font-mono text-[10px] text-slate-400">SESSION P&amp;L</dt>
              <dd
                data-testid="metric-pnl"
                className={`font-mono font-semibold tabular-nums ${
                  isPnlPositive ? 'text-[#00ff9d]' : 'text-[#ff2a6d]'
                }`}
              >
                {isPnlPositive ? '+' : ''}${metrics.sessionPnlDollars.toFixed(0)} (
                {isPnlPositive ? '+' : ''}
                {metrics.sessionPnlPercent.toFixed(2)}%)
              </dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt className="font-mono text-[10px] text-slate-400">WIN RATE</dt>
              <dd data-testid="metric-winrate" className="font-mono font-semibold tabular-nums text-[#00f0ff]">
                {hasClosedTrades ? `${metrics.winRatePercent.toFixed(1)}%` : '—'}
              </dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt className="font-mono text-[10px] text-slate-400">PROFIT FACTOR</dt>
              <dd data-testid="metric-pf" className="font-mono font-semibold tabular-nums text-white">
                {hasClosedTrades ? metrics.profitFactor.toFixed(2) : '—'}
              </dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt className="font-mono text-[10px] text-slate-400">MAX DD</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#ff2a6d]">
                {hasClosedTrades ? `-${metrics.maxDrawdownPercent.toFixed(2)}%` : '—'}
              </dd>
            </div>
            {hasClosedTrades && (
              <button
                type="button"
                onClick={onResetMetrics}
                className="rounded border border-slate-700 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
              >
                Reset Session
              </button>
            )}
          </dl>
        </div>
      </div>
    </header>
  );
}
