// Backtest walk-forward du moteur : ordre limite au milieu du POI, 50% TP1 + BE, 50% TP2.
import { analyze } from './engine.js';
import { positionSize } from './risk.js';
import { CONTRACT_OZ } from './config.js';

const WARMUP = 120;
const ANALYSIS_WINDOW = 300;
const FILL_WINDOW = 8;

function simulateTrade(candles, startIdx, plan, lots) {
  const isShort = plan.direction === 'SHORT';
  const half = lots / 2;
  const pnlAt = (price, size) => (isShort ? plan.entry - price : price - plan.entry) * size * CONTRACT_OZ;
  let filledAt = -1;
  for (let i = startIdx; i < Math.min(candles.length, startIdx + FILL_WINDOW); i += 1) {
    if (candles[i].l <= plan.entry && candles[i].h >= plan.entry) { filledAt = i; break; }
  }
  if (filledAt < 0) return null;
  let stop = plan.stop;
  let realized = 0;
  let remaining = lots;
  for (let i = filledAt; i < candles.length; i += 1) {
    const c = candles[i];
    const hitStop = isShort ? c.h >= stop : c.l <= stop;
    if (hitStop) return { entryTime: candles[filledAt].t, exitTime: c.t, pnl: realized + pnlAt(stop, remaining), plan, exit: 'SL' };
    const hitTp1 = isShort ? c.l <= plan.tp1 : c.h >= plan.tp1;
    if (remaining === lots && hitTp1) { realized += pnlAt(plan.tp1, half); remaining = lots - half; stop = plan.entry; }
    const hitTp2 = isShort ? c.l <= plan.tp2 : c.h >= plan.tp2;
    if (hitTp2) return { entryTime: candles[filledAt].t, exitTime: c.t, pnl: realized + pnlAt(plan.tp2, remaining), plan, exit: 'TP2' };
  }
  return null; // trade encore ouvert : ignoré des statistiques
}

export function runBacktest(candles, { equity = 10000, riskPct = 1, events = [] } = {}) {
  const trades = [];
  let balance = equity;
  let nextFree = WARMUP;
  const seenSweeps = new Set();
  for (let i = WARMUP; i < candles.length - 1; i += 1) {
    if (i < nextFree) continue;
    const window = candles.slice(Math.max(0, i + 1 - ANALYSIS_WINDOW), i + 1);
    const a = analyze(window, { now: candles[i].t, events });
    // NO_CHASE n'empêche pas l'ordre limite : on attend le retracement dans le POI.
    if (!a.ready || a.status !== 'VALIDATED') continue;
    const key = `${a.sweep.side}-${window[a.sweep.index].t}`;
    if (seenSweeps.has(key)) continue;
    seenSweeps.add(key);
    const size = positionSize({ equity: balance, riskPct, entry: a.plan.entry, stop: a.plan.stop });
    if (size.belowMinimum) continue;
    const trade = simulateTrade(candles, i + 1, a.plan, size.lots);
    if (!trade) continue;
    trades.push({ ...trade, lots: size.lots });
    balance += trade.pnl;
    nextFree = candles.findIndex((c) => c.t === trade.exitTime) + 1;
  }
  return trades;
}
