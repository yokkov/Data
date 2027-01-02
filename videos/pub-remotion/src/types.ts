export type Photo = { src: string; /** point à entourer, de 0 à 1 */ focus?: [number, number] };
type Base = { start: number };

export type Scene =
  | (Base & { type: 'panne'; title: string; accent: string })
  | (Base & { type: 'stop'; title: string; text: string })
  | (Base & { type: 'tests'; items: Array<{ at: number; label: string; kind: 'cable' | 'chargeur' | 'poussiere' }>; failAt: number; failText: string })
  | (Base & { type: 'piece'; intro: string; name: string; accent: string; nameAt: number; /** zoom ajouté sur la photo centrale (0,5 par défaut) */ zoom?: number; photos: [Photo, Photo, Photo] })
  | (Base & { type: 'fete'; title: string; accent: string; alertAt: number; alert: string; alertText: string })
  | (Base & { type: 'pieges'; /** cues : verre [éteindre, ne pas charger], chute [choc], poche [s'asseoir, casse] */ items: Array<{ at: number; label: string; kind: 'verre' | 'chute' | 'poche'; cues: number[] }> })
  | (Base & { type: 'ancien'; titles: Array<{ at: number; top: string; accent: string }>; /** instants (s) de chaque étape */ cues: Record<'gift' | 'open' | 'bin' | 'screen' | 'battery' | 'fixed' | 'use', number>; uses: Array<{ at: number; icon: string; text: string }> })
  | (Base & { type: 'allo'; titles: Array<{ at: number; top: string; accent: string }>; bulles: Array<{ at: number; text: string; x: number; y: number; size: number }>; /** instants (s) de chaque étape */ cues: Record<'coque' | 'coqueOff' | 'grille' | 'brosse' | 'memo' | 'rec' | 'lecture' | 'rien' | 'pieces' | 'pieces2' | 'repare' | 'pas' | 'pasNon', number> })
  | (Base & { type: 'flou'; /** photo du viseur et photo de la caméra cassée (public/) */ photo: string; casse: string; titles: Array<{ at: number; top: string; accent: string }>; /** instants (s) de chaque étape */ cues: Record<'camera' | 'fete' | 'essuie' | 'essuieGo' | 'coque' | 'coqueOff' | 'film' | 'compare' | 'avant' | 'arriere' | 'encore' | 'vitre' | 'abime' | 'net', number> })
  | (Base & { type: 'tache'; titles: Array<{ at: number; top: string; accent: string }>; /** instants (s) de chaque étape */ cues: Record<'hier' | 'auj' | 'mange' | 'non' | 'un' | 'appui' | 'interdit' | 'deux' | 'photos' | 'trois' | 'change' | 'chrono', number> })
  | (Base & { type: 'chaud'; titles: Array<{ at: number; top: string; accent: string }>; /** instants (s) de chaque étape */ cues: Record<'frigo' | 'interdit' | 'buee' | 'gestes' | 'debranche' | 'coque' | 'ombre' | 'encore' | 'batterie' | 'gonfle' | 'stop' | 'charge', number> })
  | (Base & { type: 'semaine'; titles: Array<{ at: number; top: string; accent: string }>; /** début (s) de lundi à vendredi */ jours: number[]; cues: Record<'coupe' | 'pluie' | 'eau' | 'attends' | 'change' | 'chrono', number> })
  | (Base & { type: 'voeux'; titles: Array<{ at: number; top: string; accent: string }>; /** instants (s) de chaque étape */ cues: Record<'quoi' | 'cher' | 'escalier' | 'toilettes' | 'plouf' | 'nuit' | 'pour' | 'minuit' | 'repare', number> })
  | (Base & { type: 'bonneannee'; accent: string; badge: string; city: string })
  | (Base & { type: 'quiz'; titles: Array<{ at: number; top: string; accent: string }>; reponses: Array<{ at: number; lettre: string; texte: string }>; /** indice de la bonne réponse */ bonne: number; cues: Record<'casse' | 'trois' | 'deux' | 'un' | 'verdict' | 'scotch' | 'verre' | 'attention' | 'rien', number> })
  | (Base & { type: 'disco'; titles: Array<{ at: number; top: string; accent: string }>; /** instants (s) de chaque étape */ cues: Record<'nuit' | 'stop' | 'redemarre' | 'encore' | 'ecran' | 'nappe' | 'chute' | 'soir' | 'noir' | 'fin', number> })
  | (Base & { type: 'repare'; title: string; accent: string })
  | (Base & { type: 'cta'; title: string; accent: string; bubbles: Array<{ at: number; text: string }>; badge: string; city: string });

export type Sub = { s: number; e: number; words: Array<{ w: string; s: number }> };

export type PubProps = {
  duration: number;
  /** neige et guirlande par-dessus toutes les scènes */
  noel?: boolean;
  audio?: string;
  scenes: Scene[];
  subs: Sub[];
};
