import { NY_TZ } from './config.js';

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: NY_TZ,
  hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  weekday: 'short',
});

const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const CACHE_LIMIT = 50_000;
const cache = new Map();

/** Décompose un instant (ms ou Date) en heure de New York (mémoïsé : Intl est coûteux). */
export function nyParts(input) {
  const ms = input instanceof Date ? input.getTime() : input;
  const hit = cache.get(ms);
  if (hit) return hit;
  if (cache.size >= CACHE_LIMIT) cache.clear();
  const value = computeParts(ms);
  cache.set(ms, value);
  return value;
}

function computeParts(ms) {
  const date = new Date(ms);
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return Object.freeze({
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: WEEKDAYS[parts.weekday],
  });
}

/** Minutes écoulées depuis minuit (heure de New York). */
export function nyMinutes(input) {
  const p = nyParts(input);
  return p.hour * 60 + p.minute;
}

/** Convertit une date/heure locale New York en timestamp UTC (ms). */
export function nyToUtc(year, month, day, hour = 0, minute = 0) {
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 3; i += 1) {
    const p = nyParts(guess);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    guess += target - asUtc;
  }
  return guess;
}

/**
 * Clé du jour de trading : la journée FX/Or bascule à 17:00 New York.
 * On décale donc de +7h avant d'extraire la date NY.
 */
export function tradingDayKey(input) {
  const ms = input instanceof Date ? input.getTime() : input;
  const p = nyParts(ms + 7 * 60 * 60 * 1000);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Formate un horodatage HH:MM:SS (heure NY). */
export function formatClock(input) {
  const p = nyParts(input);
  return [p.hour, p.minute, p.second].map((n) => String(n).padStart(2, '0')).join(':');
}

/** Formate une durée en "Xj HHh MMm SSs". */
export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return d > 0 ? `${d}j ${pad(h)}h ${pad(m)}m` : `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
}
