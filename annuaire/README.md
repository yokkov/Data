# Annuaire Pro — annuaire professionnel Supabase

Application web statique (HTML/CSS/JS en modules ES, **sans build**) connectée à Supabase, alimentée par des **données publiques réelles** de [data.gouv.fr](https://www.data.gouv.fr) :

1. **Villes** de plus de 50 000 habitants — recherche instantanée côté serveur, compteur de professionnels par ville.
2. **Corps de métiers** présents dans la ville — filtres par catégorie, filtre texte, compteurs.
3. **Professionnels** paginés (12 / page) — entreprise, nom et prénom du dirigeant, métier, ville, adresse, SIRET (lien vers la fiche officielle annuaire-entreprises.data.gouv.fr), téléphone (`tel:` + copier) et e-mail (`mailto:` + copier) lorsqu'ils sont connus.

Plus : recherche globale serveur avec debounce 300 ms (nom, prénom, métier, ville — sans accents, multi-mots), modale « + Ajouter un professionnel » (insert direct + toast + rafraîchissement), export CSV des résultats filtrés, URL partageable (`?ville=3&metier=1&q=dupont&page=2`), skeletons animés, états vides/erreur, responsive, `prefers-reduced-motion`.

## Mise en route

1. Créez un projet sur [supabase.com](https://supabase.com).
2. **SQL Editor** → exécutez `supabase/schema.sql`, puis `supabase/seed.sql` (villes ≥ 50 000 hab., 25 métiers, entreprises réelles). Les deux scripts sont ré-exécutables ; sur une base installée avec l'ancienne démo, ils migrent le schéma et retirent les fiches fictives.
3. **Project Settings → API** : copiez l'URL et la clé `anon` (ou *publishable*), puis au choix :
   - renseignez `js/config.js` ;
   - ou, au déploiement, générez-le depuis l'environnement :
     `SUPABASE_URL=… SUPABASE_ANON_KEY=… node scripts/generer-config.mjs` ;
   - ou collez-les dans l'écran d'accueil (stockées dans le `localStorage` du navigateur).
4. Servez le dossier en HTTP (les modules ES ne fonctionnent pas en `file://`) :
   ```bash
   cd annuaire && python3 -m http.server 8000   # → http://localhost:8000
   ```
   Déploiement possible tel quel sur Netlify, Vercel, GitHub Pages, Cloudflare Pages…

   **GitHub Pages** : le workflow `.github/workflows/pages.yml` publie `index.html`, `css/` et `js/` à chaque push sur `main` qui les modifie (ou à la main, onglet *Actions → pages → Run workflow*). À activer une fois : *Settings → Pages → Source : GitHub Actions*. Adresse : `https://<utilisateur>.github.io/<dépôt>/`.

> La clé `anon` est publique par conception : la sécurité repose sur les politiques RLS. N'utilisez **jamais** la clé `service_role` côté navigateur.

## Base de données

| Objet | Rôle |
|---|---|
| `villes` | `population >= 50000` (CHECK), code postal à 5 chiffres, colonne générée `recherche` |
| `metiers` | `slug` unique, `categorie`, colonne générée `recherche` |
| `professionnels` | FK `ville_id` / `metier_id`, SIRET unique, `source` (`sirene` ou `manuel`), téléphone/e-mail facultatifs mais contrôlés, e-mail unique (insensible à la casse) |
| `v_villes`, `v_metiers_ville`, `v_professionnels` | vues de lecture avec compteurs (`security_invoker`, donc soumises au RLS) |

**Recherche rapide** : `pg_trgm` + index GIN sur une colonne `recherche` normalisée (minuscules, sans accents). Pour les fiches, elle concatène prénom, nom, métier, ville et code postal ; un trigger la maintient (y compris si une ville ou un métier est renommé). Le front applique la même normalisation et envoie un `.ilike('recherche', '%terme%')` par mot → un seul index sert toute la recherche. Index B-tree sur `ville_id`, `metier_id` et `(ville_id, metier_id, nom, prenom)` pour les filtres et le tri.

**RLS** : lecture publique (`select`) pour `anon` et `authenticated`. **Mode démo** : l'`insert` dans `professionnels` est ouvert à `anon` pour des fiches `source = 'manuel'` sans SIRET (impossible de se faire passer pour une fiche SIRENE) ; aucune modification ni suppression n'est possible depuis le navigateur. Pour la production, le commentaire de `schema.sql` donne la politique à utiliser à la place (insertion réservée aux utilisateurs authentifiés, plus propriétaire de la fiche).

## Données publiques (data.gouv.fr)

| Donnée | Source | Licence |
|---|---|---|
| Communes ≥ 50 000 hab., codes INSEE et postaux, départements, populations | INSEE, via le paquet officiel Etalab [`@etalab/decoupage-administratif`](https://github.com/etalab/decoupage-administratif) (mêmes données que geo.api.gouv.fr) | Licence Ouverte 2.0 |
| Entreprises : dénomination / enseigne, dirigeant, adresse, SIRET, activité (NAF) | Base SIRENE + RNE via l'[API Recherche d'entreprises](https://recherche-entreprises.api.gouv.fr) | Licence Ouverte 2.0 |

Chaque métier est associé à un ou plusieurs **codes NAF** (`metiers.codes_naf`), par exemple Plombier → 43.22A, Coiffeur → 96.02A, Expert-comptable → 69.20Z. Seuls les établissements **actifs** situés dans la commune sont importés (à Paris, Lyon et Marseille, par arrondissement).

**Ce que les données publiques ne contiennent pas** : le téléphone et l'e-mail des entreprises. Les fiches importées affichent « Coordonnées non publiques » et un lien vers la fiche officielle ; les fiches ajoutées via le formulaire portent, elles, téléphone et e-mail.

**Respect des choix de diffusion (RGPD)** : sont exclues les entreprises en diffusion partielle (`statut_diffusion` ≠ `O`) et celles qui se sont **opposées à la réutilisation commerciale** de leurs données (`opposition_diffusion_commerciale`). Seuls le nom et le premier prénom du dirigeant sont conservés (aucune date de naissance). Si vous publiez l'annuaire, prévoyez un moyen de demander le retrait d'une fiche et mettez les données à jour régulièrement.

### Régénérer `seed.sql`

```bash
pip install requests
# 1. Référentiel des villes (à chaque nouveau millésime INSEE)
npm pack @etalab/decoupage-administratif && tar xzf etalab-decoupage-administratif-*.tgz
python annuaire/scripts/importer_sirene.py villes package/data      # → supabase/villes.json
# 2. Entreprises (≈ 3 400 requêtes, ~30 min ; cache dans annuaire/.cache-sirene, relançable)
python annuaire/scripts/importer_sirene.py seed --par-metier 5        # → supabase/seed.sql
```

La collecte lit jusqu'à 4 pages de 25 résultats par couple ville/métier pour atteindre 5 fiches diffusables (16 398 fiches sur 16 750 possibles). Le seed est ré-exécutable : il met à jour les fiches existantes et retire, en dernier, les fiches SIRENE d'une collecte précédente qui ne sont plus retenues ; les fiches ajoutées depuis l'app (`source = 'manuel'`) ne sont jamais touchées.

Limite connue : pour Ajaccio (code INSEE corse `2A004`), l'API renvoie 0 résultat au filtre par commune ; la ville apparaît donc sans fiche.

`--par-metier N` (1 à 12) fixe le nombre de fiches par ville et par métier ; `--villes N` limite aux N villes les plus peuplées (essais rapides). Supprimez `annuaire/.cache-sirene/` pour forcer une mise à jour.

## Structure

```
annuaire/
├── index.html            # structure, modale, écran de configuration
├── css/styles.css        # thème, animations (cubic-bezier), responsive, reduced-motion
├── js/
│   ├── config.js         # SUPABASE_URL / SUPABASE_ANON_KEY
│   ├── api.js            # accès Supabase (repository) : villes, métiers, pros, export, insert
│   ├── app.js            # état, URL, rendu des 3 niveaux, recherche, pagination, export
│   ├── modale-ajout.js   # formulaire d'ajout + validation + insert
│   ├── ui.js             # création DOM sûre (pas d'innerHTML), toasts, skeletons, copie
│   └── utils.js          # fonctions pures (normalisation, CSV, validation, pagination)
├── scripts/
│   ├── generer-config.mjs   # js/config.js depuis les variables d'environnement
│   └── importer_sirene.py   # villes INSEE + entreprises SIRENE → supabase/seed.sql
├── supabase/schema.sql · seed.sql · villes.json
└── tests/
    ├── utils.test.mjs          # node --test
    └── test_importer_sirene.py # pytest
```

## Tests

```bash
node --test annuaire/tests/*.test.mjs
python -m pytest annuaire/tests
```

Le schéma et le seed ont été exécutés sur PostgreSQL 16 (base neuve, migration depuis la première version, ré-exécution, RLS `anon`, contraintes, triggers). L'interface a été vérifiée dans Chromium contre une API PostgREST simulée avec les données du seed : navigation ville → métier → fiches, pagination, recherche avec debounce, export CSV, ajout et doublon, mobile, mouvement réduit.

## Sécurité

- Les données sont injectées dans le DOM uniquement en nœuds texte : pas d'XSS via les fiches.
- Les termes de recherche sont nettoyés des jokers (`% _ *`) avant le `ilike`.
- Export CSV : séparateur `;` + BOM UTF-8 pour Excel, cellules commençant par `= @ + -` neutralisées (injection de formules).
- Les contraintes SQL valident les données même si le front est contourné.
