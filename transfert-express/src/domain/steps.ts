/**
 * Génération du guide pas-à-pas selon l'outil et les données critiques.
 * Chaque bloc est une petite fonction ; buildSteps les assemble dans l'ordre du banc.
 */
import type { GuideStep, LinkType, MigrationInput, ToolId } from './types';

const step = (id: string, title: string, detail: string, tag: GuideStep['tag'], critical = false): GuideStep => ({
  id,
  title,
  detail,
  tag,
  critical,
});

/** iMessage/FaceTime : à désactiver AVANT de sortir la SIM de l'iPhone, sinon les SMS d'iPhone se perdent. */
function imessageSteps(input: MigrationInput): GuideStep[] {
  if (input.source !== 'apple' || input.target === 'apple') return [];
  return [
    step(
      'imessage-off',
      'Désactiver iMessage et FaceTime sur l’iPhone source',
      'Réglages › Messages › iMessage OFF, puis Réglages › FaceTime OFF — SIM encore dans l’iPhone. Sinon les SMS envoyés par des iPhone n’arriveront plus sur le nouveau téléphone.',
      'critical',
      true,
    ),
  ];
}

function quickStartSteps(link: LinkType): GuideStep[] {
  return [
    step('qs-update', 'Mettre l’iPhone source à jour', 'Réglages › Général › Mise à jour logicielle. La cible peut exiger une version d’iOS égale ou supérieure.', 'source'),
    step('qs-near', 'Allumer la cible et la poser contre la source', 'Bluetooth activé sur la source. La pop-up « Configurer un nouvel iPhone » apparaît → Continuer.', 'both'),
    step('qs-scan', 'Scanner le nuage animé avec la source', 'Saisir le code de la source sur la cible, puis configurer Face ID / Touch ID.', 'target'),
    link === 'cable'
      ? step('qs-cable', 'Brancher le câble entre les deux iPhone', 'Choisir « Transférer depuis l’iPhone ». Les deux appareils restent sur secteur.', 'both')
      : step('qs-wireless', 'Choisir « Transférer depuis l’iPhone »', 'Garder les appareils côte à côte, Wi-Fi activé, écran allumé.', 'both'),
    step('qs-wait', 'Laisser la copie aller jusqu’au bout', 'Ne pas utiliser la source pendant le transfert. La cible redémarre à la fin.', 'both'),
  ];
}

function moveToIosSteps(input: MigrationInput): GuideStep[] {
  const steps = [
    step('mti-target', 'iPhone cible : aller jusqu’à « Apps et données »', 'Choisir « Depuis Android ». Un code à 6 ou 10 chiffres s’affiche.', 'target'),
    step('mti-app', 'Android : installer et ouvrir « Migrer vers iOS »', 'Accepter les conditions et les autorisations (localisation, fichiers), puis saisir le code.', 'source'),
    step('mti-wifi', 'Android : rejoindre le réseau Wi-Fi temporaire de l’iPhone', 'Accepter la connexion même « sans Internet ». Ne pas revenir sur le Wi-Fi de la boutique.', 'source'),
    step('mti-select', 'Sélectionner les données à transférer', 'Contacts, messages, photos, calendriers, comptes mail, apps gratuites (et WhatsApp si coché).', 'source'),
  ];
  if (input.source === 'xiaomi') {
    steps.push(step('mti-xiaomi-lock', 'Xiaomi : garder « Migrer vers iOS » au premier plan', 'Écran allumé, app verrouillée dans les récents. HyperOS tue l’app si l’écran s’éteint.', 'source', true));
  }
  steps.push(step('mti-wait', 'Ne pas toucher l’Android jusqu’à la fin de la barre iPhone', 'Même si l’Android affiche « terminé », attendre la fin côté iPhone.', 'both'));
  return steps;
}

function setupFromIphoneSteps(tool: ToolId): GuideStep[] {
  const toolName = tool === 'smartSwitch' ? 'Smart Switch' : 'l’outil Google';
  return [
    step('ios-android-start', 'Cible : démarrer l’assistant de configuration', `Choisir « Copier les applis et les données » → depuis un iPhone, avec ${toolName}.`, 'target'),
    step('ios-android-cable', 'Brancher le câble à l’iPhone', 'Déverrouiller l’iPhone et toucher « Faire confiance », puis saisir le code.', 'both'),
    step('ios-android-select', 'Choisir les données', 'Contacts, SMS, photos, calendriers, apps (réinstallées depuis le Play Store).', 'target'),
    step('ios-android-wait', 'Laisser la copie aller jusqu’au bout', 'iPhone déverrouillé et branché pendant toute la copie.', 'both'),
  ];
}

function smartSwitchAndroidSteps(link: LinkType, input: MigrationInput): GuideStep[] {
  return [
    step('ss-open', 'Ouvrir Smart Switch sur les deux téléphones', input.source === 'samsung' ? 'Source Galaxy : Paramètres › Comptes et sauvegarde › Smart Switch.' : 'Source Xiaomi : installer Smart Switch depuis le Play Store.', 'both'),
    step('ss-role', 'Source « Envoyer » / cible « Recevoir »', link === 'cable' ? 'Choisir « Câble » et brancher le câble USB-C ↔ USB-C. Autoriser le transfert USB sur la source.' : 'Choisir « Sans fil », les deux appareils à moins de 50 cm.', 'both'),
    step('ss-select', 'Choisir les données', 'Décocher les vidéos très lourdes si le client préfère les garder sur un cloud.', 'target'),
    step('ss-wait', 'Laisser la copie aller jusqu’au bout', 'Écran source allumé, aucune autre app ouverte.', 'both'),
  ];
}

