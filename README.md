# Data

## Trading desk : salle de marché IA (paper trading)

Six agents Claude discutent dans un même fil pour chaque titre, puis tranchent **ACHETER / VENDRE / ATTENDRE / PASSER** :

| Bot | Rôle |
|---|---|
| Scanner | repère volume/variation anormaux (calcul déterministe + avis IA). Si rien d'anormal, la ronde s'arrête là (économise les appels). |
| News | cherche l'actualité sur le web (recherche web de Claude, côté serveur) et explique le mouvement |
| Trader | choisit le sens (ACHAT ou VENTE) et propose entrée / objectif / stop |
| Sceptique | conteste chaque trade, note son objection de 1 à 5 |
| Risque | fixe la taille de position (% du capital) |
| Chef | lit tout le fil et décide |

**Garde-fous codés en dur** (l'IA ne peut pas les contourner) : à l'achat stop < entrée < objectif, à la vente
objectif < entrée < stop, décision du chef dans le même sens que le plan du trader, entrée à ±2 % du marché,
gain/risque ≥ 1,5, veto du sceptique à 5/5, taille plafonnée (5 % par défaut). Sinon → ATTENDRE.

> ⚠️ Pas un conseil financier. **Paper trading seulement** : le courtier est simulé (`desk_state/portfolio.json`),
> aucun ordre réel n'est envoyé.

### Installation

```bash
pip install -e '.[yahoo,dev]'
export ANTHROPIC_API_KEY=...   # ta clé Claude (console.anthropic.com)
```

### Utilisation

```bash
# Une ronde sur des actions / crypto (données Yahoo, intervalle 15 min)
python -m trading_desk AAPL NVDA BTC-USD

# En continu, une ronde toutes les 15 minutes (le « 24 h/24 » de la vidéo)
python -m trading_desk AAPL NVDA --loop 900

# Or (XAUUSD) : lu via le contrat à terme GC=F chez Yahoo (le spot n'a pas de volume).
# Le scanner regarde aussi l'amplitude des bougies, utile quand le volume manque.
python -m trading_desk XAUUSD --loop 900

# Hors ligne, avec un CSV (time,open,high,low,close,volume) dans data/
python -m trading_desk DEMO --data csv
```

Options utiles : `--cash 10000` (capital fictif), `--max-position 5`, `--effort low|medium|high`,
`--model claude-opus-5-5`, `--state chemin.json`.

Coût : jusqu'à 6 appels Claude par titre et par ronde (1 seul si le marché est calme). Avec `--loop`, surveille ta facture.

### Tests

```bash
pytest --cov=trading_desk
```
