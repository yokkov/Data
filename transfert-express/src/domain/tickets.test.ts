import { describe, expect, it } from 'vitest';
import { relevantFixes, routeKind, SOS_ENTRIES } from './sos';
import {
  completeTicket,
  computeStats,
  createTicket,
  formatDuration,
  parseTicketsJson,
  recapText,
  ticketsToCsv,
  toggleId,
  type TicketDraft,
} from './tickets';

const draft = (partial: Partial<TicketDraft> = {}): TicketDraft => ({
  clientName: '  Mme Martin ',
  clientPhone: '0600000000',
  sourceModel: 'iPhone 12',
  targetModel: 'Galaxy S24',
  imei: '',
  priceEur: 39,
  input: { source: 'apple', target: 'samsung', volume: 'medium', critical: ['whatsapp'] },
  ...partial,
});

const NOW = new Date('2026-12-11T10:00:00Z');

describe('dossiers', () => {
  it('crée un ticket propre avec les contrôles post-transfert adaptés', () => {
    const ticket = createTicket(draft(), NOW, 'TX-1');
    expect(ticket.clientName).toBe('Mme Martin');
    expect(ticket.status).toBe('inProgress');
    const ids = ticket.postChecks.map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['whatsapp', 'imessage']));
  });

  it('complète sans muter l’original', () => {
    const ticket = createTicket(draft(), NOW, 'TX-1');
    const done = completeTicket(ticket, new Date('2026-12-11T11:00:00Z'));
    expect(ticket.status).toBe('inProgress');
    expect(done.status).toBe('done');
    expect(done.completedAt).toBe('2026-12-11T11:00:00.000Z');
  });

  it('toggleId ajoute puis retire', () => {
    expect(toggleId(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleId(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('formatDuration', () => {
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3725)).toBe('1:02:05');
  });

  it('le récap contient la mention légale 48 h', () => {
    const text = recapText(createTicket(draft(), NOW, 'TX-1'), 'Ma Boutique');
    expect(text).toContain('48 heures');
    expect(text).toContain('Apple iPhone 12 → Samsung Galaxy S24');
  });
});

describe('statistiques', () => {
  it('temps moyen, CA et rentabilité horaire sur les dossiers terminés', () => {
    const a = { ...completeTicket(createTicket(draft(), NOW, 'A')), durationSec: 1800 };
    const b = { ...completeTicket(createTicket(draft({ priceEur: 61 }), NOW, 'B')), durationSec: 3600 };
    const open = createTicket(draft({ input: { source: 'xiaomi', target: 'apple', volume: 'small', critical: [] } }), NOW, 'C');
    const stats = computeStats([a, b, open]);
    expect(stats.count).toBe(3);
    expect(stats.doneCount).toBe(2);
    expect(stats.avgDurationSec).toBe(2700);
    expect(stats.revenueEur).toBe(100);
    expect(stats.revenuePerHour).toBeCloseTo(100 / 1.5);
    expect(stats.bySource.xiaomi).toBe(1);
    expect(stats.topRoutes[0]).toEqual({ route: 'Apple → Samsung', count: 2 });
  });
});

describe('exports', () => {
  it('CSV au format Excel FR et protégé contre l’injection de formules', () => {
    const csv = ticketsToCsv([createTicket(draft({ clientName: '=HYPERLINK("x")' }), NOW, 'TX-1')]);
    expect(csv.startsWith('﻿id;date')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('39,00');
  });

  it('import JSON : garde les dossiers valides, rejette le reste', () => {
    const valid = createTicket(draft(), NOW, 'TX-1');
    const parsed = parseTicketsJson(JSON.stringify({ tickets: [valid, { id: 1 }, { ...valid, signature: 'javascript:x' }] }));
    expect(parsed).toHaveLength(1);
    expect(() => parseTicketsJson('{"foo":1}')).toThrow();
  });
});

describe('SOS', () => {
  it('couvre les 5 symptômes demandés', () => {
    expect(SOS_ENTRIES.map((e) => e.id)).toEqual(['stuck', 'qrWifi', 'whatsappEmpty', 'cableTrust', 'esim']);
  });

  it('filtre les conseils spécifiques à la migration en cours', () => {
    const stuck = SOS_ENTRIES[0];
    const samsungOnly = relevantFixes(stuck, { brands: ['samsung'], tool: 'smartSwitch', route: 'android-android' });
    expect(samsungOnly.some((f) => f.brands?.includes('xiaomi'))).toBe(false);
    expect(samsungOnly.some((f) => f.tools?.includes('moveToIos'))).toBe(false);
    expect(relevantFixes(stuck).length).toBe(stuck.fixes.length);
  });

  it('WhatsApp vide iPhone → Samsung : pas de conseil iPhone → iPhone ni Android → Android', () => {
    const entry = SOS_ENTRIES.find((e) => e.id === 'whatsappEmpty')!;
    const route = routeKind({ source: 'apple', target: 'samsung' });
    const titles = relevantFixes(entry, { brands: ['apple', 'samsung'], tool: 'smartSwitch', route }).map((f) => f.title);
    expect(route).toBe('ios-android');
    expect(titles.some((t) => t.startsWith('iPhone → Android'))).toBe(true);
    expect(titles.some((t) => t.startsWith('iPhone → iPhone') || t.startsWith('Android → Android'))).toBe(false);
  });
});

import { smsLink, toInternational, whatsappLink } from './share';

describe('partage client', () => {
  it('normalise les numéros français', () => {
    expect(toInternational('06 12 34 56 78')).toBe('33612345678');
    expect(toInternational('+33 6 12 34 56 78')).toBe('33612345678');
    expect(toInternational('0033612345678')).toBe('33612345678');
    expect(toInternational('12')).toBeNull();
  });

  it('construit les liens WhatsApp et SMS encodés', () => {
    expect(whatsappLink('0612345678', 'a b')).toBe('https://wa.me/33612345678?text=a%20b');
    expect(smsLink('0612345678', 'ok')).toBe('sms:+33612345678?&body=ok');
    expect(whatsappLink('', 'x')).toBeNull();
  });
});
