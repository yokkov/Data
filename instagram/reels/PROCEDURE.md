# Procédure du Reel quotidien (@pourquoitufaisca2026)

Suivie chaque matin par la tâche planifiée. Règle absolue : **rien n'est publié sans le « ok » explicite de l'utilisateur.**
Ne jamais toucher au compte @le_25_du_mois.

## 0. Préparation de la machine
```bash
cd /home/user/Data   # ou le dossier du dépôt yokkov/Data
git fetch origin claude/elegant-mccarthy-1n5a9g && git checkout claude/elegant-mccarthy-1n5a9g
fc-list | grep -q "Inter Display" || apt-get install -y fonts-inter
command -v ffmpeg || apt-get install -y ffmpeg
```

## 1. Choisir le sujet
Dans `instagram/reels/planning.md`, prendre la ligne de la date du jour (heure de Paris).
Si elle est déjà `prêt` ou `publié`, prendre la première ligne `à faire` suivante.
Lire `instagram/descriptif-compte.md` (ton, couleurs, voix) et, comme modèle, `instagram/reel-zeigarnik/`.

## 2. Écrire le script
Créer `instagram/reels/AAAA-MM-JJ-sujet/script.json` :
```json
{
  "fichier": "reel-sujet",
  "scenes": [
    {"id": "s1", "image": "img/1.jpg", "voix": "Phrase dite par la voix off.", "html": "<h1>Question d'accroche <em>mot clé</em>&nbsp;?</h1>"},
    {"id": "s2", "image": "img/2.jpg", "voix": "…", "html": "<div class=\"kicker\">Le contexte</div><h2>…</h2><p>…</p>"}
  ]
}
```
- 5 à 7 scènes, environ 35 à 50 s au total. Structure : accroche (question, `h1`) → expérience ou exemple → explication (nom de l'effet, auteur, année) → nuance scientifique si besoin → « c'est pour ça que… » → astuce concrète.
- La carte de fin (logo + « Abonne-toi… ») est ajoutée automatiquement : ne pas l'écrire.
- Style « Choc » : photo plein écran assombrie, grosses capitales Anton au centre, mot clé surligné en jaune (`<em>`). Texte très court : `h1` 6 à 8 mots, `h2` 5 à 8 mots (3 lignes max), un `p` facultatif d'une ligne. Un seul `<em>` par scène, sur 1 à 2 mots. Classes : `kicker`, `h1`, `h2`, `p`, `p.small`.
- La voix off reprend le texte à l'écran en phrases naturelles, tutoiement, une phrase ou deux par scène.
- Rester rigoureux : pas d'affirmation non prouvée ; citer la source du planning.

Créer aussi `legende.md` : accroche, explication en 2 lignes, astuce (✍️), question pour les commentaires (👇), 8 à 10 hashtags dont #psychologie #cerveau #psycho #reels.

## 3. Images (Gemini via Composio, ~0,03 $ l'image)
`GEMINI_GENERATE_IMAGE` avec **uniquement** `prompt` (pas d'aspect_ratio : seuls les réglages par défaut marchent, image carrée).
Style des prompts (photo réaliste, voir `instagram/prompts-images.md`) :
`Candid documentary photograph, photorealistic, not an illustration, not CGI. <scène précise : qui, âge, vêtements, action, expression, lieu, objets du quotidien>. <lumière : warm lamp / candlelight mixed with cool blue evening light>. Shot on a full-frame camera, 35mm lens, f/1.8, shallow depth of field, natural skin texture with pores and slight imperfections, realistic fabric wrinkles, subtle film grain, true-to-life colors, editorial magazine photography. No text, no letters, no logos, no brand names, no watermark.`
Pour un concept abstrait (cerveau, balance…), garder une photo réaliste d'objet réel en studio plutôt qu'une illustration.
La vidéo est verticale : l'image carrée est recadrée au centre (les côtés sont coupés). Ajouter au prompt « main subject centered in the frame, vertical composition, dark moody background » pour que le sujet reste visible et que le texte blanc se lise.
Télécharger chaque URL renvoyée (valable 1 h) avec `curl -sSL -o img/N.jpg "<url>"`. Une image peut resservir pour deux scènes.
Images déjà disponibles et réutilisables : `instagram/biais-cognitifs/img/`, `instagram/procrastination/img/`, `instagram/reel-zeigarnik/img/`.

## 4. Voix off (ElevenLabs via Composio, ~0,08 $ / 1 000 caractères)
Pour chaque scène : `ELEVENLABS_TEXT_TO_SPEECH` avec
`{"voice_id": "JBFqnCBsd6RMkjVDRZzb", "seed": 42, "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}, "text": "<voix de la scène>"}`.
Télécharger le mp3 dans `voix/<id>.mp3` (ex. `voix/s1.mp3`).

## 5. Montage
```bash
cd instagram/outils
node render-layers.js ../reels/AAAA-MM-JJ-sujet
python3 build-reel.py ../reels/AAAA-MM-JJ-sujet
```
Vérifier 2 ou 3 images extraites (`ffmpeg -ss 5 -i reel.mp4 -frames:v 1 f.png`) : texte lisible, rien de coupé.

## 6. Mise en ligne en brouillon
1. `git add` le dossier (le `build/` est ignoré), commit, push sur la branche de travail.
2. URL publique : `https://raw.githubusercontent.com/yokkov/Data/<branche>/instagram/reels/<dossier>/<fichier>.mp4` (vérifier avec `curl -sSI` : HTTP 200).
3. `INSTAGRAM_POST_IG_USER_MEDIA`, compte `instagram_ozonic-sprang`, avec `ig_user_id` "29039940242352105", `media_type` "REELS", `share_to_feed` true, `thumb_offset` 1500, `video_url`, `caption` (texte de legende.md, # écrits normalement).
4. `INSTAGRAM_GET_POST_STATUS` jusqu'à `FINISHED`. Le brouillon reste valable 24 h. **Ne pas publier.**
5. Passer la ligne du planning à `prêt` (commit + push).

## 7. Demander la validation
Envoyer la vidéo à l'utilisateur (SendUserFile, status `proactive`) avec la légende, puis demander :
« Je la publie ce soir à 18 h 30 ? Réponds ok, ou dis-moi ce qu'il faut changer. » Puis terminer le tour.

## 8. Après la réponse
- **ok** avant 18 h 30 : programmer avec `send_later` (at = `AAAA-MM-JJT18:30:00[Europe/Paris]`) le message
  « Publie maintenant le Reel validé : INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH, compte instagram_ozonic-sprang, ig_user_id 29039940242352105, creation_id <id>, max_wait_seconds 120. Puis passe la ligne du planning à publié et donne le lien du post. »
- **ok** après 18 h 30 : demander s'il faut publier tout de suite ou demain à 18 h 30.
- **modification demandée** : corriger, remonter la vidéo, recréer un brouillon, renvoyer pour validation.
- Pas de réponse : ne rien publier.
