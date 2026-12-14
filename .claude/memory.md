# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.
- 2026-12-06: Projet = bot d'alertes d'arbitrage iPhone (eBay + Vinted → Telegram), Python, exécuté par GitHub Actions cron (état anti-doublon via actions/cache). Cotes de revente saisies à la main dans config/cotes.yaml (pas d'API Back Market).
- 2026-12-08: Ajout de `annuaire/` : annuaire professionnel statique (HTML/CSS/JS modules, supabase-js via CDN, sans build) + `supabase/schema.sql`/`seed.sql`. Recherche via colonne `recherche` normalisée + pg_trgm. Tests : `node --test annuaire/tests/*.test.mjs` (job CI `annuaire`).
- 2026-12-14: Voix off des pubs vidéo (TikTok, pièces iPhone) : utiliser la voix clonée ElevenLabs « Voix Stéphane » (voice_id `QKqxZUmLMx9sXw77kXhp`, compte de l'utilisateur, plan Starter). Réglages validés par l'utilisateur : modèle `eleven_v3`, `language_code` fr, stability 0.5, similarity_boost 0.8, script généré **en une seule prise continue** (pas phrase par phrase), sortie `mp3_44100_128` (192 kbps refusé sur Starter), puis caler les plans et sous-titres sur le minutage de la voix. Appels via `https://api.elevenlabs.io` (la clé est injectée par le proxy de l'environnement ; api.us.elevenlabs.io refuse la clé). Pas de musique sauf demande.
