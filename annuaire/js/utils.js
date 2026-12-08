// Fonctions pures (sans DOM ni réseau) : testées par tests/utils.test.mjs.

// Même table que public.normaliser_recherche() dans schema.sql.
const ACCENTS_SOURCE = 'àáâãäåāçćčèéêëēėęîïíīįìñńôöòóœøōõßśšûüùúūÿýžźż';
const ACCENTS_CIBLE = 'aaaaaaaccceeeeeeeiiiiiinnoooooooosssuuuuuyyzzz';
const TABLE_ACCENTS = new Map(
  [...ACCENTS_SOURCE].map((lettre, i) => [lettre, ACCENTS_CIBLE[i]]),
);

export const LONGUEUR_MAX_RECHERCHE = 80;

/** Minuscules sans accents, identique à la normalisation côté base. */
export function normaliser(texte) {
  return [...String(texte ?? '').toLowerCase()]
    .map((lettre) => TABLE_ACCENTS.get(lettre) ?? lettre)
    .join('');
}

/**
 * Découpe une saisie en termes de recherche sûrs pour un filtre ILIKE :
 * normalisés, sans jokers SQL/PostgREST (% _ * \), dédoublonnés.
 */
export function termesRecherche(saisie) {
  const propre = normaliser(saisie)
    .slice(0, LONGUEUR_MAX_RECHERCHE)
    .replace(/[%_*\\(),"']/g, ' ');
  return [...new Set(propre.split(/\s+/).filter(Boolean))].slice(0, 6);
}

/** Motif ILIKE « contient » pour un terme déjà nettoyé. */
export const motifContient = (terme) => `%${terme}%`;

export function debounce(fn, delaiMs) {
  let minuteur;
  const debounced = (...args) => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => fn(...args), delaiMs);
  };
  debounced.cancel = () => clearTimeout(minuteur);
  return debounced;
}

/** Bornes inclusives pour .range() à partir d'une page 1-indexée. */
export function bornesPage(page, taille) {
  const debut = (Math.max(1, page) - 1) * taille;
  return { debut, fin: debut + taille - 1 };
}

export function nombrePages(total, taille) {
  return Math.max(1, Math.ceil((total || 0) / taille));
}

/**
 * Liste compacte de pages à afficher : [1, '…', 4, 5, 6, '…', 12].
 */
export function pagesVisibles(courante, totalPages, voisins = 1) {
  const pages = new Set([1, totalPages]);
  for (let p = courante - voisins; p <= courante + voisins; p += 1) {
    if (p >= 1 && p <= totalPages) pages.add(p);
  }
  const triees = [...pages].sort((a, b) => a - b);
  return triees.flatMap((p, i) => (i > 0 && p - triees[i - 1] > 1 ? ['…', p] : [p]));
}

// --- Validation du formulaire --------------------------------------------------

const REGEX_EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const REGEX_TELEPHONE = /^\+?[0-9 .()-]{6,20}$/;

/** Retourne { valeurs, erreurs } ; erreurs vide ⇔ formulaire valide. */
export function validerProfessionnel(brut) {
  const valeurs = {
    raison_sociale: String(brut.raison_sociale ?? '').trim() || null,
    prenom: String(brut.prenom ?? '').trim(),
    nom: String(brut.nom ?? '').trim(),
    telephone: String(brut.telephone ?? '').trim(),
    email: String(brut.email ?? '').trim().toLowerCase(),
    ville_id: Number(brut.ville_id),
    metier_id: Number(brut.metier_id),
  };
  const erreurs = {};
  if (!valeurs.prenom) erreurs.prenom = 'Le prénom est requis.';
  else if (valeurs.prenom.length > 80) erreurs.prenom = '80 caractères maximum.';
  if (!valeurs.nom) erreurs.nom = 'Le nom est requis.';
  else if (valeurs.nom.length > 80) erreurs.nom = '80 caractères maximum.';
  if (valeurs.raison_sociale && valeurs.raison_sociale.length > 200) erreurs.raison_sociale = '200 caractères maximum.';
  if (!REGEX_TELEPHONE.test(valeurs.telephone)) {
    erreurs.telephone = 'Numéro invalide (ex. 06 12 34 56 78 ou +33 6 12 34 56 78).';
  }
  if (valeurs.email.length > 254 || !REGEX_EMAIL.test(valeurs.email)) {
    erreurs.email = 'Adresse e-mail invalide.';
  }
  if (!Number.isInteger(valeurs.ville_id) || valeurs.ville_id <= 0) erreurs.ville_id = 'Choisissez une ville.';
  if (!Number.isInteger(valeurs.metier_id) || valeurs.metier_id <= 0) erreurs.metier_id = 'Choisissez un métier.';
  return { valeurs, erreurs };
}

