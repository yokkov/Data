/**
 * Dossiers d'intervention : création, mises à jour immuables, récap client,
 * statistiques et exports. Fonctions pures.
 */
import { BRANDS, CRITICAL_DATA } from './catalog';
import type { Brand, MigrationInput, PostCheck, Ticket } from './types';

export const LEGAL_NOTICE =
  'Nous vous recommandons de conserver votre ancien appareil, sans le réinitialiser, pendant au moins 48 heures après le transfert, ' +
  'le temps de vérifier vos comptes, applications bancaires, double authentification et sauvegardes. ' +
  'L’effacement définitif de l’ancien appareil reste sous votre responsabilité.';

export function defaultPostChecks(input: MigrationInput): PostCheck[] {
  const checks: PostCheck[] = [
    { id: 'contacts', label: 'Contacts présents', ok: false },
    { id: 'photos', label: 'Photos et vidéos présentes', ok: false },
    { id: 'sms', label: 'SMS / messages présents', ok: false },
    { id: 'calls', label: 'Appel et SMS de test réussis', ok: false },
  ];
  if (input.critical.includes('whatsapp')) checks.push({ id: 'whatsapp', label: 'Historique WhatsApp présent', ok: false });
  if (input.critical.includes('banking2fa')) checks.push({ id: 'bank', label: 'Apps bancaires / 2FA reconnectées', ok: false });
  if (input.critical.includes('esim')) checks.push({ id: 'esim', label: 'eSIM active sur le nouvel appareil', ok: false });
  if (input.source === 'apple' && input.target !== 'apple') checks.push({ id: 'imessage', label: 'iMessage / FaceTime désactivés sur l’iPhone', ok: false });
  return checks;
}

export interface TicketDraft {
  clientName: string;
  clientPhone: string;
  sourceModel: string;
  targetModel: string;
  imei: string;
  priceEur: number;
  input: MigrationInput;
}

export function createTicket(draft: TicketDraft, now: Date = new Date(), id: string = newId()): Ticket {
  const iso = now.toISOString();
  return {
    id,
    createdAt: iso,
    updatedAt: iso,
    ...draft,
    clientName: draft.clientName.trim(),
    status: 'inProgress',
    durationSec: 0,
    stepsDone: [],
    preflightDone: [],
    postChecks: defaultPostChecks(draft.input),
    signature: '',
    notes: '',
  };
}

/** Mise à jour immuable avec horodatage. */
export function patchTicket(ticket: Ticket, patch: Partial<Ticket>, now: Date = new Date()): Ticket {
  return { ...ticket, ...patch, updatedAt: now.toISOString() };
}

export function completeTicket(ticket: Ticket, now: Date = new Date()): Ticket {
  return patchTicket(ticket, { status: 'done', completedAt: now.toISOString() }, now);
}

export function toggleId(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((value) => value !== id) : [...list, id];
}

export function newId(): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `TX-${Date.now().toString(36).toUpperCase()}-${random.toUpperCase()}`;
}

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (value: number) => value.toString().padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatEur(value: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value || 0);
}

/** Texte prêt à coller dans un SMS / WhatsApp au client. */
export function recapText(ticket: Ticket, shopName: string): string {
  const route = `${BRANDS[ticket.input.source].label} ${ticket.sourceModel} → ${BRANDS[ticket.input.target].label} ${ticket.targetModel}`.replace(/\s+/g, ' ').trim();
  const checks = ticket.postChecks.map((check) => `${check.ok ? '✅' : '⬜'} ${check.label}`).join('\n');
  const data = ticket.input.critical.map((key) => CRITICAL_DATA[key]).join(', ') || '—';
  return [
    `${shopName} — Transfert de données`,
    `Dossier ${ticket.id} du ${new Date(ticket.createdAt).toLocaleDateString('fr-FR')}`,
    `Client : ${ticket.clientName}`,
    `Transfert : ${route}`,
    `Données prioritaires : ${data}`,
    `Prestation : ${formatEur(ticket.priceEur)}`,
    '',
    'Vérifications :',
    checks,
    '',
    `⚠️ ${LEGAL_NOTICE}`,
  ].join('\n');
}