function miMoverSteps(): GuideStep[] {
  return [
    step('mm-target', 'Cible Xiaomi : Mi Mover › « Je suis le destinataire »', 'Un QR code s’affiche ; la cible crée un point d’accès Wi-Fi 5 GHz.', 'target'),
    step('mm-source', 'Source : Mi Mover › « Je suis l’expéditeur »', 'Installer Mi Mover depuis le Play Store si la source n’est pas un Xiaomi, puis scanner le QR code.', 'source'),
    step('mm-select', 'Choisir les données et lancer', 'Les deux écrans restent allumés ; ne pas sortir de l’app.', 'both'),
    step('mm-wait', 'Laisser la copie aller jusqu’au bout', 'En cas de coupure : relancer, Mi Mover reprend où il s’était arrêté.', 'both'),
  ];
}

function transferSteps(input: MigrationInput, tool: ToolId, link: LinkType): GuideStep[] {
  switch (tool) {
    case 'quickStart':
      return quickStartSteps(link);
    case 'moveToIos':
      return moveToIosSteps(input);
    case 'googleCopy':
      return setupFromIphoneSteps(tool);
    case 'smartSwitch':
      return input.source === 'apple' ? setupFromIphoneSteps(tool) : smartSwitchAndroidSteps(link, input);
    case 'miMover':
      return miMoverSteps();
  }
}

/** Procédure WhatsApp exacte selon le couple d'OS. */
export function whatsappSteps(input: MigrationInput): GuideStep[] {
  if (!input.critical.includes('whatsapp')) return [];
  const { source, target } = input;
  if (source === 'apple' && target === 'apple') {
    return [step('wa-check-ios', 'WhatsApp : ouvrir sur la cible et vérifier les discussions', 'Copiées avec le Démarrage rapide. Si vide : sur la source, WhatsApp › Réglages › Discussions › Sauvegarde, puis restaurer depuis iCloud sur la cible.', 'critical', true)];
  }
  if (target === 'apple') {
    return [
      step('wa-mti-export', 'WhatsApp : préparer l’export depuis l’Android', 'Pendant « Migrer vers iOS », toucher WhatsApp › Démarrer › attendre « Prêt » › revenir dans Migrer vers iOS.', 'source', true),
      step('wa-mti-import', 'WhatsApp : installer sur l’iPhone avec le MÊME numéro', 'À l’ouverture, toucher « Démarrer » pour importer. Ne pas supprimer WhatsApp de l’Android avant la vérification.', 'critical', true),
    ];
  }
  if (source === 'apple') {
    return [
      step('wa-ios-qr', 'WhatsApp : scanner le QR code affiché par la cible', 'Avec l’appareil photo de l’iPhone → ouvrir WhatsApp → « Démarrer ». iPhone déverrouillé, câble branché.', 'critical', true),
      step('wa-ios-activate', 'WhatsApp : installer sur la cible avec le même numéro', 'Se connecter puis accepter l’import proposé à l’ouverture.', 'target', true),
    ];
  }
  return [
    step('wa-native-target', 'WhatsApp : installer sur la cible avec le même numéro', 'À l’écran de restauration, choisir « Transférer depuis l’ancien téléphone » : un QR code s’affiche.', 'target', true),
    step('wa-native-source', 'Source : WhatsApp › Paramètres › Discussions › Transfert de discussions', 'Scanner le QR code de la cible. Même Wi-Fi, localisation activée sur les deux. Secours : sauvegarde Google Drive puis restauration.', 'critical', true),
  ];
}

function closingSteps(input: MigrationInput): GuideStep[] {
  const steps: GuideStep[] = [
    step('verify-data', 'Contrôle croisé avec le client', 'Nombre de contacts, dernières photos, derniers SMS, agenda : comparer source et cible côte à côte.', 'both'),
  ];
  if (input.critical.includes('esim')) {
    steps.push(step('esim-activate', 'Activer l’eSIM sur la cible, puis tester un appel et un SMS', 'Transfert intégré si proposé, sinon QR code de l’opérateur. Ne supprimer l’eSIM de la source qu’après le test réussi.', 'critical', true));
  }
  if (input.critical.includes('banking2fa')) {
    steps.push(step('bank-relink', 'Reconnecter les apps bancaires et 2FA sur la cible', 'Valider chaque appareil de confiance AVANT toute réinitialisation : l’ancien téléphone sert souvent à approuver le nouveau.', 'critical', true));
  }
  if (input.source === 'apple' && input.target !== 'apple') {
    steps.push(step('imessage-dereg', 'Si l’iPhone n’est plus disponible : désinscription iMessage en ligne', 'selfsolve.apple.com/deregister-imessage — saisir le numéro, puis le code reçu par SMS.', 'source'));
  }
  steps.push(step('keep-old', 'NE PAS réinitialiser l’ancien appareil', 'Le client le conserve 48 h, le temps de vérifier les comptes, la banque et les photos en cloud.', 'critical', true));
  return steps;
}

export function buildSteps(input: MigrationInput, tool: ToolId, link: LinkType): GuideStep[] {
  return [...imessageSteps(input), ...transferSteps(input, tool, link), ...whatsappSteps(input), ...closingSteps(input)];
}
