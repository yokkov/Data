# Modèle de pub réparation (Remotion)

Vidéo verticale 1080×1920, 60 i/s. Une pub = un fichier `pub.json` (textes, minutage, photos) ; les animations sont communes.

## Scènes disponibles (`src/types.ts`)

| type | rôle |
|---|---|
| `panne` | accroche : téléphone bloqué à 1 % |
| `stop` | « attends » avec téléphone barré |
| `tests` | étapes numérotées (`cable`, `chargeur`, `poussiere`) puis échec |
| `piece` | trois vraies photos, zoom et cercle sur `focus` (0 à 1) de la troisième |
| `repare` | la charge remonte à 100 % |
| `cta` | « Envoie-moi un message », bulles et ville |

## Utilisation

1. `npm install`
2. Déposer voix mixée et photos dans `public/` (jamais versionnées : dépôt public).
3. Écrire `contenu.json` (voir `src/exemple.json`, sans `subs`), puis :
   `python3 scripts/sous_titres.py script.txt words.json contenu.json pub.json`
   (`words.json` : liste `{w, s, e}` issue de Whisper.)
4. `npm run render -- --props=pub.json`

Règles : aucun prix, aucune garantie, aucun logo de marque, pas de musique.
