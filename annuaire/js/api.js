// Accès aux données (pattern Repository) : toute la communication Supabase
// passe par ici ; l'interface ne connaît que ces fonctions.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { bornesPage, motifContient, termesRecherche } from './utils.js';

const CLE_STOCKAGE = 'annuaire.supabase';
export const TAILLE_PAGE = 12;
const TAILLE_LOT_EXPORT = 1000;
export const MAX_EXPORT = 10000;

const COLONNES_PRO =
  'id,libelle,nom,prenom,raison_sociale,siret,adresse,source,telephone,email,' +
  'ville_id,ville_nom,code_postal,metier_id,metier_nom,categorie';

/** Config : js/config.js en priorité, sinon celle saisie dans l'écran d'accueil. */
export function lireConfig() {
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    return { url: SUPABASE_URL, cle: SUPABASE_ANON_KEY, source: 'fichier' };
  }
  try {
    const stockee = JSON.parse(localStorage.getItem(CLE_STOCKAGE) ?? 'null');
    if (stockee?.url && stockee?.cle) return { ...stockee, source: 'navigateur' };
  } catch {
    localStorage.removeItem(CLE_STOCKAGE);
  }
  return null;
}

export function enregistrerConfig(url, cle) {
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ url, cle }));
}

export function oublierConfig() {
  localStorage.removeItem(CLE_STOCKAGE);
}

let client = null;

export function initialiser(config) {
  client = createClient(config.url, config.cle, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

/** Lève l'erreur Supabase pour que l'appelant la gère explicitement. */
function verifier({ data, error, count }) {
  if (error) throw error;
  return { data: data ?? [], count: count ?? 0 };
}

function appliquerRecherche(requete, saisie) {
  return termesRecherche(saisie).reduce(
    (req, terme) => req.ilike('recherche', motifContient(terme)),
    requete,
  );
}

/** Villes (> 50 000 hab.) avec compteur, filtrées côté serveur. */
export async function listerVilles({ recherche = '', signal } = {}) {
  let requete = client
    .from('v_villes')
    .select('id,nom,code_postal,departement,population,nb_professionnels', { count: 'exact' })
    .order('population', { ascending: false })
    .limit(200);
  requete = appliquerRecherche(requete, recherche);
  if (signal) requete = requete.abortSignal(signal);
  return verifier(await requete);
}

/** Métiers présents dans une ville, avec le nombre de professionnels. */
export async function listerMetiersVille(villeId, { signal } = {}) {
  let requete = client
    .from('v_metiers_ville')
    .select('id,nom,slug,categorie,nb_professionnels')
    .eq('ville_id', villeId)
    .order('nb_professionnels', { ascending: false })
    .order('nom');
  if (signal) requete = requete.abortSignal(signal);
  return verifier(await requete).data;
}

/** Référentiel complet des métiers (formulaire d'ajout). */
export async function listerTousMetiers() {
  return verifier(
    await client.from('metiers').select('id,nom,categorie').order('categorie').order('nom'),
  ).data;
}

function requetePros(filtres, options) {
  let requete = client.from('v_professionnels').select(COLONNES_PRO, options);
  if (filtres.villeId) requete = requete.eq('ville_id', filtres.villeId);
  if (filtres.metierId) requete = requete.eq('metier_id', filtres.metierId);
  return appliquerRecherche(requete, filtres.recherche)
    .order('libelle_tri')
    .order('id');
}

/** Page de professionnels + total, recherche et filtres côté serveur. */
export async function rechercherProfessionnels(filtres, { page = 1, signal } = {}) {
  const { debut, fin } = bornesPage(page, TAILLE_PAGE);
  let requete = requetePros(filtres, { count: 'exact' }).range(debut, fin);
  if (signal) requete = requete.abortSignal(signal);
  return verifier(await requete);
}

/** Tous les résultats filtrés (par lots de 1 000) pour l'export CSV. */
export async function exporterProfessionnels(filtres) {
  const lignes = [];
  for (let debut = 0; debut < MAX_EXPORT; debut += TAILLE_LOT_EXPORT) {
    const { data } = verifier(
      await requetePros(filtres).range(debut, debut + TAILLE_LOT_EXPORT - 1),
    );
    lignes.push(...data);
    if (data.length < TAILLE_LOT_EXPORT) break;
  }
  return lignes;
}

export async function ajouterProfessionnel(valeurs) {
  // Pas de .select() : la politique RLS de démo autorise l'INSERT seul.
  const { error } = await client.from('professionnels').insert(valeurs);
  if (error) throw error;
}
