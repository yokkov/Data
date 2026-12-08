// Contrôleur principal : état, synchronisation URL, rendu des trois niveaux
// (villes → métiers → professionnels), recherche, pagination, export.
import * as api from './api.js';
import { installerModale, invaliderReferentiels, ouvrirModale } from './modale-ajout.js';
import {
  $, boutonCopier, el, etat as blocEtat, icone, remplacer, squelettes, telecharger, toast,
} from './ui.js';
import {
  contactFiche, debounce, formaterNombre, formaterSiret, initiales, lienFicheOfficielle, lienTelephone,
  messageErreur, nombrePages, normaliser, pagesVisibles, pluriel, slugifier, teinte, titreFiche, versCsv,
} from './utils.js';

const DELAI_RECHERCHE_MS = 300;
const TOUTES = 'Toutes';

const etat = {
  villes: [],
  totalVilles: 0,
  ville: null,
  metiers: [],
  metier: null,
  categorie: TOUTES,
  filtreMetier: '',
  recherche: '',
  page: 1,
  total: 0,
  surligner: null, // e-mail de la fiche tout juste ajoutée
};

// Un contrôleur d'annulation par canal : une réponse obsolète est ignorée.
const canaux = {};
function nouvelleRequete(canal) {
  canaux[canal]?.abort();
  canaux[canal] = new AbortController();
  return canaux[canal].signal;
}
const estAnnulee = (signal, erreur) =>
  signal.aborted || erreur?.name === 'AbortError' || /abort/i.test(erreur?.message ?? '');

// --- URL (partageable, bouton retour) --------------------------------------------

function ecrireUrl() {
  const params = new URLSearchParams();
  if (etat.ville) params.set('ville', etat.ville.id);
  if (etat.metier) params.set('metier', etat.metier.id);
  if (etat.recherche) params.set('q', etat.recherche);
  if (etat.page > 1) params.set('page', etat.page);
  const chaine = params.toString();
  try {
    history.replaceState(null, '', chaine ? `?${chaine}` : location.pathname);
  } catch {
    // Contexte restreint (iframe sandboxée) : l'URL partageable est un bonus.
  }
}

function lireUrl() {
  const params = new URLSearchParams(location.search);
  const entier = (cle) => {
    const n = Number(params.get(cle));
    return Number.isInteger(n) && n > 0 ? n : null;
  };
  return { villeId: entier('ville'), metierId: entier('metier'), q: params.get('q') ?? '', page: entier('page') ?? 1 };
}

// --- Niveau 1 : villes --------------------------------------------------------------

const listeVilles = $('#liste-villes');

function rendreVilles() {
  $('#compteur-villes').textContent = formaterNombre(etat.totalVilles);
  if (!etat.villes.length) {
    remplacer(listeVilles, el('li', {}, blocEtat({ titre: 'Aucune ville trouvée', texte: 'Essayez un autre nom ou un code postal.' })));
    return;
  }
  remplacer(listeVilles, etat.villes.map((v, i) => {
    const active = v.id === etat.ville?.id;
    return el('li', { role: 'option', 'aria-selected': String(active), style: { '--i': Math.min(i, 20) } },
      el('button', {
        type: 'button',
        class: `ville${active ? ' est-active' : ''}`,
        onclick: () => choisirVille(v),
      },
        el('span', { class: 'ville__nom' }, v.nom),
        el('span', { class: 'ville__meta' }, `${v.code_postal} · ${formaterNombre(v.population)} hab.`),
        el('span', { class: `compteur${v.nb_professionnels ? '' : ' compteur--vide'}`, title: 'Professionnels' },
          formaterNombre(v.nb_professionnels)),
      ),
    );
  }));
}

