/**
 * Moteur de routage de migration (matrice 3×3 Apple / Samsung / Xiaomi).
 *
 * Entrée : marque source, marque cible, tranche de volume, données critiques.
 * Sortie : un MigrationPlan complet (outil, liaison, câble, temps, pré-vol,
 * guide, alertes). Fonctions pures, testées dans routing.test.ts.
 */
import { TOOLS, VOLUMES } from './catalog';
import { buildAlerts } from './alerts';
import { buildPreflight } from './preflight';
import { buildSteps } from './steps';
import type { CableSpec, LinkType, MigrationInput, MigrationPlan, ToolId } from './types';

/** Débits réalistes mesurés au banc, en Go par minute. */
export const THROUGHPUT_GB_PER_MIN: Record<LinkType | 'moveToIos', number> = {
  cable: 1.8, // ≈ 30 Mo/s
  wifiDirect: 1.1, // Wi-Fi Direct 5 GHz ≈ 18 Mo/s
  wifiP2pIos: 1.0, // iPhone ↔ iPhone sans fil
  moveToIos: 0.7, // Migrer vers iOS : réseau privé créé par l'iPhone, plus lent
};

/** Temps fixe (assistant de configuration, appairage, vérifications), en minutes. */
const BASE_OVERHEAD_MIN = 10;
const EXTRA_MIN: Record<'whatsapp' | 'banking2fa' | 'esim', number> = {
  whatsapp: 8,
  banking2fa: 10,
  esim: 5,
};

/** Au-delà de ce volume, on impose le câble quand l'outil le permet. */
const CABLE_THRESHOLD: MigrationInput['volume'][] = ['large'];

export function selectTool(input: MigrationInput): ToolId {
  const { source, target } = input;
  if (target === 'apple') return source === 'apple' ? 'quickStart' : 'moveToIos';
  if (target === 'samsung') return 'smartSwitch';
  // Cible Xiaomi : Mi Mover ne sait pas lire un iPhone, l'assistant Google si.
  return source === 'apple' ? 'googleCopy' : 'miMover';
}

export function selectLink(input: MigrationInput, tool: ToolId): LinkType {
  switch (tool) {
    case 'moveToIos':
      return 'wifiP2pIos'; // Migrer vers iOS ne fonctionne qu'en sans-fil
    case 'miMover':
      return 'wifiDirect'; // Mi Mover : point d'accès Wi-Fi uniquement
    case 'googleCopy':
      return 'cable'; // iPhone → Android : le câble est indispensable pour WhatsApp et les SMS
    case 'smartSwitch':
      if (input.source === 'apple') return 'cable';
      return CABLE_THRESHOLD.includes(input.volume) ? 'cable' : 'wifiDirect';
    case 'quickStart':
      return CABLE_THRESHOLD.includes(input.volume) ? 'cable' : 'wifiP2pIos';
  }
}

export function selectCable(input: MigrationInput, link: LinkType): CableSpec | null {
  if (link !== 'cable') return null;
  const { source, target } = input;
  if (source === 'apple' && target === 'apple') {
    return {
      label: 'USB-C ↔ USB-C (iPhone 15 et +)',
      note: 'iPhone 14 et antérieurs : adaptateur Lightning vers USB 3 pour appareil photo + câble Lightning, adaptateur alimenté.',
    };
  }
  if (source === 'apple') {
    return {
      label: 'USB-C vers Lightning',
      note: 'Côté iPhone Lightning (≤ iPhone 14). iPhone 15 et + : USB-C ↔ USB-C. Câble USB-A ? Ajouter l’adaptateur OTG fourni avec le Galaxy/Xiaomi.',
    };
  }
  return {
    label: 'USB-C ↔ USB-C',
    note: 'Câble data (pas un câble de charge seule). Ancien port micro-USB : adaptateur OTG côté source.',
  };
}

export function linkLabel(link: LinkType): string {
  switch (link) {
    case 'cable':
      return 'Câble (filaire)';
    case 'wifiDirect':
      return 'Wi-Fi Direct 5 GHz';
    case 'wifiP2pIos':
      return 'Sans fil appareil à appareil (Wi-Fi P2P)';
  }
}

/** Estimation du temps de banc, arrondie aux 5 minutes, en fourchette -20 % / +30 %. */
export function estimateMinutes(input: MigrationInput, tool: ToolId, link: LinkType): { min: number; max: number } {
  const rate = tool === 'moveToIos' ? THROUGHPUT_GB_PER_MIN.moveToIos : THROUGHPUT_GB_PER_MIN[link];
  const transfer = VOLUMES[input.volume].typicalGb / rate;
  const extras = (['whatsapp', 'banking2fa', 'esim'] as const)
    .filter((key) => input.critical.includes(key))
    .reduce((sum, key) => sum + EXTRA_MIN[key], 0);
  const center = BASE_OVERHEAD_MIN + transfer + extras;
  const round5 = (value: number) => Math.max(5, Math.round(value / 5) * 5);
  return { min: round5(center * 0.8), max: round5(center * 1.3) };
}

export function whatsappMethod(input: MigrationInput): string | null {
  if (!input.critical.includes('whatsapp')) return null;
  const { source, target } = input;
  if (source === 'apple' && target === 'apple') return 'Inclus dans le Démarrage rapide (secours : sauvegarde iCloud WhatsApp)';
  if (target === 'apple') return 'Inclus dans « Migrer vers iOS » (même numéro, WhatsApp à jour des deux côtés)';
  if (source === 'apple') return 'Câble pendant la configuration + QR code scanné avec l’appareil photo de l’iPhone (cible réinitialisée)';
  return 'Transfert natif par QR code (WhatsApp › Discussions › Transfert de discussions) — secours : Google Drive';
}

/** Point d'entrée unique du moteur. */
export function buildPlan(input: MigrationInput): MigrationPlan {
  const tool = selectTool(input);
  const link = selectLink(input, tool);
  return {
    tool,
    toolLabel: TOOLS[tool].label,
    link,
    linkLabel: linkLabel(link),
    cable: selectCable(input, link),
    estimateMinutes: estimateMinutes(input, tool, link),
    preflight: buildPreflight(input, tool),
    steps: buildSteps(input, tool, link),
    alerts: buildAlerts(input, tool, link),
    whatsappMethod: whatsappMethod(input),
  };
}

export { requiresFreshTarget, crossEcosystem } from './rules';
