// Radar NFP & Macro : calendrier US à fort impact, verrouillage NFP_LOCK, surprise vs consensus.
import { LOCK_BEFORE_MIN, LOCK_AFTER_MIN, IMMINENT_WINDOW_MIN, MINUTE_MS } from './config.js';
import { nyToUtc, nyParts } from './time.js';

// higherIsUsdPositive : une valeur supérieure au consensus renforce le dollar => baissier XAU.
export const EVENT_TYPES = Object.freeze({
  NFP: { label: 'Non-Farm Payrolls', higherIsUsdPositive: true },
  CPI: { label: 'CPI (Inflation)', higherIsUsdPositive: true },
  PCE: { label: 'Core PCE', higherIsUsdPositive: true },
  PMI: { label: 'ISM / PMI', higherIsUsdPositive: true },
  FOMC: { label: 'Décision de taux FOMC', higherIsUsdPositive: true },
  POWELL: { label: 'Discours / Conférence Fed', higherIsUsdPositive: null },
});

const SURPRISE_EPSILON = 1e-9;

function makeEvent(type, t, source, extra = {}) {
  return Object.freeze({
    id: `${type}-${t}`, type, label: EVENT_TYPES[type]?.label ?? type, t,
    impact: 'HIGH', source, previous: null, consensus: null, actual: null, ...extra,
  });
}

// Dates officielles publiées (BLS / Federal Reserve) — à revérifier en cas de shutdown ou report.
const OFFICIAL_EVENTS = [
  ['NFP', 2026, 12, 4, 8, 30, 'BLS'],
  ['FOMC', 2026, 12, 9, 14, 0, 'Federal Reserve'],
  ['POWELL', 2026, 12, 9, 14, 30, 'Federal Reserve'],
  ['CPI', 2026, 12, 10, 8, 30, 'BLS'],
  ['NFP', 2027, 1, 8, 8, 30, 'BLS'],
  ['CPI', 2027, 1, 13, 8, 30, 'BLS'],
];

/** Premier vendredi du mois à 08:30 NY (estimation NFP quand la date officielle manque). */
export function estimatedNfp(year, month) {
  for (let day = 1; day <= 7; day += 1) {
    const t = nyToUtc(year, month, day, 8, 30);
    if (nyParts(t).weekday === 5) return t;
  }
  return null;
}

/** Calendrier par défaut : dates officielles connues + NFP estimés pour les mois suivants. */
export function defaultCalendar(now) {
  const official = OFFICIAL_EVENTS.map(([type, y, m, d, h, mi, src]) => makeEvent(type, nyToUtc(y, m, d, h, mi), src));
  const p = nyParts(now);
  const estimated = [];
  for (let k = 0; k < 4; k += 1) {
    const month = ((p.month - 1 + k) % 12) + 1;
    const year = p.year + Math.floor((p.month - 1 + k) / 12);
    const t = estimatedNfp(year, month);
    const covered = official.some((e) => e.type === 'NFP' && Math.abs(e.t - t) < 10 * 24 * 3600 * 1000);
    if (t && !covered) estimated.push(makeEvent('NFP', t, 'ESTIMATION (1er vendredi)'));
  }
  return [...official, ...estimated].sort((a, b) => a.t - b.t);
}

/** Crée un événement validé à partir d'une saisie utilisateur. */
export function createEvent({ type, t, previous = null, consensus = null, actual = null }) {
  if (!EVENT_TYPES[type]) throw new Error(`Type d'événement inconnu : ${type}`);
  if (!Number.isFinite(t)) throw new Error('Horodatage invalide');
  return makeEvent(type, t, 'MANUEL', { previous, consensus, actual });
}

/** Fusionne / met à jour un événement (immutabilité). */
export function upsertEvent(events, event) {
  const rest = events.filter((e) => e.id !== event.id);
  return [...rest, event].sort((a, b) => a.t - b.t);
}

/** État de verrouillage : 30 min avant -> 15 min après une publication majeure. */
export function lockState(now, events) {
  for (const e of events) {
    const start = e.t - LOCK_BEFORE_MIN * MINUTE_MS;
    const end = e.t + LOCK_AFTER_MIN * MINUTE_MS;
    if (now >= start && now < end) {
      return { locked: true, event: e, phase: now < e.t ? 'PRE' : 'POST', releaseIn: end - now };
    }
  }
  return { locked: false, event: null, phase: null, releaseIn: 0 };
}

/** Prochaine publication (y compris celle en cours de verrouillage). */
export function nextEvent(now, events) {
  return events.find((e) => e.t + LOCK_AFTER_MIN * MINUTE_MS > now) ?? null;
}

/** Une annonce majeure est-elle imminente (ou verrou actif) ? */
export function isNewsImminent(now, events) {
  if (lockState(now, events).locked) return true;
  return events.some((e) => e.t > now && e.t - now <= IMMINENT_WINDOW_MIN * MINUTE_MS);
}

/** Impact théorique sur XAU/USD : Réel vs Consensus. */
export function surpriseImpact(event) {
  const meta = EVENT_TYPES[event.type];
  if (!meta || meta.higherIsUsdPositive === null) return { bias: 'NEUTRE', diff: null, note: 'Ton qualitatif — volatilité bidirectionnelle' };
  const { actual, consensus } = event;
  if (!Number.isFinite(actual) || !Number.isFinite(consensus)) return { bias: 'EN ATTENTE', diff: null, note: 'Réel non publié' };
  const diff = actual - consensus;
  if (Math.abs(diff) < SURPRISE_EPSILON) return { bias: 'NEUTRE', diff, note: 'Conforme au consensus' };
  const usdUp = (diff > 0) === meta.higherIsUsdPositive;
  return usdUp
    ? { bias: 'BAISSIER', diff, note: 'Surprise USD-positive → pression sur l\'or' }
    : { bias: 'HAUSSIER', diff, note: 'Surprise USD-négative → soutien de l\'or' };
}
