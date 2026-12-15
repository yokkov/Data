# Data

Bot « bons plans iPhone » : scanne eBay (Browse API) et Vinted, note les annonces /10 selon la marge vs `config/cotes.yaml`, avis IA facultatif, alertes Telegram. Python 3.13 (`requests`, `PyYAML`, `anthropic`). Lancé toutes les 15 min par `.github/workflows/alertes.yml`, qui publie ensuite le tableau de bord `tableau/` sur GitHub Pages (`/bonplans/`) à partir du journal `annonces.json`.

## Carte du code
- `bonplan/main.py` : orchestration (sources → scoring → IA → Telegram → journal).
- `bonplan/sources/{ebay,vinted}.py` : collecte ; `base.py` = interface commune.
- `bonplan/scoring.py` (note, signaux d'alerte), `catalog.py` (détection du modèle), `config.py` (variables d'env).
- `bonplan/ia.py` : avis Claude (JSON structuré) ; `formatter.py` + `telegram.py` : message ; `state.py` : anti-doublon ; `journal.py` : `annonces.json`.
- `tests/` : pytest, un fichier par module, fixtures dans `conftest.py`.
- `tableau/` : React + Astryx (`src/Dashboard/page.tsx`, `src/annonces.ts`).
- `annuaire/` : projet séparé (annuaire pro statique + Supabase). Ne pas lire `annuaire/supabase/seed.sql` (2,4 Mo).

## Commandes
- Bot : `python -m pytest --cov` (couverture ≥ 80 %).
- Tableau : `cd tableau && node --test tests/*.test.ts && npm run build`.
- Annuaire : `node --test annuaire/tests/*.test.mjs` et `python -m pytest annuaire/tests`.

## Façon de travailler
- Toujours répondre en français, de façon concise : pas de récapitulatif ni de liste de fichiers modifiés sauf demande.
- Lire seulement les fichiers utiles à la tâche (la carte ci-dessus suffit pour s'orienter) ; pas de sous-agent sauf demande explicite.
- Règles de code : `.claude/rules/projet.md`. Notes durables : `.claude/memory.md`.
- Plugins `astryx` et `ui-ux-pro-max` désactivés par défaut (`.claude/settings.json`) : les réactiver seulement pour travailler sur `tableau/`.