async function chargerVilles(recherche = $('#recherche-ville').value) {
  const signal = nouvelleRequete('villes');
  if (!etat.villes.length) listeVilles.replaceChildren(...squelettes('ville', 8).map((s) => el('li', {}, s)));
  listeVilles.setAttribute('aria-busy', 'true');
  try {
    const { data, count } = await api.listerVilles({ recherche, signal });
    etat.villes = data;
    etat.totalVilles = count;
    if (etat.ville) etat.ville = data.find((v) => v.id === etat.ville.id) ?? etat.ville;
    rendreVilles();
    rendreEntete();
  } catch (erreur) {
    if (estAnnulee(signal, erreur)) return;
    console.error('Chargement des villes', erreur);
    remplacer(listeVilles, el('li', {}, blocEtat({
      type: 'erreur', titre: 'Villes indisponibles', texte: messageErreur(erreur),
      action: el('button', { class: 'btn btn--secondaire', type: 'button', onclick: () => chargerVilles() }, 'Réessayer'),
    })));
  } finally {
    if (!signal.aborted) listeVilles.setAttribute('aria-busy', 'false');
  }
}

// --- Fil d'Ariane & en-tête ---------------------------------------------------------

function rendreFil() {
  const segments = [el('button', { type: 'button', class: 'fil__lien', onclick: () => choisirVille(null) }, 'Toutes les villes')];
  if (etat.ville) {
    segments.push(icone('chevron', 'icone fil__sep'),
      el('button', { type: 'button', class: 'fil__lien', onclick: () => choisirMetier(null), 'aria-current': etat.metier ? null : 'page' }, etat.ville.nom));
  }
  if (etat.metier) segments.push(icone('chevron', 'icone fil__sep'), el('span', { class: 'fil__courant', 'aria-current': 'page' }, etat.metier.nom));
  remplacer($('#fil'), segments);
}

/** « <strong>3</strong> métiers » avec accord singulier / pluriel. */
const chiffre = (n, singulier, plurielForme = `${singulier}s`) =>
  el('span', {}, el('strong', {}, formaterNombre(n)), ` ${n > 1 ? plurielForme : singulier}`);

function rendreEntete() {
  rendreFil();
  const boutonVilles = el('button', { type: 'button', class: 'btn btn--secondaire bouton-villes', onclick: ouvrirPanneauVilles },
    icone('ville'), etat.ville ? 'Changer de ville' : 'Choisir une ville');
  const total = etat.villes.reduce((s, v) => s + v.nb_professionnels, 0);
  const contenu = etat.ville
    ? [
        el('p', { class: 'surtitre' }, `${etat.ville.code_postal} · ${etat.ville.departement}`),
        el('h1', { class: 'titre-page' }, etat.ville.nom),
        el('p', { class: 'chiffres' },
          chiffre(etat.ville.population, 'habitant'),
          chiffre(etat.ville.nb_professionnels, 'professionnel'),
          chiffre(etat.metiers.length, 'métier')),
      ]
    : [
        el('p', { class: 'surtitre' }, 'Annuaire des grandes villes'),
        el('h1', { class: 'titre-page' }, 'Trouvez le bon professionnel, ', el('span', { class: 'degrade' }, 'au bon endroit.')),
        el('p', { class: 'chiffres' },
          chiffre(etat.totalVilles, 'ville'),
          chiffre(total, 'professionnel')),
      ];
  remplacer($('#entete-ville'), ...contenu, boutonVilles);
}

// --- Niveau 2 : métiers --------------------------------------------------------------

