/**
 * Checklist pré-vol dynamique. Les items « blocking » doivent tous être validés
 * avant que le guide pas-à-pas ne se déverrouille.
 */
import { requiresFreshTarget } from './rules';
import type { MigrationInput, PreflightItem, ToolId } from './types';

/** Marge de sécurité exigée sur le stockage libre de la cible (+15 %). */
export const STORAGE_MARGIN = 1.15;

/** Vrai si le stockage libre de la cible couvre les données de la source + 15 %. */
export function storageOk(sourceUsedGb: number, targetFreeGb: number): boolean {
  if (!(sourceUsedGb > 0) || !(targetFreeGb > 0)) return false;
  return targetFreeGb >= sourceUsedGb * STORAGE_MARGIN;
}

const item = (
  id: string,
  label: string,
  detail: string,
  category: PreflightItem['category'],
  blocking = true,
): PreflightItem => ({ id, label, detail, category, blocking });

function powerAndStorage(): PreflightItem[] {
  return [
    item('battery-source', 'Batterie source > 50 % (ou sur secteur)', 'Un arrêt en plein transfert corrompt souvent la session.', 'power'),
    item('battery-target', 'Batterie cible > 50 % (ou sur secteur)', 'Laisser les deux appareils branchés pendant toute la copie.', 'power'),
    {
      ...item('storage', 'Stockage libre cible ≥ données source + 15 %', 'Saisir les valeurs : la vérification est automatique.', 'storage'),
      auto: 'storage',
    },
  ];
}

function resetItem(input: MigrationInput, tool: ToolId): PreflightItem[] {
  if (requiresFreshTarget(input, tool)) {
    return [
      item(
        'target-reset',
        'Téléphone cible vierge / réinitialisé',
        'L’outil ne se lance que depuis l’assistant de configuration. Cible déjà configurée → réinitialiser AVANT de commencer.',
        'reset',
      ),
    ];
  }
  return [
    item('target-reset', 'Cible vierge recommandée', 'Pas obligatoire pour cet outil, mais évite les doublons de contacts et d’apps.', 'reset', false),
  ];
}

function networkItems(input: MigrationInput, tool: ToolId): PreflightItem[] {
  const items = [
    item('vpn-off', 'VPN / pare-feu / DNS privé coupés', 'Sur les deux appareils : ils cassent l’appairage Wi-Fi Direct et P2P.', 'network'),
    item('saver-off', 'Économiseur de batterie / mode basse consommation coupé', 'Il met en veille l’outil de transfert en arrière-plan.', 'network'),
  ];
  if (tool === 'moveToIos') {
    items.push(
      item('data-off', 'Données mobiles (4G/5G) coupées sur l’Android', 'Sinon l’Android quitte le réseau Wi-Fi de l’iPhone et le transfert s’arrête.', 'network'),
      item(
        'wifi-switch-off',
        'Bascule Wi-Fi intelligente désactivée',
        'Samsung : Wi-Fi › Intelligent Wi-Fi › « Passer aux données mobiles ». Xiaomi : Wi-Fi › Assistant Wi-Fi.',
        'network',
      ),
    );
  }
  if (input.source === 'xiaomi' || input.target === 'xiaomi') {
    items.push(
      item(
        'xiaomi-battery',
        'HyperOS/MIUI : outil en « Aucune restriction » + Démarrage auto',
        'Paramètres › Applis › [outil] › Économiseur de batterie › Aucune restriction. Verrouiller l’app dans les tâches récentes (cadenas).',
        'network',
      ),
    );
  }
  return items;
}

function accountItems(input: MigrationInput): PreflightItem[] {
  const items = [
    item('unlock-code', 'Code de déverrouillage source connu du client', 'Demandé par tous les outils, et pour « Faire confiance ».', 'account'),
    item(
      'account-passwords',
      input.source === 'apple' || input.target === 'apple' ? 'Mot de passe identifiant Apple / Google connu' : 'Mot de passe du compte Google connu',
      'Sans lui, la cible restera bloquée à la reconnexion ou au verrou d’activation.',
      'account',
    ),
  ];
  if (input.source === 'apple') {
    items.push(item('icloud-backup', 'Sauvegarde iCloud récente (filet de sécurité)', 'Réglages › [nom] › iCloud › Sauvegarde iCloud › Sauvegarder maintenant.', 'account', false));
  }
  return items;
}

function criticalDataItems(input: MigrationInput): PreflightItem[] {
  const items: PreflightItem[] = [];
  if (input.critical.includes('whatsapp')) {
    items.push(
      item('wa-updated', 'WhatsApp à jour sur la source', 'Les transferts multi-OS refusent les anciennes versions.', 'security'),
      item('wa-number', 'Le même numéro pourra recevoir le SMS de vérification', 'SIM physiquement disponible ou eSIM active au moment de l’activation.', 'security'),
    );
  }
  if (input.critical.includes('banking2fa')) {
    items.push(
      item(
        'bank-inventory',
        'Inventaire des apps bancaires / 2FA fait avec le client',
        'Google Authenticator : exporter les comptes (QR). Microsoft Authenticator : sauvegarde cloud activée. Pass bancaires : prévenir qu’une re-validation sera demandée.',
        'security',
      ),
    );
  }
  if (input.critical.includes('esim')) {
    items.push(
      item(
        'esim-operator',
        'Méthode de transfert eSIM confirmée avec l’opérateur',
        'Ne JAMAIS supprimer l’eSIM de la source avant que la nouvelle soit active. Prévoir les identifiants de l’espace client.',
        'security',
      ),
    );
  }
  return items;
}

export function buildPreflight(input: MigrationInput, tool: ToolId): PreflightItem[] {
  return [...powerAndStorage(), ...resetItem(input, tool), ...networkItems(input, tool), ...accountItems(input), ...criticalDataItems(input)];
}

/** Vrai quand tous les items bloquants sont validés. */
export function preflightReady(items: PreflightItem[], done: readonly string[]): boolean {
  return items.filter((entry) => entry.blocking).every((entry) => done.includes(entry.id));
}
