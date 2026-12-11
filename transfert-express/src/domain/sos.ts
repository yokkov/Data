/**
 * Base de connaissances « SOS Blocage » : symptômes → causes → solutions,
 * classées de la plus rapide à la plus lourde.
 */
import { isAndroid } from './catalog';
import type { Brand, MigrationInput, ToolId } from './types';

/** Type de parcours, pour ne montrer que les conseils du bon couple d'OS. */
export type RouteKind = 'ios-ios' | 'ios-android' | 'android-ios' | 'android-android';

export function routeKind(input: Pick<MigrationInput, 'source' | 'target'>): RouteKind {
  const side = (brand: Brand) => (isAndroid(brand) ? 'android' : 'ios');
  return `${side(input.source)}-${side(input.target)}` as RouteKind;
}

export type SymptomId = 'stuck' | 'qrWifi' | 'whatsappEmpty' | 'cableTrust' | 'esim';

export interface SosFix {
  title: string;
  detail: string;
  /** Limite le conseil à certaines marques (source ou cible) ; absent = universel. */
  brands?: Brand[];
  tools?: ToolId[];
  routes?: RouteKind[];
}

export interface SosEntry {
  id: SymptomId;
  label: string;
  short: string;
  fixes: SosFix[];
}

export const SOS_ENTRIES: SosEntry[] = [
  {
    id: 'stuck',
    label: 'Bloqué à 1 % ou 99 %',
    short: 'Barre figée, temps restant qui grimpe',
    fixes: [
      { title: 'Attendre 10 min avant de toucher', detail: 'À 99 %, l’outil finalise souvent les photos et la base des messages : ne rien couper tant que la barre de l’appareil cible bouge encore.' },
      { title: 'Écran source allumé, app au premier plan', detail: 'Désactiver la mise en veille automatique (Paramètres › Écran › Délai = 30 min) et ne pas basculer sur une autre app.' },
      { title: 'HyperOS/MIUI : lever les restrictions batterie', detail: 'Applis › [outil] › Économiseur de batterie › Aucune restriction + Démarrage auto ; verrouiller l’app dans les récents.', brands: ['xiaomi'] },
      { title: 'Migrer vers iOS bloqué à 1 % : couper les données mobiles', detail: 'Couper 4G/5G et la bascule Wi-Fi intelligente sur l’Android, mode avion puis réactiver uniquement le Wi-Fi, relancer.', tools: ['moveToIos'] },
      { title: 'Alléger le volume', detail: 'Relancer en décochant les vidéos : les transférer ensuite par Google Photos, iCloud ou câble vers un PC.' },
      { title: 'Dernier recours : réinitialiser la cible et relancer', detail: 'Après deux échecs au même pourcentage, effacer la cible et repartir à zéro (jamais la source).' },
    ],
  },
  {
    id: 'qrWifi',
    label: 'QR code / Wi-Fi Direct introuvable',
    short: 'Les appareils ne se voient pas',
    fixes: [
      { title: 'Localisation, Wi-Fi et Bluetooth activés sur les deux', detail: 'Wi-Fi Direct et Mi Mover utilisent la localisation pour l’appairage ; sans elle, rien n’apparaît.' },
      { title: 'Oublier le Wi-Fi de la boutique', detail: 'Déconnecter les deux appareils de tout réseau : le Wi-Fi Direct doit pouvoir choisir le canal 5 GHz librement.' },
      { title: 'VPN, DNS privé et pare-feu coupés', detail: 'Paramètres › Connexions › Plus de paramètres › DNS privé = Automatique ou Désactivé.' },
      { title: 'Appareil photo source : autoriser la caméra à l’outil', detail: 'Le scan du QR code échoue en silence si la permission Caméra a été refusée au premier lancement.' },
      { title: 'Passer au câble', detail: 'Smart Switch et Démarrage rapide acceptent le câble : souvent le plus rapide pour débloquer.', tools: ['smartSwitch', 'quickStart'] },
    ],
  },
  {
    id: 'whatsappEmpty',
    label: 'WhatsApp vide à l’arrivée',
    short: 'Discussions absentes après activation',
    fixes: [
      { title: 'NE PAS réactiver WhatsApp sur l’ancien téléphone', detail: 'La réactivation sur la source écrase la session : conserver l’ancien intact tant que la cible n’a pas son historique.' },
      { title: 'Vérifier le numéro', detail: 'L’historique n’est rattaché qu’au numéro exact utilisé sur la source (indicatif +33 compris).' },
      { routes: ['android-android'], title: 'Android → Android : transfert natif par QR code', detail: 'Désinstaller WhatsApp sur la cible, réinstaller, choisir « Transférer depuis l’ancien téléphone », puis sur la source Paramètres › Discussions › Transfert de discussions.' },
      { title: 'iPhone → iPhone : restaurer la sauvegarde iCloud', detail: 'Supprimer WhatsApp de la cible, réinstaller, même identifiant Apple + iCloud Drive activé, puis « Restaurer l’historique ».', routes: ['ios-ios'] },
      { routes: ['ios-android'], title: 'iPhone → Android : refaire pendant la configuration', detail: 'L’import n’est possible qu’à la configuration initiale : réinitialiser la cible et rescanner le QR code avec le câble branché.' },
      { routes: ['android-android'], title: 'Secours Android : sauvegarde Google Drive', detail: 'Source : Discussions › Sauvegarde › Sauvegarder (Wi-Fi). Cible : même compte Google, réinstaller, « Restaurer ».' },
    ],
  },
  {
    id: 'cableTrust',
    label: 'Câble non reconnu / pas de « Faire confiance »',
    short: 'Rien ne se passe au branchement',
    fixes: [
      { title: 'Câble data, pas un câble de charge', detail: 'Tester avec un câble d’origine certifié. Les câbles « charge seule » ne transportent pas de données.' },
      { title: 'iPhone déverrouillé au moment du branchement', detail: 'La pop-up « Faire confiance » n’apparaît qu’écran déverrouillé. Débrancher, déverrouiller, rebrancher.', brands: ['apple'] },
      { title: 'Réinitialiser la localisation et la confidentialité', detail: 'Réglages › Général › Transférer ou réinitialiser › Réinitialiser › Localisation et confidentialité : la pop-up réapparaît.', brands: ['apple'] },
      { title: 'Android : mode USB « Transfert de fichiers »', detail: 'Abaisser le volet de notifications → « Charge via USB » → choisir Transfert de fichiers / Android Auto.' },
      { title: 'Nettoyer les ports', detail: 'Peluches dans le port Lightning ou USB-C : brosse antistatique, jamais d’objet métallique.' },
      { title: 'Adaptateur OTG à l’envers', detail: 'L’adaptateur OTG se branche sur l’appareil qui RECOIT (la cible) quand le câble est USB-A.' },
    ],
  },
  {
    id: 'esim',
    label: 'Transfert eSIM bloqué',
    short: 'Forfait non transféré ou « Échec »',
    fixes: [
      { title: 'Ne pas supprimer l’eSIM source', detail: 'Tant que la nouvelle eSIM n’est pas active et testée (appel + SMS), l’ancienne reste en place.' },
      { title: 'iPhone → iPhone : « Transférer depuis un iPhone à proximité »', detail: 'Réglages › Données cellulaires › Ajouter une eSIM. Les deux iPhone déverrouillés, Bluetooth activé, même identifiant Apple.', routes: ['ios-ios'] },
      { routes: ['ios-android', 'android-ios'], title: 'Entre iOS et Android : nouveau QR code opérateur', detail: 'Demander l’eSIM depuis l’espace client ou l’app de l’opérateur (Orange, SFR, Bouygues, Free…) ; la validation se fait souvent par SMS sur l’ancienne ligne.' },
      { title: 'Vérifier le verrouillage opérateur (simlock)', detail: 'Un appareil reconditionné bloqué sur un autre opérateur refuse l’eSIM : contrôler l’IMEI avant la vente.' },
      { title: 'Redémarrer puis réessayer en Wi-Fi', detail: 'Le téléchargement du profil eSIM a besoin d’Internet : Wi-Fi boutique (sans VPN) le temps de l’activation.' },
    ],
  },
];

/** Filtre les conseils pertinents pour la migration en cours (les conseils universels restent toujours visibles). */
export function relevantFixes(entry: SosEntry, context?: { brands: Brand[]; tool: ToolId; route: RouteKind }): SosFix[] {
  if (!context) return entry.fixes;
  return entry.fixes.filter((fix) => {
    const brandOk = !fix.brands || fix.brands.some((brand) => context.brands.includes(brand));
    const toolOk = !fix.tools || fix.tools.includes(context.tool);
    const routeOk = !fix.routes || fix.routes.includes(context.route);
    return brandOk && toolOk && routeOk;
  });
}
