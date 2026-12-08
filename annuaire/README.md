# Annuaire Pro — annuaire professionnel Supabase

Application web statique (HTML/CSS/JS en modules ES, **sans build**) connectée à Supabase :

1. **Villes** de plus de 50 000 habitants — recherche instantanée côté serveur, compteur de professionnels par ville.
2. **Corps de métiers** présents dans la ville — filtres par catégorie, filtre texte, compteurs.
3. **Professionnels** paginés (12 / page) — nom, prénom, métier, ville, téléphone (`tel:` + copier), e-mail (`mailto:` + copier).

Plus : recherche globale serveur avec debounce 300 ms (nom, prénom, métier, ville — sans accents, multi-mots), modale « + Ajouter un professionnel » (insert direct + toast + rafraîchissement), export CSV des résultats filtrés, URL partageable (`?ville=3&metier=1&q=dupont&page=2`), skeletons animés, états vides/erreur, responsive, `prefers-reduced-motion`.

## Mise en route

1. Créez un projet sur [supabase.com](https://supabase.com).
2. **SQL Editor** → exécutez `supabase/schema.sql`, puis `supabase/seed.sql` (40 villes, 21 métiers, ~400 fiches fictives). Les deux scripts sont ré-exécutables.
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

> La clé `anon` est publique par conception : la sécurité repose sur les politiques RLS. N'utilisez **jamais** la clé `service_role` côté navigateur.

## Base de données

| Objet | Rôle |
|---|---|
| `villes` | `population >= 50000` (CHECK), code postal à 5 chiffres, colonne générée `recherche` |
| `metiers` | `slug` unique, `categorie`, colonne générée `recherche` |
| `professionnels` | FK `ville_id` / `metier_id`, contrôles de format téléphone/e-mail, e-mail unique (insensible à la casse) |
| `v_villes`, `v_metiers_ville`, `v_professionnels` | vues de lecture avec compteurs (`security_invoker`, donc soumises au RLS) |

**Recherche rapide** : `pg_trgm` + index GIN sur une colonne `recherche` normalisée (minuscules, sans accents). Pour les fiches, elle concatène prénom, nom, métier, ville et code postal ; un trigger la maintient (y compris si une ville ou un métier est renommé). Le front applique la même normalisation et envoie un `.ilike('recherche', '%terme%')` par mot → un seul index sert toute la recherche. Index B-tree sur `ville_id`, `metier_id` et `(ville_id, metier_id, nom, prenom)` pour les filtres et le tri.

**RLS** : lecture publique (`select`) pour `anon` et `authenticated`. **Mode démo** : l'`insert` dans `professionnels` est ouvert à `anon` ; aucune modification ni suppression n'est possible depuis le navigateur. Pour la production, le commentaire de `schema.sql` donne la politique à utiliser à la place (insertion réservée aux utilisateurs authentifiés, plus propriétaire de la fiche).

Données de démo fictives : numéros dans les plages réservées à la fiction par l'ARCEP (`01 99 00 …`, `06 39 98 …`), e-mails en `example.com/org/net`.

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
├── scripts/generer-config.mjs
├── supabase/schema.sql · seed.sql
└── tests/utils.test.mjs  # node --test
```

## Tests

```bash
node --test annuaire/tests/*.test.mjs
```

Le schéma et le seed ont été exécutés sur PostgreSQL 16 (ré-exécution, RLS `anon`, contraintes, triggers). L'interface a été vérifiée dans Chromium contre une API PostgREST simulée avec les données du seed : navigation ville → métier → fiches, pagination, recherche avec debounce, export CSV, ajout et doublon, mobile, mouvement réduit.

## Sécurité

- Les données sont injectées dans le DOM uniquement en nœuds texte : pas d'XSS via les fiches.
- Les termes de recherche sont nettoyés des jokers (`% _ *`) avant le `ilike`.
- Export CSV : séparateur `;` + BOM UTF-8 pour Excel, cellules commençant par `= @ + -` neutralisées (injection de formules).
- Les contraintes SQL valident les données même si le front est contourné.
