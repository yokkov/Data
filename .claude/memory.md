# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.
- 2026-12-06: Projet = bot d'alertes d'arbitrage iPhone (eBay + Vinted → Telegram), Python, exécuté par GitHub Actions cron (état anti-doublon via actions/cache). Cotes de revente saisies à la main dans config/cotes.yaml (pas d'API Back Market).
- 2026-12-08: Ajout de `annuaire/` : annuaire professionnel statique (HTML/CSS/JS modules, supabase-js via CDN, sans build) + `supabase/schema.sql`/`seed.sql`. Recherche via colonne `recherche` normalisée + pg_trgm. Tests : `node --test annuaire/tests/*.test.mjs` (job CI `annuaire`).
- 2026-12-11: Avis IA sur les alertes (`bonplan/ia.py`) : SDK officiel `anthropic`, sortie JSON structurée (verdict bon_plan/prudence/arnaque/hors_sujet), facultatif via `ANTHROPIC_API_KEY`. `ANTHROPIC_BASE_URL` + `IA_MODEL` permettent un fournisseur compatible (APInex testé : format Messages accepté, mais Claude bloqué tant que le compte n'est pas rechargé). Un échec IA n'empêche jamais l'envoi.
- 2026-12-15: Économie de tokens Claude Code : les 10 règles ECC (`.claude/rules/ecc/common/`, ~5 000 tokens par message) remplacées par `.claude/rules/projet.md` ; agent `rapid-prototyper` supprimé ; plugins `instagram-agent`, `ui-ux-pro-max`, `astryx` désactivés (ECC gardé) ; lecture de `seed.sql` et `package-lock.json` interdite ; `CLAUDE.md` contient une carte du code.
