/**
 * Règles transverses partagées par le routage, le pré-vol et le guide.
 */
import { isAndroid } from './catalog';
import type { MigrationInput, ToolId } from './types';

/** L'outil exige-t-il une cible vierge (lancement depuis l'assistant de configuration) ? */
export function requiresFreshTarget(input: MigrationInput, tool: ToolId): boolean {
  if (tool === 'quickStart' || tool === 'moveToIos' || tool === 'googleCopy') return true;
  // Smart Switch depuis un iPhone : WhatsApp n'est transféré qu'à la configuration initiale.
  return tool === 'smartSwitch' && input.source === 'apple' && input.critical.includes('whatsapp');
}

/** Changement d'écosystème (iOS ↔ Android) ? */
export function crossEcosystem(input: MigrationInput): boolean {
  return isAndroid(input.source) !== isAndroid(input.target);
}
