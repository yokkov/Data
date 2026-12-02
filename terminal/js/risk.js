import { CONTRACT_OZ, LOT_STEP, MAX_LOT } from './config.js';

/**
 * Taille de lot XAU/USD pour un risque fixe.
 * 1 lot = 100 oz => perte par lot = distance_stop($) * 100.
 */
export function positionSize({ equity, riskPct, entry, stop }) {
  if (![equity, riskPct, entry, stop].every(Number.isFinite)) throw new Error('Paramètres numériques requis');
  if (equity <= 0) throw new Error('Le capital doit être positif');
  if (riskPct <= 0 || riskPct > 5) throw new Error('Risque par trade attendu entre 0 et 5 %');
  const stopDistance = Math.abs(entry - stop);
  if (stopDistance === 0) throw new Error('Le stop doit différer de l\'entrée');
  const riskAmount = equity * (riskPct / 100);
  const rawLots = riskAmount / (stopDistance * CONTRACT_OZ);
  const lots = Math.min(MAX_LOT, Math.floor((rawLots + 1e-9) / LOT_STEP) * LOT_STEP);
  const roundedLots = Number(lots.toFixed(2));
  return {
    lots: roundedLots,
    riskAmount,
    effectiveRisk: roundedLots * stopDistance * CONTRACT_OZ,
    stopDistance,
    valuePerDollar: roundedLots * CONTRACT_OZ,
    belowMinimum: roundedLots < LOT_STEP,
  };
}
