# Data — bot de trading Qlib (actions US)

Pipeline de recherche quantitative basé sur [Microsoft Qlib](https://github.com/microsoft/qlib),
puis bot qui passe les ordres sur un compte **Alpaca de paper trading** (argent fictif).

```
Données Yahoo → Alpha158 (158 indicateurs) → LightGBM → IC / quantiles → backtest → rapport
                                                     ↘ score du jour → Top-K → ordres Alpaca (paper)
```

> ⚠️ Projet éducatif, pas un conseil financier. Un bon backtest ne garantit rien en réel.

## Installation

Python **3.12** (pyqlib n'a pas encore de version pour 3.13).

```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

## 1. Recherche (données historiques officielles Qlib, 2000 → 2020)

```bash
python -m qlib.cli.data qlib_data --target_dir ~/.qlib/qlib_data/us_data --region us
python -m qlib_bot.research          # → reports/research/report.html
# ou, avec l'outil officiel :  qrun config/workflow_lightgbm_alpha158_sp500.yaml
```

Le rapport HTML explique en français :
- **IC / Rank IC** : corrélation quotidienne entre le score du modèle et le rendement réel.
  Une valeur moyenne stable au-dessus d'environ 0,03 est intéressante.
- **Rendements par quantile** : les actions sont réparties en 5 groupes selon leur score. Q5 doit finir au-dessus de Q1.
- **Backtest** TopK-Dropout comparé au S&P 500 : rendement, volatilité, Sharpe, drawdown.

### Résultat actuel (test 2017 → nov. 2020)

| | Rendement annuel | Sharpe | Drawdown max |
|---|---|---|---|
| Stratégie | 12,2 % | 0,57 | −39,4 % |
| S&P 500 | 12,7 % | 0,68 | −33,9 % |

Rank IC moyen : **0,007**. Le signal est faible, et la stratégie ne bat pas l'indice.
**Il ne faut pas trader cette configuration avec de l'argent réel.**
Pour l'améliorer : autres features, univers plus large, horizon plus long, réglage des hyperparamètres.

## 2. Bot (données fraîches + paper trading)

À lancer **sur ta machine**, car il faut un accès à Yahoo Finance et à Alpaca.

```bash
python -m qlib_bot.live build-data        # télécharge le S&P 500 depuis 2010 → data/us_live
python -m qlib_bot.live train             # entraîne LightGBM (1 fois par semaine suffit)
python -m qlib_bot.live trade             # SIMULATION : affiche les ordres, n'envoie rien
```

Paper trading Alpaca : créer un compte gratuit sur alpaca.markets, puis générer des clés **Paper** :

```bash
export ALPACA_API_KEY_ID=...        # jamais dans le code ni dans git
export ALPACA_API_SECRET_KEY=...
python -m qlib_bot.live trade --execute   # envoie les ordres au compte PAPER
```

- Stratégie : détenir les 20 meilleures actions à poids égal, en remplacer au plus 2 par jour
  (`--topk`, `--n-drop`).
- Les ordres sont des ordres au marché valables la journée. Hors séance, ils partent à l'ouverture suivante.
- Chaque exécution est journalisée dans `state/orders_<date>.json`.
- Sécurité : seule l'URL paper est acceptée. Une autre `ALPACA_BASE_URL` est refusée sans `--live-money`.

Exemple d'automatisation (cron, du lundi au vendredi à 22 h 30, heure de Paris, après la clôture US) :

```
30 22 * * 1-5  cd ~/Data && .venv/bin/python -m qlib_bot.live build-data && .venv/bin/python -m qlib_bot.live trade --execute
```

**Conseil** : rester plusieurs mois en paper trading et comparer au S&P 500 avant d'envisager de l'argent réel.

## Structure

| Fichier | Rôle |
|---|---|
| `config/workflow_lightgbm_alpha158_sp500.yaml` | Config Qlib (modèle, dates, backtest) |
| `qlib_bot/research.py` | Entraînement, IC, quantiles, backtest |
| `qlib_bot/report.py` | Rapport HTML |
| `qlib_bot/metrics.py` | IC, Rank IC, rendements par quantile |
| `qlib_bot/fetch.py`, `data_builder.py` | Yahoo → format binaire Qlib |
| `qlib_bot/portfolio.py` | Top-K dropout et calcul des ordres |
| `qlib_bot/broker.py` | Simulation et Alpaca (paper) |
| `qlib_bot/live.py` | Commandes `build-data` / `train` / `trade` |

Tests : `python -m pytest --cov=qlib_bot` (44 tests, couverture de 95 %).

## Limites connues

- Biais du survivant : on utilise la composition **actuelle** du S&P 500.
- Données Yahoo gratuites et imparfaites. Pas de VWAP, remplacé par (H+B+C)/3 pour les données fraîches.
- Backtest exécuté au cours de clôture, avec 0,05 % de frais. Le glissement réel n'est pas modélisé.
