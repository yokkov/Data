# Data

## Trading desk : salle de marché IA

Six agents Claude discutent dans un même fil pour chaque titre, puis tranchent **ACHETER / VENDRE / ATTENDRE / PASSER** :

| Bot | Rôle |
|---|---|
| Scanner | repère volume / amplitude / variation anormaux. Si rien d'anormal, la ronde s'arrête là (1 seul appel). |
| News | cherche l'actualité sur le web (recherche web de Claude) et explique le mouvement |
| Trader | choisit le sens (ACHAT ou VENTE) et propose entrée / objectif / stop |
| Sceptique | conteste chaque trade, note son objection de 1 à 5 |
| Risque | propose la taille de position |
| Chef | lit tout le fil et décide |

Tous les bots reçoivent aussi le **contexte macro de la base de données** (emploi US, chômage, inflation, taux,
calendrier économique, actualités).

> ⚠️ Pas un conseil financier. Les CFD sur l'or sont à effet de levier : selon OANDA, la majorité des comptes
> particuliers perdent de l'argent. Commence en **paper**, puis en **démo OANDA**, avant tout argent réel.

### Installation

```bash
pip install -e '.[yahoo,dev]'
export ANTHROPIC_API_KEY=...   # ta clé Claude (console.anthropic.com)
```

### Les trois modes

| Mode | Commande | Argent | Prix |
|---|---|---|---|
| Paper (défaut) | `python -m trading_desk XAUUSD` | fictif, simulé en local | Yahoo (GC=F) |
| Démo OANDA | `python -m trading_desk XAUUSD --broker oanda-demo` | fictif, vrais ordres sur le compte démo | OANDA (XAU_USD) |
| **Réel OANDA** | `python -m trading_desk XAUUSD --broker oanda-reel` | **réel** | OANDA (XAU_USD) |

Ajoute `--loop 900` pour une ronde toutes les 15 minutes, en continu.

### Brancher OANDA (démo d'abord)

Si ton compte OANDA est connecté à TradingView, les ordres du desk apparaissent sur ton graphique TradingView
(TradingView n'a pas d'API d'ordres : le desk parle directement à OANDA).

1. Ouvre un compte **démo** (fxTrade Practice) sur oanda.com, ou utilise le démo déjà lié à TradingView.
2. Dans le portail du compte (*Account Management Portal*) : **Manage API Access** → génère ton jeton personnel.
   Si cette option n'existe pas, ta filiale OANDA ne donne pas accès à l'API (OANDA l'indique pour
   OANDA TMS Brokers et OANDA Global Markets).
3. Note l'identifiant du compte (démo : commence par `101-`).
4. Vérifie la connexion, **en lecture seule** (aucun ordre) :

```bash
export OANDA_API_TOKEN=ton_jeton        # jamais dans le code ni sur GitHub
export OANDA_ACCOUNT_ID=101-004-1234567-001
python -m trading_desk.oanda XAUUSD     # compte, prix, taille minimum, tailles possibles selon le stop
```

5. Lance le desk en démo :

```bash
python -m trading_desk XAUUSD --broker oanda-demo --loop 900
```

### Passer au réel, quand tu seras prêt

Avant : plusieurs semaines en démo, résultats relus dans le journal, et uniquement de l'argent que tu peux perdre.

```bash
export OANDA_API_TOKEN=jeton_du_compte_reel
export OANDA_ACCOUNT_ID=id_du_compte_reel
export TRADING_DESK_LIVE=JE-COMPRENDS-LES-RISQUES   # sans ça, le mode réel refuse de démarrer
python -m trading_desk XAUUSD --broker oanda-reel --risk 0.25 --loop 900
```

### Sécurités (codées en dur, l'IA ne peut pas les contourner)

| Règle | Défaut | Option |
|---|---|---|
| Stop et objectif cohérents avec le sens, entrée à ±2 % du marché | — | — |
| Gain/risque minimum | 1,5 | — |
| Veto du sceptique | objection 5/5 | — |
| Pas de nouveau trade 30 min avant/après une annonce US majeure (NFP, CPI, Fed…) | 30 min | — |
| Perte maximale si le stop saute | 0,5 % du capital | `--risk` |
| Taille modulée par le bot Risque (5/5 = risque plein) | — | — |
| Valeur des positions ≤ capital × levier max | 1x (sans levier) | `--max-exposure` |
| Perte du jour qui coupe les nouveaux trades | 2 % | `--daily-loss` |
| Une seule position à la fois par instrument | — | — |
| Chez OANDA : stop et objectif posés **avec** l'ordre, ordre annulé si le prix a glissé de plus de 0,15 % | — | — |

**Arrêt d'urgence** : `touch desk_state/STOP` → plus aucune nouvelle position (supprime le fichier pour reprendre).
Les positions déjà ouvertes gardent leur stop et objectif chez OANDA ; pour les fermer, utilise l'appli OANDA.

Note : la taille est calculée comme si le compte était en dollars. Avec un compte en euros, le risque réel est
un peu plus faible que `--risk` (prudent).

### Base de données (emploi US, actualités…)

`desk_state/desk.db` (SQLite), mise à jour automatiquement toutes les 6 h pendant que le desk tourne, ou à la main :

```bash
python -m trading_desk.intel            # met à jour et affiche le résumé
python -m trading_desk.intel --no-llm   # seulement les chiffres officiels (gratuit)
```

| Source | Contenu | Clé |
|---|---|---|
| BLS (bls.gov) | emplois non agricoles (NFP), chômage, inflation CPI, salaires | aucune (optionnelle : `BLS_API_KEY`) |
| FRED (Fed de St. Louis) | taux 10 ans, taux réel 10 ans, dollar, Fed Funds | `FRED_API_KEY` gratuite (sinon ignoré) |
| Recherche web Claude | calendrier économique de la semaine, actualités de l'or | ta clé Claude |

### Tableau de bord (style néon)

Dans un 2ᵉ terminal, pendant que le desk tourne :

```bash
python -m trading_desk.dashboard                  # puis ouvre http://127.0.0.1:8765
python -m trading_desk.dashboard --host 0.0.0.0   # depuis ton téléphone (même Wi-Fi, sans mot de passe)
```

Valeur, P&L, ROI, courbe, fil des six bots, garde-fous ✓/✗, économie US, calendrier, positions et journal des ordres.
Le badge en haut indique le mode : PAPER, DÉMO OANDA ou **RÉEL** (rouge).

### Autres données

```bash
python -m trading_desk AAPL NVDA BTC-USD          # Yahoo
python -m trading_desk DEMO --data csv            # CSV (time,open,high,low,close,volume) dans data/
```

### Tests

```bash
pytest --cov=trading_desk
```
