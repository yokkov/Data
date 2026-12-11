// Données du tableau de bord : le fichier annonces.json écrit par le bot
// (bonplan/journal.py) et publié à côté de la page sur GitHub Pages.

export interface Annonce extends Record<string, unknown> {
  cle: string;
  source: string;
  titre: string;
  modele: string;
  stockage: number;
  prix: number;
  frais: number;
  cout: number;
  cote: number;
  marge: number;
  note: number;
  verdict: string;
  alertes: string[];
  url: string;
  image: string;
  vu_le: string;
  alerte_envoyee: boolean;
}

export interface Journal {
  genereLe: Date | null;
  annonces: Annonce[];
}

export interface Filtres {
  source: string; // "toutes" ou le nom d'une source
  noteMin: number;
}

const texte = (v: unknown): string => (typeof v === 'string' ? v : '');
const nombre = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function date(v: unknown): Date | null {
  if (typeof v !== 'string') {
    return null;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function lireAnnonce(brut: unknown): Annonce | null {
  if (typeof brut !== 'object' || brut === null) {
    return null;
  }
  const r = brut as Record<string, unknown>;
  if (typeof r.cle !== 'string' || date(r.vu_le) === null) {
    return null;
  }
  return {
    cle: r.cle,
    source: texte(r.source),
    titre: texte(r.titre),
    modele: texte(r.modele),
    stockage: nombre(r.stockage),
    prix: nombre(r.prix),
    frais: nombre(r.frais),
    cout: nombre(r.cout),
    cote: nombre(r.cote),
    marge: nombre(r.marge),
    note: nombre(r.note),
    verdict: texte(r.verdict),
    alertes: Array.isArray(r.alertes) ? r.alertes.filter(a => typeof a === 'string') : [],
    url: texte(r.url),
    image: texte(r.image),
    vu_le: r.vu_le as string,
    alerte_envoyee: r.alerte_envoyee === true,
  };
}

/** Valide le JSON reçu : les entrées mal formées sont ignorées. */
export function lireJournal(brut: unknown): Journal {
  if (typeof brut !== 'object' || brut === null) {
    return {genereLe: null, annonces: []};
  }
  const r = brut as Record<string, unknown>;
  const lignes = Array.isArray(r.annonces) ? r.annonces : [];
  return {
    genereLe: date(r.genere_le),
    annonces: lignes.map(lireAnnonce).filter((a): a is Annonce => a !== null),
  };
}

const VERDICT_BLOQUE = 'iCloud / Blacklist';

/** iPhone verrouillé iCloud, blacklisté ou pour pièces : sa marge n'est pas comparable. */
export function estBloque(a: Annonce): boolean {
  return a.verdict === VERDICT_BLOQUE;
}

/** Annonces filtrées, dans l'ordre des alertes du bot : note, puis marge. */
export function filtrer(annonces: Annonce[], {source, noteMin}: Filtres): Annonce[] {
  return annonces
    .filter(a => source === 'toutes' || a.source === source)
    .filter(a => a.note >= noteMin)
    .toSorted((a, b) => b.note - a.note || b.marge - a.marge);
}

export function sources(annonces: Annonce[]): string[] {
  return [...new Set(annonces.map(a => a.source))].filter(Boolean).sort();
}

/** Lien sûr vers l'annonce, ou null si l'URL n'est pas en https. */
export function lienSur(url: string): string | null {
  return url.startsWith('https://') ? url : null;
}

export function capacite(go: number): string {
  return go >= 1024 ? `${go / 1024} To` : `${go} Go`;
}

export function euros(n: number): string {
  return `${Math.round(n).toLocaleString('fr-FR')} €`;
}

export function ilYa(quand: Date, maintenant: Date): string {
  const minutes = Math.max(0, Math.round((maintenant.getTime() - quand.getTime()) / 60000));
  if (minutes < 1) {
    return "à l'instant";
  }
  if (minutes < 60) {
    return `il y a ${minutes} min`;
  }
  const heures = Math.floor(minutes / 60);
  return heures < 24 ? `il y a ${heures} h` : `il y a ${Math.floor(heures / 24)} j`;
}
