# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.
- 2026-12-06: Projet = bot d'alertes d'arbitrage iPhone (eBay + Vinted → Telegram), Python, exécuté par GitHub Actions cron (état anti-doublon via actions/cache). Cotes de revente saisies à la main dans config/cotes.yaml (pas d'API Back Market).
- 2026-12-08: Ajout de `annuaire/` : annuaire professionnel statique (HTML/CSS/JS modules, supabase-js via CDN, sans build) + `supabase/schema.sql`/`seed.sql`. Recherche via colonne `recherche` normalisée + pg_trgm. Tests : `node --test annuaire/tests/*.test.mjs` (job CI `annuaire`).
- 2026-12-11: Avis IA sur les alertes (`bonplan/ia.py`) : SDK officiel `anthropic`, sortie JSON structurée (verdict bon_plan/prudence/arnaque/hors_sujet), facultatif via `ANTHROPIC_API_KEY`. `ANTHROPIC_BASE_URL` + `IA_MODEL` permettent un fournisseur compatible (APInex testé : format Messages accepté, mais Claude bloqué tant que le compte n'est pas rechargé). Un échec IA n'empêche jamais l'envoi.
- 2026-12-20: OmniRoute (passerelle IA) facultatif dans `alertes.yml` : conteneur Docker `diegosouzapw/omniroute:3.8.55` démarré par `scripts/omniroute.sh` (mode headless, port publié sur 127.0.0.1 seulement, base SQLite jetable). Clés fournisseurs via le secret multi-ligne `OMNIROUTE_ENV` (`OMNIROUTE_PROVIDER_ENV_KEYS=true`). Activé par la variable `IA_VIA_OMNIROUTE=true` ; modèle `OMNIROUTE_MODEL` obligatoirement préfixé (`anthropic/...`), un nom nu donne 400. OmniRoute retire `output_config.format` pour tout fournisseur autre que `anthropic`/`claude`. Vercel écarté (serverless, pas de disque persistant).
- 2026-12-21: Plugin treg (`treg@treg`, marketplace superdesigndev/treg) activé au niveau projet : serveur MCP hébergé treg.to, appels d'API payés sur un solde prépayé, connexion au compte treg requise. Auto-hébergement de treg dans le workflow écarté : plateforme multi-comptes lourde, aucun outil Vinted au catalogue, et un scraping lancé depuis le runner reste bloqué (HTTP 403) par Vinted.