function rendreMetiers() {
  const bloc = $('#bloc-metiers');
  bloc.hidden = !etat.ville;
  if (!etat.ville) return;

  const parCategorie = new Map();
  for (const m of etat.metiers) parCategorie.set(m.categorie, (parCategorie.get(m.categorie) ?? 0) + m.nb_professionnels);
  const totalPros = etat.metiers.reduce((s, m) => s + m.nb_professionnels, 0);
  const categories = [[TOUTES, totalPros], ...[...parCategorie].sort((a, b) => a[0].localeCompare(b[0], 'fr'))];
  if (!parCategorie.has(etat.categorie)) etat.categorie = TOUTES;

  $('#puces-categories').replaceChildren(...categories.map(([nom, n]) =>
    el('button', {
      type: 'button', class: `puce${nom === etat.categorie ? ' est-active' : ''}`, 'aria-pressed': String(nom === etat.categorie),
      onclick: () => { etat.categorie = nom; rendreMetiers(); },
    }, nom, el('span', { class: 'puce__compteur' }, formaterNombre(n))),
  ));

  const filtre = normaliser(etat.filtreMetier.trim());
  const visibles = etat.metiers.filter((m) =>
    (etat.categorie === TOUTES || m.categorie === etat.categorie) && (!filtre || normaliser(m.nom).includes(filtre)));

  const grille = $('#grille-metiers');
  if (!visibles.length) {
    remplacer(grille, blocEtat({
      titre: etat.metiers.length ? 'Aucun métier ne correspond' : 'Aucun professionnel dans cette ville',
      texte: etat.metiers.length ? 'Modifiez le filtre ou la catégorie.' : 'Soyez le premier à ajouter une fiche !',
    }));
    return;
  }
  remplacer(grille, visibles.map((m, i) => {
    const actif = m.id === etat.metier?.id;
    return el('button', {
      type: 'button', class: `metier${actif ? ' est-actif' : ''}`, 'aria-pressed': String(actif),
      style: { '--i': Math.min(i, 24), '--teinte': teinte(m.categorie) },
      onclick: () => choisirMetier(actif ? null : m),
    },
      el('span', { class: 'metier__icone' }, icone('metier')),
      el('span', { class: 'metier__texte' },
        el('span', { class: 'metier__nom' }, m.nom),
        el('span', { class: 'metier__categorie' }, m.categorie)),
      el('span', { class: 'compteur' }, formaterNombre(m.nb_professionnels)),
    );
  }));
}

async function chargerMetiers() {
  if (!etat.ville) {
    etat.metiers = [];
    rendreMetiers();
    return;
  }
  const signal = nouvelleRequete('metiers');
  $('#bloc-metiers').hidden = false;
  $('#grille-metiers').replaceChildren(...squelettes('metier', 6));
  try {
    etat.metiers = await api.listerMetiersVille(etat.ville.id, { signal });
    if (etat.metier) etat.metier = etat.metiers.find((m) => m.id === etat.metier.id) ?? null;
    rendreMetiers();
    rendreEntete();
  } catch (erreur) {
    if (estAnnulee(signal, erreur)) return;
    console.error('Chargement des métiers', erreur);
    remplacer($('#grille-metiers'), blocEtat({ type: 'erreur', titre: 'Métiers indisponibles', texte: messageErreur(erreur) }));
  }
}

// --- Niveau 3 : professionnels --------------------------------------------------------

const grillePros = $('#grille-pros');
const filtresCourants = () => ({ villeId: etat.ville?.id, metierId: etat.metier?.id, recherche: etat.recherche });
const resultatsActifs = () => Boolean(etat.ville || etat.recherche.trim());

function ligneContact(type, valeur, p) {
  const titre = titreFiche(p);
  const href = type === 'telephone' ? lienTelephone(valeur) : `mailto:${encodeURIComponent(valeur).replace('%40', '@')}`;
  return el('div', { class: 'contact' },
    el('a', { class: 'contact__lien', href }, icone(type), el('span', {}, valeur)),
    boutonCopier(valeur, `Copier ${type === 'telephone' ? 'le téléphone' : "l'e-mail"} de ${titre}`));
}