/** Lien tel: sans espaces ni ponctuation. */
export const lienTelephone = (telephone) => `tel:${String(telephone).replace(/[^\d+]/g, '')}`;

// --- Export CSV ----------------------------------------------------------------

export const COLONNES_CSV = [
  ['raison_sociale', 'Entreprise'],
  ['prenom', 'Prénom'],
  ['nom', 'Nom'],
  ['metier_nom', 'Métier'],
  ['ville_nom', 'Ville'],
  ['code_postal', 'Code postal'],
  ['adresse', 'Adresse'],
  ['telephone', 'Téléphone'],
  ['email', 'E-mail'],
  ['siret', 'SIRET'],
];

const URL_FICHE_OFFICIELLE = 'https://annuaire-entreprises.data.gouv.fr/etablissement/';

/** Lien vers la fiche officielle de l'établissement (null si SIRET invalide). */
export function lienFicheOfficielle(siret) {
  return /^\d{14}$/.test(String(siret ?? '')) ? `${URL_FICHE_OFFICIELLE}${siret}` : null;
}

/** « 123 456 789 00012 » : SIRET lisible. */
export function formaterSiret(siret) {
  const s = String(siret ?? '');
  return /^\d{14}$/.test(s) ? s.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, '$1 $2 $3 $4') : s;
}

/** Titre principal d'une fiche : entreprise, sinon « Prénom Nom ». */
export function titreFiche(p) {
  return p.raison_sociale || [p.prenom, p.nom].filter(Boolean).join(' ') || 'Professionnel';
}

/** Sous-titre : le contact lorsque la fiche porte une raison sociale. */
export function contactFiche(p) {
  if (!p.raison_sociale) return null;
  return [p.prenom, p.nom].filter(Boolean).join(' ') || null;
}

/** Échappe une cellule CSV et neutralise l'injection de formules (=, +, -, @). */
export function celluleCsv(valeur) {
  let texte = String(valeur ?? '');
  const formule = /^[=@\t\r]/.test(texte) || /^[+-](?![\d\s(])/.test(texte);
  if (formule) texte = `'${texte}`;
  return /[";\n\r]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

/** CSV « ; » + BOM UTF-8 : s'ouvre correctement dans Excel en français. */
export function versCsv(lignes, colonnes = COLONNES_CSV) {
  const entete = colonnes.map(([, libelle]) => celluleCsv(libelle)).join(';');
  const corps = lignes.map((ligne) => colonnes.map(([cle]) => celluleCsv(ligne[cle])).join(';'));
  return `﻿${[entete, ...corps].join('\r\n')}\r\n`;
}

export function slugifier(texte) {
  return normaliser(texte).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tous';
}

export const formaterNombre = (n) => new Intl.NumberFormat('fr-FR').format(n ?? 0);

export function pluriel(n, singulier, plurielForme = `${singulier}s`) {
  return `${formaterNombre(n)} ${n > 1 ? plurielForme : singulier}`;
}

/** Initiales pour l'avatar. */
export function initiales(prenom, nom) {
  return `${[...String(prenom ?? '')][0] ?? ''}${[...String(nom ?? '')][0] ?? ''}`.toUpperCase();
}

/** Teinte stable (0-359) dérivée d'un texte, pour colorer les avatars. */
export function teinte(texte) {
  let h = 0;
  for (const c of String(texte)) h = (h * 31 + c.codePointAt(0)) % 360;
  return h;
}

/** Message lisible à partir d'une erreur Supabase/PostgREST. */
export function messageErreur(erreur) {
  const code = erreur?.code;
  if (code === '23505') return 'Un professionnel avec cette adresse e-mail existe déjà.';
  if (code === '23514') return 'Certaines valeurs ne respectent pas le format attendu.';
  if (code === '23503') return 'Ville ou métier introuvable.';
  if (code === '42501') return "Vous n'avez pas l'autorisation d'effectuer cette action (RLS).";
  if (code === '42P01' || code === 'PGRST205') {
    return 'Tables introuvables : exécutez supabase/schema.sql puis seed.sql dans votre projet.';
  }
  if (erreur?.message?.includes('Failed to fetch')) {
    return 'Connexion impossible à Supabase. Vérifiez l’URL du projet et votre réseau.';
  }
  return erreur?.message || 'Une erreur inattendue est survenue.';
}
