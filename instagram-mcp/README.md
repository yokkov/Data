# instagram-mcp

Serveur MCP qui permet à Claude de gérer ton compte Instagram professionnel avec l'**API officielle d'Instagram** (Instagram API with Instagram Login). Il n'utilise ni scraping ni mot de passe : ton compte ne risque pas d'être bloqué pour automatisation non autorisée.

## Ce que Claude peut faire

| Outil | Action | Écrit sur le compte ? |
|---|---|---|
| `get_profile` | Nom, abonnés, abonnements, nombre de posts | non |
| `list_media` / `get_media` | Lister les posts et voir leur détail | non |
| `get_media_insights` | Vues, portée, likes, partages, enregistrements d'un post | non |
| `get_account_insights` | Statistiques du compte sur une période | non |
| `get_publishing_limit` | Quota de publications via l'API (24 h glissantes) | non |
| `publish_image` | Publier une image | **oui** |
| `publish_carousel` | Publier un carrousel (2 à 10 éléments) | **oui** |
| `publish_reel` | Publier un Reel (attend la fin du traitement vidéo) | **oui** |
| `list_comments` | Lire les commentaires et leurs réponses | non |
| `reply_to_comment` | Répondre à un commentaire | **oui** |
| `hide_comment` | Masquer ou réafficher un commentaire | **oui** |
| `delete_comment` | Supprimer un commentaire (irréversible) | **oui** |

La description des outils de publication demande à Claude de te montrer le contenu et d'attendre ta confirmation avant de publier. Ton client MCP te demandera aussi l'autorisation à chaque appel, sauf si tu la désactives.

**Ce que l'API officielle ne permet pas** : publier des stories avec stickers, envoyer des DM sans que la personne t'ait écrit d'abord, suivre ou liker d'autres comptes, modifier la bio. Ces limites viennent de Meta, pas du serveur.

## 1. Prérequis Instagram

1. Le compte doit être **professionnel** (Créateur ou Entreprise) : *Paramètres → Type de compte et outils*.
2. Crée une app sur <https://developers.facebook.com/apps> (type « Entreprise »), puis ajoute le produit **Instagram → API setup with Instagram login**.
3. Dans *Roles*, ajoute ton compte Instagram comme **testeur**, puis accepte l'invitation dans l'appli Instagram (*Paramètres → Apps et sites web*). Tant que l'app est en mode développement, ça suffit pour ton propre compte : pas besoin de validation par Meta.
4. Autorisations nécessaires :
   - `instagram_business_basic`
   - `instagram_business_content_publish`
   - `instagram_business_manage_comments`
   - `instagram_business_manage_insights`
5. Génère un **jeton longue durée** depuis la page *API setup* de l'app (bouton « Generate token » à côté de ton compte). Il est valable **60 jours**. Pour le prolonger avant expiration, appelle :
   ```
   GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<JETON>
   ```

> ⚠️ Le jeton donne le contrôle de ton compte. Ne le colle jamais dans une conversation, ne le committe jamais (`.env` est ignoré par git), et régénère-le s'il a fuité.

## 2. Installation

```bash
cd instagram-mcp
npm install
npm run build
npm test          # 26 tests, couverture des lignes à 100 %
```

## 3. Brancher le serveur

**Claude Code** :
```bash
claude mcp add instagram --env IG_ACCESS_TOKEN=<ton_jeton> -- node /chemin/vers/instagram-mcp/dist/index.js
```

**Claude Desktop** (`claude_desktop_config.json`) :
```json
{
  "mcpServers": {
    "instagram": {
      "command": "node",
      "args": ["/chemin/vers/instagram-mcp/dist/index.js"],
      "env": { "IG_ACCESS_TOKEN": "ton_jeton" }
    }
  }
}
```

Variables optionnelles :

| Variable | Rôle | Défaut |
|---|---|---|
| `IG_USER_ID` | Identifiant du compte (sinon lu via `/me`) | — |
| `IG_API_VERSION` | Version de l'API Graph | `v23.0` |

Si Meta renvoie une erreur de version obsolète, mets `IG_API_VERSION` à la version indiquée dans le [changelog de l'API Graph](https://developers.facebook.com/docs/graph-api/changelog).

## 4. Héberger les images

L'API ne reçoit pas de fichiers : elle télécharge les médias depuis une **URL https publique**. Les images doivent être en **JPEG**, et les Reels en MP4 (H.264, AAC).

- Les visuels de la page sont exportés en JPEG dans `instagram-ebook-finances/instagram/visuels/jpg/`.
- Pour obtenir une URL publique, tu peux les déposer sur un hébergement d'images, un bucket (Cloudflare R2, S3), GitHub Pages, ou un lien Google Drive public et direct.

Exemple à dire à Claude :
> Publie le carrousel 50/30/20 avec ces 5 URL et la légende du post n° 1 du guide. Montre-moi la légende avant.

## 5. Exemples de demandes

- « Quels sont mes 10 derniers posts, et lequel a le plus de partages ? »
- « Résume les statistiques du compte sur les 7 derniers jours. »
- « Lis les commentaires de mon dernier post et propose des réponses ; je valide avant envoi. »
- « Masque les commentaires de spam sous mon dernier Reel. »
- « Combien de publications me reste-t-il aujourd'hui via l'API ? »

## Architecture

```
src/
  config.ts        lecture et validation des variables d'environnement
  graph-client.ts  client HTTP (jeton en en-tête Bearer, masqué dans les erreurs)
  instagram.ts     logique métier : conteneurs, attente du traitement, publication
  server.ts        déclaration des 13 outils MCP (validation des entrées avec zod)
  index.ts         point d'entrée stdio
tests/             vitest : config, client, service, serveur MCP en mémoire
```