function carteProfessionnel(p, i) {
  const nouveau = etat.surligner && p.email && p.email === etat.surligner;
  const titre = titreFiche(p);
  const contact = contactFiche(p);
  const fiche = lienFicheOfficielle(p.siret);
  const contacts = [
    p.telephone && ligneContact('telephone', p.telephone, p),
    p.email && ligneContact('email', p.email, p),
  ].filter(Boolean);
  return el('article', { class: `pro${nouveau ? ' pro--nouveau' : ''}`, style: { '--i': i, '--teinte': teinte(titre) } },
    el('header', { class: 'pro__entete' },
      el('span', { class: 'avatar', 'aria-hidden': 'true' }, initiales(...(p.raison_sociale ? titre.split(/\s+/) : [p.prenom, p.nom]))),
      el('div', {},
        el('h3', { class: 'pro__nom', title: titre }, titre),
        contact ? el('p', { class: 'pro__contact' }, contact) : null,
        el('p', { class: 'pro__meta' },
          el('span', { class: 'badge' }, p.metier_nom),
          el('span', { class: 'pro__ville' }, icone('ville'), `${p.ville_nom} (${p.code_postal})`))),
    ),
    p.adresse ? el('p', { class: 'pro__adresse' }, icone('adresse'), el('span', {}, p.adresse)) : null,
    el('div', { class: 'pro__contacts' },
      contacts.length ? contacts : el('p', { class: 'pro__sans-contact' }, icone('info'), 'Coordonnées non publiques'),
      fiche
        ? el('div', { class: 'contact contact--siret' },
            el('a', { class: 'contact__lien', href: fiche, target: '_blank', rel: 'noopener noreferrer' },
              icone('lien'), el('span', {}, `SIRET ${formaterSiret(p.siret)}`)),
            boutonCopier(p.siret, `Copier le SIRET de ${titre}`))
        : null,
    ),
  );
}

function resumeResultats() {
  const parties = [pluriel(etat.total, 'professionnel')];
  if (etat.metier) parties.push(etat.metier.nom);
  if (etat.ville) parties.push(`à ${etat.ville.nom}`);
  if (etat.recherche.trim()) parties.push(`« ${etat.recherche.trim()} »`);
  return parties.join(' · ');
}

function rendrePagination() {
  const total = nombrePages(etat.total, api.TAILLE_PAGE);
  const nav = $('#pagination');
  if (total <= 1) {
    nav.replaceChildren();
    return;
  }
  const bouton = (contenu, page, attributs = {}) => el('button', {
    type: 'button', class: 'page', onclick: () => allerPage(page), ...attributs,
  }, contenu);
  nav.replaceChildren(
    bouton(icone('gauche'), etat.page - 1, { disabled: etat.page === 1, 'aria-label': 'Page précédente' }),
    ...pagesVisibles(etat.page, total).map((p) => (p === '…'
      ? el('span', { class: 'page page--ellipse', 'aria-hidden': 'true' }, '…')
      : bouton(String(p), p, { class: `page${p === etat.page ? ' est-courante' : ''}`, 'aria-current': p === etat.page ? 'page' : null, 'aria-label': `Page ${p}` }))),
    bouton(icone('chevron'), etat.page + 1, { disabled: etat.page === total, 'aria-label': 'Page suivante' }),
  );
}

function rendreAccueil() {
  $('#titre-resultats').textContent = 'Professionnels';
  $('#resume-resultats').textContent = '';
  $('#btn-export').disabled = true;
  $('#pagination').replaceChildren();
  const raccourcis = etat.villes.slice(0, 8).map((v) =>
    el('button', { type: 'button', class: 'puce', onclick: () => choisirVille(v) }, v.nom,
      el('span', { class: 'puce__compteur' }, formaterNombre(v.nb_professionnels))));
  remplacer(grillePros, blocEtat({
    type: 'accueil', titre: 'Choisissez une ville pour commencer',
    texte: 'Ou lancez une recherche par nom, métier ou ville dans la barre ci-dessus.',
    action: el('div', { class: 'puces puces--centre' }, raccourcis),
  }));
}

