// Briques d'interface : création d'éléments sûre (aucun innerHTML avec des
// données), icônes, toasts, squelettes, copie dans le presse-papiers.

const SVG_NS = 'http://www.w3.org/2000/svg';

// Tracés d'icônes (style « outline » 24×24) — constantes, jamais de données.
const ICONES = {
  recherche: 'M21 21l-4.35-4.35M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z',
  plus: 'M12 5v14M5 12h14',
  fermer: 'M18 6 6 18M6 6l12 12',
  telephone:
    'M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z',
  email: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm18 2-10 7L2 6',
  copier: 'M9 9h11v11H9zM5 15H4V4h11v1',
  valide: 'M20 6 9 17l-5-5',
  telecharger: 'M12 3v12m0 0 5-5m-5 5-5-5M4 21h16',
  ville: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6',
  metier: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
  chevron: 'm9 18 6-6-6-6',
  gauche: 'm15 18-6-6 6-6',
  alerte: 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  info: 'M12 16v-4m0-4h.01M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z',
  cle: 'M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4',
  vide: 'M3 7h18M6 7l1 13h10l1-13M9 7V4h6v3M10 11v6M14 11v6',
  filtre: 'M3 5h18l-7 8v6l-4 2v-8z',
  menu: 'M4 6h16M4 12h16M4 18h10',
  adresse: 'M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  lien: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
};

export function icone(nom, classe = 'icone') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', classe);
  svg.setAttribute('aria-hidden', 'true');
  const chemin = document.createElementNS(SVG_NS, 'path');
  chemin.setAttribute('d', ICONES[nom] ?? ICONES.info);
  svg.append(chemin);
  return svg;
}

/**
 * el('a', { class: 'x', href, onclick, dataset: {...}, style: {...} }, enfants…)
 * Les chaînes enfants deviennent des nœuds texte : pas d'injection HTML.
 */
export function el(balise, attributs = {}, ...enfants) {
  const noeud = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (valeur === undefined || valeur === null || valeur === false) continue;
    if (cle.startsWith('on') && typeof valeur === 'function') {
      noeud.addEventListener(cle.slice(2), valeur);
    } else if (cle === 'dataset') {
      Object.assign(noeud.dataset, valeur);
    } else if (cle === 'style' && typeof valeur === 'object') {
      for (const [prop, v] of Object.entries(valeur)) noeud.style.setProperty(prop, v);
    } else if (cle === 'class') {
      noeud.className = valeur;
    } else {
      noeud.setAttribute(cle, valeur === true ? '' : valeur);
    }
  }
  noeud.append(...enfants.flat().filter((e) => e !== null && e !== undefined && e !== false));
  return noeud;
}

export const $ = (selecteur, racine = document) => racine.querySelector(selecteur);

export const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Remplace le contenu d'un conteneur avec un léger fondu enchaîné. */
export function remplacer(conteneur, ...enfants) {
  conteneur.replaceChildren(...enfants.flat());
  conteneur.classList.remove('entree');
  // Force un reflow pour rejouer l'animation d'entrée.
  void conteneur.offsetWidth;
  conteneur.classList.add('entree');
}

// --- Squelettes ----------------------------------------------------------------

export function squelettes(type, nombre) {
  return Array.from({ length: nombre }, (_, i) =>
    el('div', { class: `squelette squelette--${type}`, style: { '--i': i }, 'aria-hidden': 'true' },
      el('span', { class: 'sq sq--rond' }),
      el('span', { class: 'sq sq--ligne' }),
      el('span', { class: 'sq sq--ligne sq--courte' }),
    ),
  );
}

// --- États vides / erreurs -------------------------------------------------------

export function etat({ type = 'vide', titre, texte, action }) {
  return el('div', { class: `etat etat--${type}`, role: type === 'erreur' ? 'alert' : 'status' },
    el('div', { class: 'etat__icone' }, icone(type === 'erreur' ? 'alerte' : type === 'accueil' ? 'ville' : 'vide')),
    el('h3', { class: 'etat__titre' }, titre),
    texte ? el('p', { class: 'etat__texte' }, texte) : null,
    action ?? null,
  );
}

// --- Toasts ------------------------------------------------------------------------

const DUREE_TOAST_MS = 4200;

export function toast(message, type = 'succes') {
  const zone = $('#toasts');
  const noeud = el('div', { class: `toast toast--${type}`, role: type === 'erreur' ? 'alert' : 'status' },
    icone(type === 'erreur' ? 'alerte' : 'valide', 'icone toast__icone'),
    el('span', { class: 'toast__texte' }, message),
    el('span', { class: 'toast__progression', style: { '--duree': `${DUREE_TOAST_MS}ms` } }),
  );
  zone.append(noeud);
  const fermer = () => {
    noeud.classList.add('toast--sortie');
    setTimeout(() => noeud.remove(), mouvementReduit() ? 0 : 320);
  };
  noeud.addEventListener('click', fermer);
  setTimeout(fermer, DUREE_TOAST_MS);
}

// --- Copie --------------------------------------------------------------------------

export async function copierTexte(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    // Repli pour les contextes non sécurisés (http://, iframe restreinte).
    const zone = el('textarea', { class: 'visuellement-cache', readonly: true });
    zone.value = texte;
    document.body.append(zone);
    zone.select();
    const ok = document.execCommand('copy');
    zone.remove();
    return ok;
  }
}

/** Bouton « copier » avec micro-animation icône → coche. */
export function boutonCopier(texte, libelle) {
  const bouton = el('button', { type: 'button', class: 'btn-icone btn-copier', 'aria-label': libelle, title: libelle },
    icone('copier', 'icone icone--copier'),
    icone('valide', 'icone icone--valide'),
  );
  bouton.addEventListener('click', async () => {
    const ok = await copierTexte(texte);
    if (!ok) {
      toast('Copie impossible dans ce navigateur.', 'erreur');
      return;
    }
    bouton.classList.add('est-copie');
    toast(`${texte} copié`, 'succes');
    setTimeout(() => bouton.classList.remove('est-copie'), 1600);
  });
  return bouton;
}

/** Téléchargement d'un fichier généré côté client. */
export function telecharger(contenu, nomFichier, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const lien = el('a', { href: url, download: nomFichier, class: 'visuellement-cache' });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
