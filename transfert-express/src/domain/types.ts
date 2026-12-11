/**
 * Types du domaine « migration de données client ».
 * Tout ce fichier est pur (aucune dépendance React / navigateur) : il est
 * partagé par le moteur de routage, les tests et, plus tard, un backend.
 */

export type Brand = 'apple' | 'samsung' | 'xiaomi';

export type VolumeBucket = 'small' | 'medium' | 'large';

export type CriticalData = 'whatsapp' | 'media' | 'banking2fa' | 'esim' | 'contactsSms';

export type ToolId =
  | 'quickStart' // Démarrage rapide iOS
  | 'moveToIos' // Migrer vers iOS
  | 'smartSwitch' // Samsung Smart Switch
  | 'miMover' // Xiaomi Mi Mover
  | 'googleCopy'; // Assistant Android « Copier les applis et les données »

export type LinkType = 'cable' | 'wifiDirect' | 'wifiP2pIos';

export interface MigrationInput {
  source: Brand;
  target: Brand;
  volume: VolumeBucket;
  critical: CriticalData[];
}

export interface CableSpec {
  /** Libellé du câble/adaptateur à sortir du tiroir. */
  label: string;
  /** Précision affichée sous le libellé (ex. « côté iPhone »). */
  note: string;
}

export type PreflightCategory = 'power' | 'storage' | 'reset' | 'network' | 'security' | 'account';

export interface PreflightItem {
  id: string;
  label: string;
  detail: string;
  category: PreflightCategory;
  /** Un item bloquant empêche de lancer le guide tant qu'il n'est pas validé. */
  blocking: boolean;
  /** Item vérifié automatiquement par saisie numérique (stockage). */
  auto?: 'storage';
}

export type StepTag = 'source' | 'target' | 'both' | 'critical';

export interface GuideStep {
  id: string;
  title: string;
  detail: string;
  tag: StepTag;
  /** Étape critique : affichée en ambre, sa non-exécution provoque une perte de données. */
  critical?: boolean;
}

export interface Alert {
  id: string;
  level: 'critical' | 'warning' | 'info';
  text: string;
}

export interface MigrationPlan {
  tool: ToolId;
  toolLabel: string;
  link: LinkType;
  linkLabel: string;
  cable: CableSpec | null;
  /** Fourchette de temps de banc en minutes. */
  estimateMinutes: { min: number; max: number };
  preflight: PreflightItem[];
  steps: GuideStep[];
  alerts: Alert[];
  /** Méthode WhatsApp retenue (null si WhatsApp n'est pas coché). */
  whatsappMethod: string | null;
}

export type TicketStatus = 'draft' | 'inProgress' | 'done';

export interface PostCheck {
  id: string;
  label: string;
  ok: boolean;
}

export interface Ticket {
  id: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  clientName: string;
  clientPhone: string;
  sourceModel: string;
  targetModel: string;
  imei: string;
  priceEur: number;
  input: MigrationInput;
  status: TicketStatus;
  /** Durée cumulée chronométrée sur le banc, en secondes. */
  durationSec: number;
  /** Étapes du guide cochées (ids). */
  stepsDone: string[];
  /** Items de pré-vol validés (ids). */
  preflightDone: string[];
  postChecks: PostCheck[];
  /** Signature client en data URL PNG, vide tant que non signée. */
  signature: string;
  notes: string;
  /** Saisie du contrôle de stockage pré-vol (Go). */
  storageCheck?: { sourceUsedGb: number; targetFreeGb: number };
  /** Horodatage ISO du démarrage du chrono en cours (null = arrêté). Survit à un rechargement. */
  timerStartedAt?: string | null;
  completedAt?: string;
}