async function chargerPros({ defiler = false } = {}) {
  ecrireUrl();
  if (!resultatsActifs()) {
    canaux.pros?.abort();
    rendreAccueil();
    return;
  }
  const signal = nouvelleRequete('pros');
  $('#titre-resultats').textContent = etat.metier ? etat.metier.nom : etat.ville ? `Professionnels à ${etat.ville.nom}` : 'Résultats de recherche';
  document.body.classList.add('recherche-en-cours');
  grillePros.setAttribute('aria-busy', 'true');
  grillePros.replaceChildren(...squelettes('pro', Math.min(api.TAILLE_PAGE, etat.total || 6)));
  try {
    const { data, count } = await api.rechercherProfessionnels(filtresCourants(), { page: etat.page, signal });
    etat.total = count;
    $('#resume-resultats').textContent = resumeResultats();
    $('#btn-export').disabled = count === 0;
    if (!data.length) {
      remplacer(grillePros, blocEtat({
        titre: 'Aucun professionnel trouvé',
        texte: etat.recherche ? 'Vérifiez l’orthographe ou élargissez la recherche.' : 'Aucune fiche pour cette sélection pour le moment.',
        action: el('button', { type: 'button', class: 'btn btn--primaire', onclick: () => ouvrirModale(contexteAjout()) }, icone('plus'), 'Ajouter un professionnel'),
      }));
    } else {
      remplacer(grillePros, data.map(carteProfessionnel));
    }
    rendrePagination();
    if (defiler) $('#bloc-resultats').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (erreur) {
    if (estAnnulee(signal, erreur)) return;
    // Page hors limites (ex. après une nouvelle recherche) : retour en page 1.
    if (erreur?.code === 'PGRST103' && etat.page > 1) {
      etat.page = 1;
      chargerPros();
      return;
    }
    console.error('Chargement des professionnels', erreur);
    $('#btn-export').disabled = true;
    $('#pagination').replaceChildren();
    remplacer(grillePros, blocEtat({
      type: 'erreur', titre: 'Impossible de charger les professionnels', texte: messageErreur(erreur),
      action: el('button', { type: 'button', class: 'btn btn--secondaire', onclick: () => chargerPros() }, 'Réessayer'),
    }));
  } finally {
    if (!signal.aborted) {
      grillePros.setAttribute('aria-busy', 'false');
      document.body.classList.remove('recherche-en-cours');
    }
  }
}

// --- Actions -----------------------------------------------------------------------------

function choisirVille(ville) {
  fermerPanneauVilles();
  if (ville?.id === etat.ville?.id && !etat.metier) return;
  etat.ville = ville;
  etat.metier = null;
  etat.categorie = TOUTES;
  etat.filtreMetier = '';
  $('#filtre-metier').value = '';
  etat.page = 1;
  rendreVilles();
  rendreEntete();
  chargerMetiers();
  chargerPros();
}

function choisirMetier(metier) {
  etat.metier = metier;
  etat.page = 1;
  rendreMetiers();
  rendreFil();
  chargerPros({ defiler: Boolean(metier) && window.innerWidth < 900 });
}

function allerPage(page) {
  etat.page = page;
  chargerPros({ defiler: true });
}

const contexteAjout = () => ({ villeId: etat.ville?.id, metierId: etat.metier?.id });

async function exporter() {
  const bouton = $('#btn-export');
  bouton.disabled = true;
  bouton.classList.add('est-en-cours');
  try {
    const lignes = await api.exporterProfessionnels(filtresCourants());
    const nom = ['annuaire', etat.ville && slugifier(etat.ville.nom), etat.metier && slugifier(etat.metier.nom),
      etat.recherche.trim() && slugifier(etat.recherche), new Date().toISOString().slice(0, 10)].filter(Boolean).join('-');
    telecharger(versCsv(lignes), `${nom}.csv`);
    toast(`${pluriel(lignes.length, 'ligne')} exportée${lignes.length > 1 ? 's' : ''}${lignes.length >= api.MAX_EXPORT ? ' (limite atteinte)' : ''}.`);
  } catch (erreur) {
    console.error('Export CSV', erreur);
    toast(messageErreur(erreur), 'erreur');
  } finally {
    bouton.disabled = etat.total === 0;
    bouton.classList.remove('est-en-cours');
  }
}

async function apresAjout(valeurs) {
  invaliderReferentiels();
  etat.surligner = valeurs.email;
  etat.recherche = '';
  $('#recherche-globale').value = '';
  etat.page = 1;
  await chargerVilles();
  const ville = etat.villes.find((v) => v.id === valeurs.ville_id) ?? { id: valeurs.ville_id, nom: '…' };
  etat.ville = ville;
  etat.metier = { id: valeurs.metier_id, nom: '' };
  rendreVilles();
  await chargerMetiers();
  rendreEntete();
  await chargerPros({ defiler: true });
  setTimeout(() => { etat.surligner = null; }, 4000);
}

// --- Panneau villes (mobile) -------------------------------------------------------------

function ouvrirPanneauVilles() {
  document.body.classList.add('villes-ouvertes');
  $('#voile').hidden = false;
  $('#recherche-ville').focus({ preventScroll: true });
}

function fermerPanneauVilles() {
  document.body.classList.remove('villes-ouvertes');
  $('#voile').hidden = true;
}

// --- Configuration ---------------------------------------------------------------------

function afficherConfiguration() {
  const ecran = $('#configuration');
  ecran.hidden = false;
  $('#config-url').focus();
  $('#form-config').addEventListener('submit', (e) => {
    e.preventDefault();
    const url = $('#config-url').value.trim().replace(/\/+$/, '');
    const cle = $('#config-cle').value.trim();
    const erreur = !/^https:\/\/[^\s/]+$/.test(url)
      ? 'L’URL doit ressembler à https://xxxx.supabase.co'
      : cle.length < 20 ? 'La clé anon semble incomplète.' : '';
    $('#config-erreur').textContent = erreur;
    if (erreur) return;
    api.enregistrerConfig(url, cle);
    location.reload();
  });
}

// --- Démarrage ---------------------------------------------------------------------------

function hydraterIcones() {
  document.querySelectorAll('[data-icone]').forEach((n) => n.replaceWith(icone(n.dataset.icone)));
}

function installerEcouteurs() {
  const champ = $('#recherche-globale');
  const lancerRecherche = debounce(() => {
    etat.recherche = champ.value;
    etat.page = 1;
    chargerPros();
  }, DELAI_RECHERCHE_MS);
  champ.addEventListener('input', lancerRecherche);
  $('#form-recherche').addEventListener('submit', (e) => {
    e.preventDefault();
    lancerRecherche.cancel();
    etat.recherche = champ.value;
    etat.page = 1;
    chargerPros({ defiler: true });
  });

  $('#recherche-ville').addEventListener('input', debounce((e) => chargerVilles(e.target.value), DELAI_RECHERCHE_MS));
  $('#filtre-metier').addEventListener('input', (e) => { etat.filtreMetier = e.target.value; rendreMetiers(); });
  $('#btn-export').addEventListener('click', exporter);
  $('#btn-ajouter').addEventListener('click', () => ouvrirModale(contexteAjout()));
  $('#voile').addEventListener('click', fermerPanneauVilles);
  $('#fermer-villes').addEventListener('click', fermerPanneauVilles);

  document.addEventListener('keydown', (e) => {
    const saisie = /input|textarea|select/i.test(document.activeElement?.tagName);
    if (e.key === '/' && !saisie && !$('#modale-ajout').open) {
      e.preventDefault();
      champ.focus();
    }
    if (e.key === 'Escape' && document.body.classList.contains('villes-ouvertes')) fermerPanneauVilles();
  });
  installerModale({ apresAjout });
}

async function demarrer() {
  hydraterIcones();
  const config = api.lireConfig();
  if (!config) {
    afficherConfiguration();
    return;
  }
  api.initialiser(config);
  installerEcouteurs();

  const url = lireUrl();
  etat.recherche = url.q;
  etat.page = url.page;
  $('#recherche-globale').value = url.q;
  rendreEntete();
  await chargerVilles('');
  if (url.villeId) {
    etat.ville = etat.villes.find((v) => v.id === url.villeId) ?? null;
    if (etat.ville && url.metierId) etat.metier = { id: url.metierId, nom: '' };
    rendreVilles();
    rendreEntete();
    await chargerMetiers();
  }
  chargerPros();
}

demarrer();
