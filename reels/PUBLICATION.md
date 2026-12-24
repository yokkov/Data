# Publier un Reel psycho programmé

Compte : @pourquoitufaisca2026 uniquement. Composio, `session_id "list"`, account `instagram_ozonic-sprang`, ig_user_id `29039940242352105`.

1. **Validation.** Publier seulement si l'utilisateur a validé la nouvelle version de ce Reel dans la conversation. Sinon ne rien publier, lui renvoyer la vidéo et demander son accord.
2. **Déjà en ligne ?** Regarder avec `INSTAGRAM_GET_IG_USER_MEDIA` (fields `id,permalink,caption,timestamp`) que le Reel n'est pas déjà publié.
3. **Version.** `git fetch origin claude/vigilant-knuth-xg2w0i`, puis `SHA=$(git log -1 --format=%H FETCH_HEAD -- reels/<dossier>)`. Le `reel.json` doit contenir `"musique"` et `"nofx": true`, sinon ne pas publier et prévenir.
4. **Fichiers.** Base : `https://raw.githubusercontent.com/yokkov/Data/<SHA>/reels/<dossier>/`. Vérifier avec curl que `sortie/reel.mp4` et `legende.txt` répondent 200.
5. **Création.** `INSTAGRAM_POST_IG_USER_MEDIA` : media_type `REELS`, video_url = base + `sortie/reel.mp4`, share_to_feed true, thumb_offset 1500, caption = texte exact de `legende.txt`.
6. **Publication.** `INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH` : creation_id, max_wait_seconds 45. Si IN_PROGRESS, relancer avec le même creation_id. Si l'appel expire, refaire l'étape 2 avant tout nouvel essai.
7. **Lien.** `INSTAGRAM_GET_IG_MEDIA` (fields `permalink`), puis envoyer le lien à l'utilisateur en français.

En cas d'erreur : ne pas publier et expliquer simplement le problème.

## Reels validés par l'utilisateur (nouvelle version)

- 23 décembre 2026 : 18, 19
- 24 décembre 2026 : 20, 21, 22, 23, 24, 27, 28
