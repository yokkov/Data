/**
 * Alertes critiques (ambre) calculées à partir du couple source/cible et des données cochées.
 */
import { crossEcosystem } from './rules';
import type { Alert, LinkType, MigrationInput, ToolId } from './types';

export function buildAlerts(input: MigrationInput, tool: ToolId, link: LinkType): Alert[] {
  const alerts: Alert[] = [];
  const add = (id: string, level: Alert['level'], text: string) => alerts.push({ id, level, text });
  const { source, target, critical, volume } = input;

  if (source === 'apple' && target !== 'apple') {
    add('imessage', 'critical', 'Désactiver iMessage et FaceTime avant de retirer la SIM de l’iPhone, sinon le client perd les SMS venant d’iPhone.');
  }
  if (critical.includes('banking2fa')) {
    add('bank', 'critical', 'Ne jamais réinitialiser l’ancien appareil avant la reconnexion des apps bancaires et 2FA sur la cible.');
  }
  if (critical.includes('whatsapp') && source === 'apple' && target !== 'apple') {
    add('wa-ios-android', 'critical', 'WhatsApp iPhone → Android : uniquement pendant la configuration, par câble. Cible déjà configurée = réinitialisation obligatoire.');
  }
  if (critical.includes('whatsapp') && tool === 'moveToIos') {
    add('wa-mti', 'warning', 'WhatsApp → iPhone : l’iPhone doit être en configuration d’usine et WhatsApp ne doit pas déjà y être activé.');
  }
  if (critical.includes('esim') && crossEcosystem(input)) {
    add('esim-cross', 'warning', 'eSIM entre iOS et Android : le transfert passe presque toujours par l’opérateur (nouveau QR code). Prévoir les identifiants client.');
  }
  if (critical.includes('media') && source === 'apple') {
    add('icloud-photos', 'warning', 'Photos iCloud + « Optimiser le stockage » : seules des miniatures sont sur l’iPhone. Vérifier avant de promettre les originaux.');
  }
  if (volume === 'large' && link !== 'cable') {
    add('large-wireless', 'warning', 'Plus de 128 Go en sans-fil : prévoir du temps de banc ou proposer au client de laisser l’appareil.');
  }
  if (source === 'xiaomi' || target === 'xiaomi') {
    add('xiaomi-battery', 'info', 'HyperOS/MIUI coupe les apps en arrière-plan : mettre l’outil en « Aucune restriction » et le verrouiller dans les récents.');
  }
  return alerts;
}
