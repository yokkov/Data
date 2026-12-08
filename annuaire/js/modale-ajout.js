// Modale « + Ajouter un professionnel » : chargement des listes, validation,
// insertion Supabase, retour visuel.
import { ajouterProfessionnel, listerTousMetiers, listerVilles } from './api.js';
import { $, el, mouvementReduit, toast } from './ui.js';
import { messageErreur, validerProfessionnel } from './utils.js';

const modale = $('#modale-ajout');
const formulaire = $('#form-ajout');
const boutonEnregistrer = $('#btn-enregistrer');

let referentiels = null;
let surAjout = () => {};

async function chargerReferentiels() {
  if (referentiels) return referentiels;
  const [villes, metiers] = await Promise.all([listerVilles(), listerTousMetiers()]);
  referentiels = {
    villes: [...villes.data].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    metiers,
  };
  return referentiels;
}

function remplirSelects({ villes, metiers }, { villeId, metierId }) {
  const groupes = Map.groupBy
    ? Map.groupBy(metiers, (m) => m.categorie)
    : metiers.reduce((acc, m) => acc.set(m.categorie, [...(acc.get(m.categorie) ?? []), m]), new Map());

  $('#ajout-metier').replaceChildren(
    el('option', { value: '' }, 'Choisir un métier…'),
    ...[...groupes].map(([categorie, liste]) =>
      el('optgroup', { label: categorie },
        ...liste.map((m) => el('option', { value: m.id, selected: m.id === metierId }, m.nom)),
      ),
    ),
  );
  $('#ajout-ville').replaceChildren(
    el('option', { value: '' }, 'Choisir une ville…'),
    ...villes.map((v) =>
      el('option', { value: v.id, selected: v.id === villeId }, `${v.nom} (${v.code_postal})`),
    ),
  );
}

function afficherErreurs(erreurs) {
  for (const zone of formulaire.querySelectorAll('[data-erreur]')) {
    const message = erreurs[zone.dataset.erreur] ?? '';
    zone.textContent = message;
    const champ = zone.parentElement.querySelector('input, select');
    champ?.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (message) champ?.setAttribute('aria-describedby', zone.id || '');
  }
  const premier = formulaire.querySelector('[aria-invalid="true"]');
  if (premier) {
    premier.focus();
    formulaire.classList.remove('secousse');
    void formulaire.offsetWidth;
    formulaire.classList.add('secousse');
  }
}

// Doit correspondre à la durée de l'animation .modale--sortie (styles.css).
const DUREE_SORTIE_MS = 240;
let fermetureEnCours = null;

function terminerFermeture() {
  clearTimeout(fermetureEnCours);
  fermetureEnCours = null;
  modale.classList.remove('modale--sortie');
  if (modale.open) modale.close();
}

// Minuteur plutôt qu'« animationend » : fermeture garantie même si
// l'animation est interrompue (onglet en arrière-plan, etc.).
export function fermerModale() {
  if (!modale.open || fermetureEnCours) return;
  if (mouvementReduit()) {
    terminerFermeture();
    return;
  }
  modale.classList.add('modale--sortie');
  fermetureEnCours = setTimeout(terminerFermeture, DUREE_SORTIE_MS);
}

export async function ouvrirModale(contexte) {
  if (fermetureEnCours) terminerFermeture();
  formulaire.reset();
  afficherErreurs({});
  modale.showModal();
  boutonEnregistrer.disabled = true;
  try {
    remplirSelects(await chargerReferentiels(), contexte);
    boutonEnregistrer.disabled = false;
    $('#ajout-prenom').focus();
  } catch (erreur) {
    console.error('Chargement des listes impossible', erreur);
    toast(messageErreur(erreur), 'erreur');
    fermerModale();
  }
}

async function soumettre(evenement) {
  evenement.preventDefault();
  const { valeurs, erreurs } = validerProfessionnel(Object.fromEntries(new FormData(formulaire)));
  afficherErreurs(erreurs);
  if (Object.keys(erreurs).length) return;

  boutonEnregistrer.disabled = true;
  boutonEnregistrer.classList.add('est-en-cours');
  try {
    await ajouterProfessionnel(valeurs);
    fermerModale();
    toast(`${valeurs.prenom} ${valeurs.nom} a été ajouté·e à l'annuaire.`);
    surAjout(valeurs);
  } catch (erreur) {
    console.error('Insertion refusée', erreur);
    if (erreur?.code === '23505') afficherErreurs({ email: messageErreur(erreur) });
    toast(messageErreur(erreur), 'erreur');
  } finally {
    boutonEnregistrer.disabled = false;
    boutonEnregistrer.classList.remove('est-en-cours');
  }
}

export function installerModale({ apresAjout }) {
  surAjout = apresAjout;
  formulaire.addEventListener('submit', soumettre);
  formulaire.querySelectorAll('[data-fermer]').forEach((b) => b.addEventListener('click', fermerModale));
  // Échap : on remplace la fermeture native par la version animée.
  modale.addEventListener('cancel', (e) => {
    e.preventDefault();
    fermerModale();
  });
  // Clic sur le fond (hors carte) : fermeture.
  modale.addEventListener('click', (e) => {
    if (e.target === modale) fermerModale();
  });
  formulaire.querySelectorAll('[data-erreur]').forEach((zone, i) => {
    zone.id = `erreur-ajout-${i}`;
  });
}

/** Les compteurs ont changé : la liste des villes sera relue à la prochaine ouverture. */
export function invaliderReferentiels() {
  referentiels = null;
}
