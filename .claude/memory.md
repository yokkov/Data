# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.
- 2026-12-04: Reels du compte psycho (@pourquoitufaisca2026) : tous les prochains Reels reprennent le
  style de `reel-procrastination/` (bonhomme bâton blanc, fond noir, accent orange #FF7A1A, gros titres
  Inter Display Black, sous-titres mot par mot, musique lo-fi douce générée (une variante différente par Reel, voir VARIANTS dans reels/audio.py), voix off Google Traduction FR
  accélérée x1.12). **Aucun bruitage sur les transitions/fondus entre scènes** ; les autres bruitages restent.
- 2026-12-04: Composio Instagram : `instagram_ruer-sence` = @le_25_du_mois (ig 29333763639608452),
  `instagram_ozonic-sprang` = @pourquoitufaisca2026 (ig 29039940242352105). Toujours préciser `account`.
- 2026-12-04: Musique des Reels psycho validée : une musique différente par Reel. Style préféré si on
  en ajoute : « piano émotion » (piano doux, un peu mélancolique).

## Série 4 des Reels psycho (22 à 58)
- 26 déc. → 31 janv., un Reel par jour à 18h45 (Paris) sur @pourquoitufaisca2026.
- Scripts : `reels/scripts_serie4a.py` … `scripts_serie4d.py`, raccourcis dans `reels/kit.py`.
- Musique : variantes piano 8 à 28 en boucle (`kit.music_for`).

## Février : « Toi vs ton cerveau » x « Ton cerveau amoureux » (Reels 59 à 86)
- 1er → 28 févr., un Reel par jour à 18h45 (Paris) sur @pourquoitufaisca2026. Spécial Saint-Valentin = 72.
- Scripts : `reels/scripts_fevrier_a.py` (59-67), `_b.py` (68-77), `_c.py` (78-86) ; raccourcis `reels/kit_love.py`.
- Format : scènes dialoguées (`duo` : toi à gauche, petit cerveau rose à droite, bulles), thème `love` (rose/rouge).
- Voix : la même voix Google de janvier pour tous (l'utilisateur a refusé les voix modifiées).
- Musique : boîte à musique, variantes 29 à 56 (une par Reel). La guitare synthétisée a été refusée.
- vidIQ (voix pro / musique IA) : trop peu de crédits (3) pour l'utiliser.
- Vidéos hébergées au commit 3d7c28f9937476570df82a14ea13a024fc155b24 (28 URL vérifiées 200).
- 28 publications programmées (send_later, 18h45 Paris, 1er → 28 févr.) ; la dernière propose de préparer mars.

## Répartition des comptes (8 déc. 2026)
- Cette discussion gère UNIQUEMENT @pourquoitufaisca2026 (psycho). Ne jamais toucher à @le_25_du_mois : c'est l'autre discussion (session_01VvgSrSi8iUDPWYpTiU1A2a).
- Le 8 déc., toutes les publications programmées de @le_25_du_mois ont été désactivées (pas supprimées) à la demande de l'utilisateur.

## Reels psycho courts (11 déc. 2026)
- Stats au 11/12 : ~120 vues/Reel, 5-9 s regardées sur ~45 s, quasi 0 partage, 1 abonné.
- Décision (accord utilisateur) : Reels 07-58 raccourcis à ~20 s avec `reels/raccourcir.py`
  (garde scènes 0, 2, 5 ; voix finale « Envoie ça à quelqu'un qui en a besoin. » ; bouton « 📤 PARTAGE-LE » ;
  ligne de partage ajoutée à legende.txt). Hook visible dès la 1re image (engine.html).
- Si on regénère un Reel avec scripts.py, relancer raccourcir.py ensuite.
- Février (59-86, format dialogue) pas encore raccourci. Refaire le point stats vers le 25/12.
