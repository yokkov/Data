# FixLab — tutoriels de réparation de téléphones

Site statique de tutoriels pas à pas pour réparer son smartphone : écran, batterie, port de charge, caméra, son.

## Fonctionnalités

- **Tutoriels illustrés** : étapes numérotées, schémas SVG, alertes de sécurité, astuces, vis à retirer par étape.
- **Progression sauvegardée** dans le navigateur (cochez les étapes, reprenez plus tard).
- **Mode atelier** : une étape par écran, gros texte, navigation clavier (← →, Échap) ou swipe.
- **Recherche instantanée** (Ctrl K ou `/`) propulsée par [Pagefind](https://pagefind.app), avec repli local en dev.
- **Filtres** par marque, panne, difficulté, tri — synchronisés avec l'URL.
- **Assistant de diagnostic** : quelques questions → la bonne réparation.
- Thème sombre « atelier » / clair, responsive, accessible, SEO (`schema.org/HowTo`, sitemap).

## Démarrer

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # site statique dans dist/ + index de recherche
npm run preview
```

## Tests

```bash
npm test               # tests unitaires (Vitest)
npm run test:coverage  # couverture (seuil 80 %)
npm run check          # vérification TypeScript / Astro
npm run build && npm run test:e2e   # tests E2E (Playwright)
```

Si Chromium est déjà installé ailleurs : `PW_CHROMIUM_PATH=/chemin/vers/chrome npm run test:e2e`.

## Ajouter un tutoriel

Créez `src/content/tutorials/<appareil>/<panne>.mdx` :

```mdx
---
title: Remplacer la batterie
summary: Une ou deux phrases (20 à 220 caractères).
device: iphone-13          # id de src/content/devices.json, ou null si universel
category: batterie         # ecran | batterie | connecteur-charge | camera | haut-parleur | vitre-arriere
difficulty: 3              # 1 (très facile) à 5 (expert)
durationMinutes: 60
cost: { min: 25, max: 60 }
tools: [tournevis-precision, ventouse]   # ids de src/content/tools.json
parts:
  - { name: "Batterie", note: "facultatif" }
warnings:
  - "Toujours entre guillemets (les « : » cassent le YAML sinon)."
updated: 2026-11-18
featured: false
---

<Step n={1} title="Titre de l'étape" figure="heat" caption="Légende" screws={[{ count: 2, type: "P2", length: "6,8 mm" }]}>
Texte en **Markdown**.

<Warning>Attention…</Warning>
<Tip>Astuce…</Tip>
</Step>
```

Composants disponibles : `Step`, `Warning`, `Danger`, `Tip`, `Note`, `Figure`.
Schémas (`figure=`) : `power`, `heat`, `suction`, `slice`, `book`, `screws`, `connector`, `battery`, `port`, `camera`, `speaker`, `reassemble`.
Le frontmatter est validé au build (Zod) : une faute bloque la compilation avec un message clair.

## Déploiement

Sortie 100 % statique (`dist/`) : Netlify, Vercel, Cloudflare Pages ou GitHub Pages.
Définissez `SITE_URL` (ex. `https://fixlab.fr`) pour le sitemap, `robots.txt` et les URL canoniques.

## Stack

Astro 7 · MDX · Tailwind CSS 4 · Pagefind · Vitest · Playwright.

> ⚠️ Les tutoriels fournis sont des exemples rédigés avec prudence : faites-les relire par un réparateur avant publication (notamment les longueurs de vis et les étapes spécifiques à chaque modèle).
