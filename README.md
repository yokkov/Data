# Bons plans iPhone → Telegram

Chaque alerte affiche la **photo de l'annonce** au-dessus du texte.

Bot qui scanne **eBay** et **Vinted** plusieurs fois par heure, repère les iPhone 13 à 17 Pro Max vendus sous leur cote de revente, et t'envoie une alerte notée /10 sur Telegram :

```
🟢 ALERTE ARBITRAGE | iPhone 14 Pro 128 Go — 7/10
🏷️ Source : Vinted
💰 Prix affiché : 310 € (326,20 € avec protection)
📈 Cote revente : 465 €
💶 Marge nette estimée : +138,80 € (Excellent)
🔋 Si batterie à changer : +63,80 €
⭐ Fiabilité : 44 avis, 5★
💬 Message d'approche (copier-coller) : …
🔗 Voir l'annonce
```

| Couleur | Signification |
|---|---|
| 🟢 Excellent | marge ≥ 100 € |
| 🟡 Bon | marge ≥ 60 € |
| 🟠 Correct | marge ≥ 30 €, à négocier |
| ⚫ iCloud / Blacklist | iCloud verrouillé, blacklisté ou pour pièces, moins cher que la cote (envoyé avec 🔒 ; `SEND_BLOCKED=false` pour les masquer) |

Marge = cote de revente − (prix + port + protection acheteur Vinted 0,70 € + 5 %). Les marges sont **estimées, non garanties** : vérifie toujours l'annonce.

## Mise en route (10 minutes)

### 1. Créer ton bot Telegram
1. Dans Telegram, ouvre **@BotFather** → `/newbot` → choisis un nom. Il te donne un **token** (`123456:ABC…`).
2. Envoie un message quelconque à ton nouveau bot (ou ajoute-le comme admin de ton canal).
3. Récupère ton **chat ID** : ouvre `https://api.telegram.org/bot<TOKEN>/getUpdates` dans ton navigateur et lis `"chat":{"id": …}`. Pour publier dans un canal, mets `@nom_du_canal` et ajoute ton bot comme **administrateur** du canal (droit « Publier des messages »).

