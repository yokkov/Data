import { nyToUtc } from '../js/time.js';
import { M15_MS } from '../js/config.js';

export const toCandles = (rows, start) => rows.map(([o, h, l, c], i) => ({ t: start + i * M15_MS, o, h, l, c }));

// Scénario baissier : Asia High 2660 balayé en London KZ, MSS sous 2650, FVG 2655-2656.
export const BEARISH_ROWS = [
  [2655, 2657, 2653, 2656],
  [2656, 2658, 2652, 2654],
  [2654, 2655, 2650, 2652],
  [2652, 2656, 2651, 2655],
  [2655, 2659, 2653, 2658],
  [2658, 2659.5, 2656, 2657],
  [2657, 2662, 2656, 2658.5],
  [2658.5, 2659, 2654, 2654.5],
  [2654.5, 2655, 2645, 2646],
  [2646, 2648, 2644, 2647],
];

function prefixRows() {
  return Array.from({ length: 26 }, (_, i) => {
    if (i === 5) return [2652.6, 2660, 2652.2, 2652.9];
    const wiggle = ((i * 37) % 11) / 20;
    return [2652.4 + wiggle, 2653 + wiggle, 2651.2 + wiggle / 2, 2652.6 + wiggle];
  });
}

/** 36 bougies : 26 en Asie (à partir de 20:00 NY le 1er déc.) puis le scénario à 02:30 NY. */
export function bearishScenario() {
  const start = nyToUtc(2026, 12, 1, 20, 0);
  return toCandles([...prefixRows(), ...BEARISH_ROWS], start);
}

export function mirror(candles, pivot = 5300) {
  return candles.map((c) => ({ t: c.t, o: pivot - c.o, h: pivot - c.l, l: pivot - c.h, c: pivot - c.c }));
}
