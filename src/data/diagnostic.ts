import type { DiagnosticTree } from '../lib/diagnostic';

export const diagnosticTree: DiagnosticTree = {
  start: 'power',
  nodes: {
    power: {
      kind: 'question',
      text: 'Le téléphone s’allume-t-il ?',
      hint: 'Branchez-le 15 minutes sur un chargeur que vous savez fonctionnel avant de répondre.',
      answers: [
        { label: 'Oui, il démarre', next: 'display' },
        { label: 'Non, rien du tout', next: 'charge' },
      ],
    },
    charge: {
      kind: 'question',
      text: 'Quand vous le branchez, se passe-t-il quelque chose ?',
      hint: 'Vibration, icône de batterie, son de connexion, chaleur légère…',
      answers: [
        { label: 'Aucune réaction', next: 'port-dirty' },
        { label: 'Il charge mais s’éteint vite', next: 'res-battery' },
      ],
    },
    'port-dirty': {
      kind: 'question',
      text: 'Le câble tient-il fermement dans le port ?',
      answers: [
        { label: 'Non, il bouge ou ressort', next: 'res-port' },
        { label: 'Oui, il est bien enfoncé', next: 'res-battery' },
      ],
    },
    display: {
      kind: 'question',
      text: 'L’affichage est-il normal ?',
      answers: [
        { label: 'Écran noir, lignes ou taches', next: 'res-screen' },
        { label: 'Vitre fissurée ou tactile qui ne répond pas', next: 'res-screen' },
        { label: 'Oui, l’écran va bien', next: 'symptom' },
      ],
    },
    symptom: {
      kind: 'question',
      text: 'Quel est le symptôme principal ?',
      answers: [
        { label: 'Autonomie faible, coque qui se soulève', next: 'res-battery' },
        { label: 'Charge capricieuse', next: 'res-port' },
        { label: 'Photos floues ou noires', next: 'res-camera' },
        { label: 'Son faible ou grésillant', next: 'res-speaker' },
        { label: 'Dos en verre brisé', next: 'res-back' },
      ],
    },
    'res-battery': {
      kind: 'result',
      title: 'Batterie fatiguée',
      text: 'Une batterie usée provoque extinctions, autonomie réduite et parfois un gonflement. Si la coque se soulève, arrêtez de charger le téléphone et remplacez la batterie rapidement.',
      category: 'batterie',
    },
    'res-port': {
      kind: 'result',
      title: 'Port de charge encrassé ou usé',
      text: 'Dans la majorité des cas, un simple nettoyage de la peluche tassée au fond du port suffit. Commencez par là avant de remplacer le connecteur.',
      category: 'connecteur-charge',
    },
    'res-screen': {
      kind: 'result',
      title: 'Bloc écran à remplacer',
      text: 'Fissures, taches d’encre ou tactile mort indiquent un écran endommagé. Le remplacement du bloc complet (vitre + dalle) est la solution fiable.',
      category: 'ecran',
    },
    'res-camera': {
      kind: 'result',
      title: 'Module caméra ou lentille',
      text: 'Nettoyez d’abord la lentille. Si l’image reste floue ou noire, le module (stabilisateur, autofocus) est probablement en cause.',
      category: 'camera',
    },
    'res-speaker': {
      kind: 'result',
      title: 'Haut-parleur encrassé ou défectueux',
      text: 'Brossez délicatement la grille. Si le son reste faible ou saturé, remplacez le module haut-parleur.',
      category: 'haut-parleur',
    },
    'res-back': {
      kind: 'result',
      title: 'Vitre arrière brisée',
      text: 'Un dos brisé laisse entrer poussière et humidité. Protégez-le avec du ruban adhésif en attendant la réparation.',
      category: 'vitre-arriere',
    },
  },
};
