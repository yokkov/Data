import type { IconName } from './icons';

export interface Category {
  readonly id: string;
  readonly label: string;
  readonly short: string;
  readonly description: string;
  readonly icon: IconName;
}

export const CATEGORIES: readonly Category[] = [
  { id: 'ecran', label: 'Écran', short: 'Écran cassé, tactile mort, lignes', description: 'Vitre fissurée, dalle noire, tactile capricieux ou taches : on remplace le bloc écran.', icon: 'screen' },
  { id: 'batterie', label: 'Batterie', short: 'Autonomie faible, batterie gonflée', description: "Le téléphone s'éteint à 20 %, chauffe ou la coque se soulève : place à une batterie neuve.", icon: 'battery' },
  { id: 'connecteur-charge', label: 'Port de charge', short: 'Ne charge plus, câble qui bouge', description: 'Charge intermittente, câble qui ne tient plus : nettoyage ou remplacement du connecteur.', icon: 'plug' },
  { id: 'camera', label: 'Caméra', short: 'Photos floues, lentille brisée', description: 'Image floue, tâche persistante ou module qui ne s’ouvre plus.', icon: 'camera' },
  { id: 'haut-parleur', label: 'Son', short: 'Son faible, grésillements', description: 'Haut-parleur ou écouteur interne muet, grésillant ou encrassé.', icon: 'speaker' },
  { id: 'vitre-arriere', label: 'Vitre arrière', short: 'Dos fissuré', description: 'Remplacer une vitre arrière brisée sans abîmer la recharge sans fil.', icon: 'layers' },
];

export const CATEGORY_IDS: readonly string[] = CATEGORIES.map((c) => c.id);

export function categoryById(id: string): Category {
  const category = CATEGORIES.find((c) => c.id === id);
  if (!category) throw new Error(`Catégorie inconnue : ${id}`);
  return category;
}
