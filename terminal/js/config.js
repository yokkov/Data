// Constantes globales du moteur XAU/USD. Aucune autre paire n'est supportée.
export const SYMBOL = 'XAU/USD';
export const NY_TZ = 'America/New_York';

export const M15_MS = 15 * 60 * 1000;
export const H1_MS = 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

// 1 lot standard XAU/USD = 100 onces : un mouvement de 1 $ = 100 $ par lot.
export const CONTRACT_OZ = 100;
export const LOT_STEP = 0.01;
export const MAX_LOT = 100;

// Radar macro : fenêtre de verrouillage autour des publications à fort impact.
export const LOCK_BEFORE_MIN = 30;
export const LOCK_AFTER_MIN = 15;
export const IMMINENT_WINDOW_MIN = 60;

// Paramètres du moteur de structure.
export const SWING_LOOKBACK = 2;
export const ATR_PERIOD = 14;
export const SWEEP_LOOKBACK = 16;
export const DISPLACEMENT_ATR = 0.8;
export const EQUAL_LEVEL_ATR = 0.15;
export const SL_BUFFER_ATR = 0.15;
export const MIN_RR = 2;
export const MIN_VALID_SCORE = 5;
export const MAX_SCORE = 6;
