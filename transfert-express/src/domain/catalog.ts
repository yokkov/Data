/**
 * Référentiels statiques : libellés des marques, volumes, données critiques et outils.
 */
import type { Brand, CriticalData, ToolId, VolumeBucket } from './types';

export const BRANDS: Record<Brand, { label: string; os: string }> = {
  apple: { label: 'Apple', os: 'iOS' },
  samsung: { label: 'Samsung', os: 'One UI' },
  xiaomi: { label: 'Xiaomi', os: 'HyperOS / MIUI' },
};

export const BRAND_ORDER: Brand[] = ['apple', 'samsung', 'xiaomi'];

export const VOLUMES: Record<VolumeBucket, { label: string; /** Volume moyen retenu pour l'estimation, en Go. */ typicalGb: number }> = {
  small: { label: '< 32 Go', typicalGb: 20 },
  medium: { label: '32 – 128 Go', typicalGb: 80 },
  large: { label: '> 128 Go', typicalGb: 200 },
};

export const VOLUME_ORDER: VolumeBucket[] = ['small', 'medium', 'large'];

export const CRITICAL_DATA: Record<CriticalData, string> = {
  whatsapp: 'WhatsApp',
  media: 'Photos / Vidéos',
  banking2fa: 'Apps bancaires / 2FA',
  esim: 'eSIM',
  contactsSms: 'Contacts / SMS',
};

export const CRITICAL_ORDER: CriticalData[] = ['whatsapp', 'media', 'banking2fa', 'esim', 'contactsSms'];

export const TOOLS: Record<ToolId, { label: string; where: string }> = {
  quickStart: { label: 'Démarrage rapide iOS', where: 'Intégré à iOS (écran de configuration)' },
  moveToIos: { label: 'Migrer vers iOS', where: 'App Play Store « Migrer vers iOS » sur l’Android' },
  smartSwitch: { label: 'Samsung Smart Switch', where: 'Préinstallé sur le Galaxy cible' },
  miMover: { label: 'Xiaomi Mi Mover', where: 'Paramètres › À propos › Mi Mover (source et cible)' },
  googleCopy: {
    label: 'Assistant Android « Copier les applis et les données »',
    where: 'Écran de configuration du Xiaomi cible (outil Google)',
  },
};

export function isAndroid(brand: Brand): boolean {
  return brand !== 'apple';
}

export function routeLabel(source: Brand, target: Brand): string {
  return `${BRANDS[source].label} → ${BRANDS[target].label}`;
}
