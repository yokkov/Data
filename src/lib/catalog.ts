import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { countSteps, tutorialSlug } from './content';
import type { TutorialSummary } from './filters';

export type TutorialEntry = CollectionEntry<'tutorials'>;
export type DeviceEntry = CollectionEntry<'devices'>;

export interface TutorialCardData extends TutorialSummary {
  readonly id: string;
  readonly url: string;
  readonly summary: string;
  readonly steps: number;
  readonly costMin: number;
  readonly costMax: number;
  readonly featured: boolean;
}

const UNIVERSAL_DEVICE = 'Tous les téléphones';

async function toCard(entry: TutorialEntry): Promise<TutorialCardData> {
  const device = entry.data.device ? await getEntry(entry.data.device) : undefined;
  if (entry.data.device && !device) throw new Error(`Appareil introuvable pour ${entry.id}`);
  return {
    id: entry.id,
    slug: entry.id,
    url: tutorialSlug(entry.id),
    title: entry.data.title,
    summary: entry.data.summary,
    deviceName: device?.data.name ?? UNIVERSAL_DEVICE,
    brand: device?.data.brand ?? null,
    category: entry.data.category,
    difficulty: entry.data.difficulty,
    durationMinutes: entry.data.durationMinutes,
    steps: countSteps(entry.body),
    costMin: entry.data.cost.min,
    costMax: entry.data.cost.max,
    featured: entry.data.featured,
  };
}

export async function getTutorialCards(): Promise<TutorialCardData[]> {
  const entries = await getCollection('tutorials');
  return Promise.all(entries.map(toCard));
}

export async function getDevices(): Promise<DeviceEntry[]> {
  const devices = await getCollection('devices');
  return [...devices].sort((a, b) => b.data.year - a.data.year || a.data.name.localeCompare(b.data.name));
}