### 2. (Recommandé) Clés eBay
Crée un compte sur [developer.ebay.com](https://developer.ebay.com), puis une clé **Production** : tu obtiens un *App ID (Client ID)* et un *Cert ID (Client Secret)*. Sans ces clés, seul Vinted est scanné.

### 3. Ajouter les secrets sur GitHub
Repo → **Settings → Secrets and variables → Actions → New repository secret** :

| Secret | Valeur |
|---|---|
| `TELEGRAM_BOT_TOKEN` | token de @BotFather |
| `TELEGRAM_CHAT_ID` | ton chat ID ou `@canal` |
| `EBAY_CLIENT_ID` | App ID eBay (optionnel) |
| `EBAY_CLIENT_SECRET` | Cert ID eBay (optionnel) |
| `VINTED_PROXY_URL` | proxy résidentiel `http://user:mdp@hote:port` (optionnel, voir ci-dessous) |
| `ANTHROPIC_API_KEY` | clé API Claude pour l'avis IA (optionnel, voir ci-dessous) |

Réglages facultatifs dans l'onglet **Variables** : `MARGE_MIN`, `MARGE_BON`, `MARGE_EXCELLENT`, `MAX_ALERTS_PER_RUN` (10 par défaut), `ENABLE_VINTED`, `SEND_BLOCKED`.

### Avis IA (optionnel)
Avec le secret `ANTHROPIC_API_KEY`, chaque alerte retenue est relue par Claude avant l'envoi. L'alerte gagne une ligne **🤖 Avis IA** (✅ bon plan, ⚠️ prudence, 🚩 arnaque probable) et, si besoin, les points **À vérifier**. Une annonce jugée hors sujet (coque, boîte vide, échange…) n'est pas envoyée. Si l'IA ne répond pas, l'alerte part quand même, sans l'avis.

- Clé officielle : [platform.claude.com](https://platform.claude.com), modèle `claude-opus-5-5` par défaut.
- Autre fournisseur compatible avec l'API Anthropic : ajoute les **variables** `ANTHROPIC_BASE_URL` (ex. `https://apinex.bond`) et `IA_MODEL` (nom du modèle chez ce fournisseur, ex. `claude-opus-5.5`).

Seules les alertes réellement envoyées sont analysées (au plus `MAX_ALERTS_PER_RUN` appels par passage).

#### Via OmniRoute (facultatif)
[OmniRoute](https://github.com/diegosouzapw/OmniRoute) est une passerelle IA qui accepte plusieurs fournisseurs (Anthropic, Groq, OpenRouter…). Le workflow peut le démarrer dans un conteneur Docker, le temps de chaque passage (`scripts/omniroute.sh`, image `diegosouzapw/omniroute:3.8.55`, sans tableau de bord, joignable uniquement depuis le runner).

1. Secret `OMNIROUTE_ENV` : une ligne `NOM=valeur` par clé de fournisseur, nommée d'après l'identifiant OmniRoute du fournisseur (ex. `ANTHROPIC_API_KEY=sk-ant-…`, `GROQ_API_KEY=gsk_…`).
2. Variable `IA_VIA_OMNIROUTE` = `true`.
3. Variable `OMNIROUTE_MODEL` : modèle préfixé par son fournisseur (`anthropic/claude-opus-5-5` par défaut, ex. `groq/…`). Un nom sans préfixe est refusé par OmniRoute.

Pour un essai ponctuel : **Actions → Alertes bons plans iPhone → Run workflow**, cocher « Test sans envoi » et « Faire passer l'avis IA par OmniRoute ».

Si OmniRoute ne démarre pas, le passage continue avec la config IA directe (`ANTHROPIC_API_KEY`…). Limite : la sortie JSON structurée n'est transmise qu'aux fournisseurs Anthropic officiels (`anthropic/…`) ; les autres modèles doivent répondre en JSON d'eux-mêmes, sinon l'alerte part sans avis.

### 4. Lancer
Onglet **Actions → Alertes bons plans iPhone → Run workflow**. Coche *dry_run* pour un premier test sans envoi (les alertes s'affichent dans les logs). Ensuite le scan tourne tout seul toutes les 15 minutes.

## Tableau de bord
Après chaque passage, le bot publie sur GitHub Pages un tableau de bord des bons plans trouvés ces 48 dernières heures (prix, cote, marge, note, alertes envoyées), avec des filtres par source et par note : `https://<utilisateur>.github.io/<dépôt>/bonplans/`.

À activer une fois : **Settings → Pages → Source : GitHub Actions**. Le site est public (comme le dépôt) : il montre les annonces, jamais tes secrets.

La page est dans [`tableau/`](tableau/) (React + design system [Astryx](https://github.com/meta/astryx)) et lit `annonces.json`, le journal écrit par `bonplan/journal.py`. Le workflow `alertes.yml` construit le site avec `scripts/construire-site.sh`, puis le publie.

```bash
cd tableau && npm ci
node --test tests/*.test.ts     # tests des données
npm run dev                     # aperçu local (copie un annonces.json dans public/ pour avoir des données)
```

## Mettre à jour les cotes
Back Market n'a pas d'API publique : les cotes sont dans [`config/cotes.yaml`](config/cotes.yaml). **Les valeurs livrées sont indicatives**, mets-les à jour avec les prix « très bon état » actuels. Un modèle absent du fichier n'est pas recherché.

## Limites connues
- **Vinted** n'a pas d'API officielle : le bot utilise l'endpoint interne du site, qui peut changer ou bloquer les serveurs GitHub (HTTP 403). Ses conditions d'utilisation encadrent l'extraction automatisée : à utiliser pour ton usage perso, à fréquence raisonnable. Vinted bloque les serveurs de GitHub (HTTP 403) : pour le scanner, ajoute le secret `VINTED_PROXY_URL` avec l'adresse d'un proxy **résidentiel** (service payant, quelques € par mois). Sans proxy, eBay continue de fonctionner.
- Les planifications GitHub Actions peuvent avoir quelques minutes de retard aux heures chargées.
- La détection (modèle, capacité, iCloud, batterie) se base sur le titre et la description : une annonce mal rédigée peut être mal notée.

## Développement
```bash
pip install -r requirements-dev.txt
python -m pytest --cov          # tests + couverture (≥ 80 %)
DRY_RUN=1 python -m bonplan     # scan local, affiche les alertes sans les envoyer
```

Structure : `bonplan/sources/` (eBay, Vinted) → `catalog.py` (modèle + cote) → `scoring.py` (marge, note, drapeaux) → `formatter.py` (message) → `telegram.py` (envoi). `state.py` évite d'envoyer deux fois la même annonce. `journal.py` garde les annonces notées des 48 dernières heures pour le tableau de bord.
