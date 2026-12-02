// Métriques de performance : equity, P&L de session, win rate, profit factor, max drawdown.
import { tradingDayKey } from './time.js';

export function computeMetrics(trades, startEquity, now = Date.now()) {
  const closed = trades.filter((t) => Number.isFinite(t.pnl));
  const wins = closed.filter((t) => t.pnl > 0);
  const losses = closed.filter((t) => t.pnl < 0);
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  let equity = startEquity;
  let peak = startEquity;
  let maxDd = 0;
  for (const t of [...closed].sort((a, b) => a.exitTime - b.exitTime)) {
    equity += t.pnl;
    peak = Math.max(peak, equity);
    maxDd = Math.max(maxDd, (peak - equity) / peak);
  }
  const today = tradingDayKey(now);
  const sessionPnl = closed.filter((t) => tradingDayKey(t.exitTime) === today).reduce((s, t) => s + t.pnl, 0);
  return {
    equity,
    totalPnl: equity - startEquity,
    sessionPnl,
    sessionPnlPct: (sessionPnl / startEquity) * 100,
    trades: closed.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? Infinity : 0),
    maxDrawdownPct: maxDd * 100,
  };
}
