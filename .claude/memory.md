# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.
- 2026-12-06: Projet = bot d'alertes d'arbitrage iPhone (eBay + Vinted → Telegram), Python, exécuté par GitHub Actions cron (état anti-doublon via actions/cache). Cotes de revente saisies à la main dans config/cotes.yaml (pas d'API Back Market).
- 2026-12-08: Ajout de `annuaire/` : annuaire professionnel statique (HTML/CSS/JS modules, supabase-js via CDN, sans build) + `supabase/schema.sql`/`seed.sql`. Recherche via colonne `recherche` normalisée + pg_trgm. Tests : `node --test annuaire/tests/*.test.mjs` (job CI `annuaire`).
- 2026-12-11: L'utilisateur travaille dans la téléphonie / réparation (boutique). Ajout de `transfert-express/` : app React/TS/Tailwind « Transfert Express Pro » (migrations de données iOS/Samsung/Xiaomi au comptoir), stockage IndexedDB via interface `TicketRepository` (prête pour Supabase), logique pure dans `src/domain` (Vitest, couverture ≥ 80 %). Job CI `transfert-express`.