export interface ShopStats {
  count: number;
  doneCount: number;
  avgDurationSec: number;
  revenueEur: number;
  /** Revenu moyen par heure de banc (rentabilité). */
  revenuePerHour: number;
  bySource: Record<Brand, number>;
  byTarget: Record<Brand, number>;
  topRoutes: { route: string; count: number }[];
}

const emptyBrandCount = (): Record<Brand, number> => ({ apple: 0, samsung: 0, xiaomi: 0 });

export function computeStats(tickets: readonly Ticket[]): ShopStats {
  const done = tickets.filter((ticket) => ticket.status === 'done');
  const timed = done.filter((ticket) => ticket.durationSec > 0);
  const totalSec = timed.reduce((sum, ticket) => sum + ticket.durationSec, 0);
  const revenueEur = done.reduce((sum, ticket) => sum + (ticket.priceEur || 0), 0);
  const timedRevenue = timed.reduce((sum, ticket) => sum + (ticket.priceEur || 0), 0);
  const routes = new Map<string, number>();
  const bySource = emptyBrandCount();
  const byTarget = emptyBrandCount();
  for (const ticket of tickets) {
    bySource[ticket.input.source] += 1;
    byTarget[ticket.input.target] += 1;
    const route = `${BRANDS[ticket.input.source].label} → ${BRANDS[ticket.input.target].label}`;
    routes.set(route, (routes.get(route) ?? 0) + 1);
  }
  return {
    count: tickets.length,
    doneCount: done.length,
    avgDurationSec: timed.length ? totalSec / timed.length : 0,
    revenueEur,
    revenuePerHour: totalSec > 0 ? timedRevenue / (totalSec / 3600) : 0,
    bySource,
    byTarget,
    topRoutes: [...routes.entries()].map(([route, count]) => ({ route, count })).sort((a, b) => b.count - a.count).slice(0, 5),
  };
}

const CSV_HEADERS = ['id', 'date', 'client', 'telephone', 'source', 'modele_source', 'cible', 'modele_cible', 'imei', 'tarif_eur', 'duree_min', 'statut', 'donnees_critiques', 'signe'];

function csvCell(value: string | number): string {
  const text = String(value);
  // Neutralise l'injection de formules dans Excel/LibreOffice.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[";\n,]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV séparé par « ; » (Excel français), avec BOM UTF-8 pour les accents. */
export function ticketsToCsv(tickets: readonly Ticket[]): string {
  const rows = tickets.map((ticket) =>
    [
      ticket.id,
      ticket.createdAt,
      ticket.clientName,
      ticket.clientPhone,
      BRANDS[ticket.input.source].label,
      ticket.sourceModel,
      BRANDS[ticket.input.target].label,
      ticket.targetModel,
      ticket.imei,
      ticket.priceEur.toFixed(2).replace('.', ','),
      (ticket.durationSec / 60).toFixed(1).replace('.', ','),
      ticket.status,
      ticket.input.critical.map((key) => CRITICAL_DATA[key]).join(' + '),
      ticket.signature ? 'oui' : 'non',
    ]
      .map(csvCell)
      .join(';'),
  );
  return '﻿' + [CSV_HEADERS.join(';'), ...rows].join('\r\n');
}

/** Validation minimale d'un import JSON (données externes = non fiables). */
export function parseTicketsJson(raw: string): Ticket[] {
  const data: unknown = JSON.parse(raw);
  const list = Array.isArray(data) ? data : (data as { tickets?: unknown })?.tickets;
  if (!Array.isArray(list)) throw new Error('Fichier invalide : liste de dossiers introuvable.');
  return list.filter(isTicket);
}

const BRAND_SET = new Set<string>(['apple', 'samsung', 'xiaomi']);

function isTicket(value: unknown): value is Ticket {
  if (!value || typeof value !== 'object') return false;
  const ticket = value as Partial<Ticket>;
  return (
    typeof ticket.id === 'string' &&
    typeof ticket.clientName === 'string' &&
    typeof ticket.createdAt === 'string' &&
    !!ticket.input &&
    BRAND_SET.has(ticket.input.source) &&
    BRAND_SET.has(ticket.input.target) &&
    Array.isArray(ticket.input.critical) &&
    typeof ticket.durationSec === 'number' &&
    Array.isArray(ticket.postChecks) &&
    (ticket.signature === '' || (typeof ticket.signature === 'string' && ticket.signature.startsWith('data:image/png;base64,')))
  );
}
