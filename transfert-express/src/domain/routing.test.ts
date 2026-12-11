import { describe, expect, it } from 'vitest';
import { BRAND_ORDER } from './catalog';
import { preflightReady, storageOk } from './preflight';
import { buildPlan, estimateMinutes, selectLink, selectTool } from './routing';
import type { MigrationInput } from './types';

const input = (partial: Partial<MigrationInput> = {}): MigrationInput => ({
  source: 'samsung',
  target: 'samsung',
  volume: 'medium',
  critical: [],
  ...partial,
});

describe('selectTool — matrice 3×3', () => {
  it.each([
    ['apple', 'apple', 'quickStart'],
    ['apple', 'samsung', 'smartSwitch'],
    ['apple', 'xiaomi', 'googleCopy'],
    ['samsung', 'apple', 'moveToIos'],
    ['samsung', 'samsung', 'smartSwitch'],
    ['samsung', 'xiaomi', 'miMover'],
    ['xiaomi', 'apple', 'moveToIos'],
    ['xiaomi', 'samsung', 'smartSwitch'],
    ['xiaomi', 'xiaomi', 'miMover'],
  ] as const)('%s → %s utilise %s', (source, target, tool) => {
    expect(selectTool(input({ source, target }))).toBe(tool);
  });

  it('produit un plan complet pour chacune des 9 combinaisons', () => {
    for (const source of BRAND_ORDER) {
      for (const target of BRAND_ORDER) {
        const plan = buildPlan(input({ source, target, critical: ['whatsapp', 'banking2fa', 'esim', 'media', 'contactsSms'] }));
        expect(plan.steps.length).toBeGreaterThan(4);
        expect(plan.preflight.some((item) => item.blocking)).toBe(true);
        expect(plan.estimateMinutes.max).toBeGreaterThanOrEqual(plan.estimateMinutes.min);
        expect(new Set(plan.steps.map((s) => s.id)).size).toBe(plan.steps.length);
      }
    }
  });
});

describe('liaison et câble', () => {
  it('Migrer vers iOS est toujours sans fil, sans câble', () => {
    const plan = buildPlan(input({ source: 'xiaomi', target: 'apple', volume: 'large' }));
    expect(plan.link).toBe('wifiP2pIos');
    expect(plan.cable).toBeNull();
  });

  it('iPhone → Samsung impose le câble USB-C vers Lightning', () => {
    const plan = buildPlan(input({ source: 'apple', target: 'samsung', volume: 'small' }));
    expect(plan.link).toBe('cable');
    expect(plan.cable?.label).toContain('Lightning');
  });

  it('Smart Switch Android passe au câble au-delà de 128 Go', () => {
    expect(selectLink(input({ volume: 'small' }), 'smartSwitch')).toBe('wifiDirect');
    expect(selectLink(input({ volume: 'large' }), 'smartSwitch')).toBe('cable');
  });
});

describe('estimation du temps de banc', () => {
  it('croît avec le volume et les données critiques, arrondie à 5 min', () => {
    const small = estimateMinutes(input({ volume: 'small' }), 'smartSwitch', 'cable');
    const large = estimateMinutes(input({ volume: 'large' }), 'smartSwitch', 'cable');
    const withBank = estimateMinutes(input({ volume: 'small', critical: ['banking2fa'] }), 'smartSwitch', 'cable');
    expect(large.min).toBeGreaterThan(small.max);
    expect(withBank.max).toBeGreaterThan(small.max);
    expect(small.min % 5).toBe(0);
  });

  it('Migrer vers iOS est plus lent que le câble pour le même volume', () => {
    const mti = estimateMinutes(input({ target: 'apple' }), 'moveToIos', 'wifiP2pIos');
    const cable = estimateMinutes(input(), 'smartSwitch', 'cable');
    expect(mti.max).toBeGreaterThan(cable.max);
  });
});

describe('règles critiques', () => {
  it('iPhone → Android : iMessage à désactiver en première étape, alerte critique', () => {
    const plan = buildPlan(input({ source: 'apple', target: 'xiaomi' }));
    expect(plan.steps[0].id).toBe('imessage-off');
    expect(plan.alerts.find((a) => a.id === 'imessage')?.level).toBe('critical');
  });

  it('pas d’étape iMessage entre deux iPhone', () => {
    const plan = buildPlan(input({ source: 'apple', target: 'apple' }));
    expect(plan.steps.some((s) => s.id.startsWith('imessage'))).toBe(false);
  });

  it('WhatsApp iPhone → Samsung rend la réinitialisation de la cible bloquante', () => {
    const withWa = buildPlan(input({ source: 'apple', target: 'samsung', critical: ['whatsapp'] }));
    const withoutWa = buildPlan(input({ source: 'apple', target: 'samsung' }));
    expect(withWa.preflight.find((i) => i.id === 'target-reset')?.blocking).toBe(true);
    expect(withoutWa.preflight.find((i) => i.id === 'target-reset')?.blocking).toBe(false);
  });

  it('WhatsApp Android → Android utilise le QR code natif', () => {
    const plan = buildPlan(input({ source: 'xiaomi', target: 'samsung', critical: ['whatsapp'] }));
    expect(plan.whatsappMethod).toMatch(/QR code/);
    expect(plan.steps.some((s) => s.id === 'wa-native-source')).toBe(true);
  });

  it('Migrer vers iOS exige 4G coupée et bascule Wi-Fi désactivée', () => {
    const ids = buildPlan(input({ source: 'samsung', target: 'apple' })).preflight.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(['data-off', 'wifi-switch-off', 'target-reset']));
  });

  it('Xiaomi ajoute la levée des restrictions batterie HyperOS', () => {
    const ids = buildPlan(input({ source: 'xiaomi', target: 'samsung' })).preflight.map((i) => i.id);
    expect(ids).toContain('xiaomi-battery');
  });

  it('banque / 2FA : reconnexion avant réinitialisation, ancien appareil conservé en dernier', () => {
    const plan = buildPlan(input({ critical: ['banking2fa'] }));
    const ids = plan.steps.map((s) => s.id);
    expect(ids.indexOf('bank-relink')).toBeLessThan(ids.indexOf('keep-old'));
    expect(ids.at(-1)).toBe('keep-old');
  });
});

describe('pré-vol', () => {
  it('stockage : cible ≥ source + 15 %', () => {
    expect(storageOk(100, 115)).toBe(true);
    expect(storageOk(100, 114)).toBe(false);
    expect(storageOk(0, 64)).toBe(false);
    expect(storageOk(Number.NaN, 64)).toBe(false);
  });

  it('reste verrouillé tant qu’un item bloquant manque', () => {
    const items = buildPlan(input()).preflight;
    const blocking = items.filter((i) => i.blocking).map((i) => i.id);
    expect(preflightReady(items, blocking.slice(1))).toBe(false);
    expect(preflightReady(items, blocking)).toBe(true);
  });
});
