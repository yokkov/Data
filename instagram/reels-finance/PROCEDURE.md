# Procédure du Reel quotidien finance (@le_25_du_mois)

Règle absolue : **rien n'est publié sans le « ok » explicite de l'utilisateur.**
Ne plus jamais publier sur @pourquoitufaisca2026 (demande de l'utilisateur, 6 décembre 2026).

On suit `instagram/reels/PROCEDURE.md` (mêmes outils, même style « Choc + karaoké »), avec ces différences :

## Méthode rapide (économise les tokens) : `outils-reel/reel.py`

Tout le Reel se décrit dans **un seul fichier `reel.json`** (exemple complet : `2026-12-14-cerveau-achat/reel.json`). Ne pas réécrire de HTML, de build.sh ni de code de vérif à la main.

1. `python3 outils-reel/reel.py nouveau AAAA-MM-JJ-slug` puis remplir `reel.json` (5 scènes : image, mouvement, voix, textes ; légende).
2. `reel.py images <dossier>` puis `reel.py verif <dossier> images` (regarder `verif/images.jpg` : aucun visage).
3. `reel.py clips <dossier>` puis `reel.py verif <dossier> clips` ; refaire une scène avec `reel.py clips <dossier> 3 --strict`.
4. `reel.py voix-code <dossier>` : coller chaque bloc dans COMPOSIO_REMOTE_WORKBENCH (bloc final = lien du zip), puis `reel.py voix-import <dossier> <lien>`.
5. `reel.py montage <dossier>` (fait aussi `verif/final.jpg` et le volume), `reel.py legende <dossier>`, commit + push.
Style graphique : `"style": "b2"` dans reel.json = silhouettes noires brillantes sur fond sombre (choisi le 18/12) ; sans cette clé, le bonhomme blanc historique. Si un plan b2 déforme la tête, utiliser `reel.py clips <dossier> N --fixe` (plan fixe avec zoom lent, sans IA).
6. Après le ok : `reel.py publier <dossier>` donne les arguments exacts d'INSTAGRAM_POST_IG_USER_MEDIA.

## Sujet et dossier
- Sujet du jour : `instagram/reels-finance/planning.md` (date de Paris). **S'il n'y a pas de ligne pour la date du jour, ne rien faire** (rythme d'un jour sur deux à partir du 21 décembre). Si la ligne du jour est déjà « prêt » ou « publié », ne rien refaire.
- Dossier : `instagram/reels-finance/AAAA-MM-JJ-sujet/`.
- `script.json` contient **`"compte": "finance"`** : pseudo @le_25_du_mois, couleur or, logo et voix de fin du compte finance (`instagram/outils/comptes.json`).

## Ton
- Tutoiement, sans jargon, concret. Toujours une astuce applicable tout de suite.
- Chiffres sourcés (étude, année) et prudents. Pas de conseil d'investissement personnalisé, aucune promesse de rendement.

## Images (Runway nano-banana-2.1, 9:16, 1K)
- Compte « faceless » : **pas de visage reconnaissable**. Des mains, des objets, des scènes de dos ou floues (carte bancaire, ticket de caisse, panier, téléphone, porte-monnaie, étiquettes de prix).
- Ambiance chaude, vert foncé et or quand c'est possible. Même gabarit de prompt photo réaliste que la procédure psycho.

## Légende (`legende.md`)
Accroche, explication en 2 lignes, astuce (✍️), question (👇), « 📌 Enregistre ce Reel », puis si utile « Contenu éducatif, pas un conseil financier personnalisé. »
8 à 10 hashtags parmi : #argent #budget #epargne #financespersonnelles #educationfinanciere #consommation #psychologie #astuce #reels.

## Publication (après le « ok »)
Composio, compte **`instagram_javer-tall` (reconnecté le 02/01/2027 ; l'ancien `instagram_ruer-sence` est invalidé par Facebook)** (ig_user_id **29333763639608452**). Passer `account` explicitement dans chaque appel.
Avant de publier, vérifier avec `INSTAGRAM_GET_USER_INFO` (ou équivalent) que le compte est bien @le_25_du_mois.
REELS, share_to_feed true, thumb_offset 1500, puis PUBLISH (max_wait_seconds 120), puis lien du post.
Heure par défaut : 20 h 30 (Paris), avec send_later.


## Hashtags
Varier les hashtags à chaque publication : ne jamais reprendre le même lot que les Reels précédents (voir `grep '^#' */legende.md`). Garder seulement `#le25dumois` en tag de marque, et choisir 8 autres tags liés au sujet du jour.
