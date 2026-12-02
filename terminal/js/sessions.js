import { nyParts } from './time.js';

// Fenêtres en minutes depuis minuit New York (Killzones ICT).
export const SESSIONS = Object.freeze([
  Object.freeze({ id: 'LONDON_KZ', label: 'LONDON KILLZONE', start: 2 * 60, end: 5 * 60 }),
  Object.freeze({ id: 'NY_KZ', label: 'NY KILLZONE', start: 7 * 60, end: 10 * 60 }),
  Object.freeze({ id: 'ASIA', label: 'ASIA', start: 20 * 60, end: 24 * 60 }),
]);

export const ASIA_START_MIN = 20 * 60;
export const MIDNIGHT_OPEN_MIN = 0;
export const LONDON_OPEN_MIN = 3 * 60;

/** Le marché de l'or (spot) est fermé du vendredi 17:00 au dimanche 18:00 NY. */
export function isMarketOpen(input) {
  const p = nyParts(input);
  const minutes = p.hour * 60 + p.minute;
  if (p.weekday === 6) return false;
  if (p.weekday === 5 && minutes >= 17 * 60) return false;
  if (p.weekday === 0 && minutes < 18 * 60) return false;
  // Pause quotidienne de maintenance 17:00-18:00 NY.
  return !(minutes >= 17 * 60 && minutes < 18 * 60);
}

/** Retourne la session active : ASIA / LONDON KILLZONE / NY KILLZONE / OFF-HOURS. */
export function getSession(input) {
  if (!isMarketOpen(input)) {
    return Object.freeze({ id: 'CLOSED', label: 'OFF-HOURS', killzone: false, marketOpen: false });
  }
  const p = nyParts(input);
  const minutes = p.hour * 60 + p.minute;
  const match = SESSIONS.find((s) => minutes >= s.start && minutes < s.end);
  if (!match) return Object.freeze({ id: 'OFF', label: 'OFF-HOURS', killzone: false, marketOpen: true });
  return Object.freeze({ id: match.id, label: match.label, killzone: match.id !== 'ASIA', marketOpen: true });
}
