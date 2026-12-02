# XAU Neon Terminal

Terminal d'analyse **XAU/USD uniquement**, style néon/cyberpunk. Statique, sans dépendance : ouvrez `index.html` (ou lancez `npm start` puis http://localhost:8080).

## Modules
- **Top bar** : statut du flux (SIM / LIVE·TV manuel), session UTC (Asie / Londres / New York), pastille NFP RADAR, stats du compte papier (Equity, P&L, Win Rate, DD max).
- **Graphique M15** : chandeliers, EMA20/EMA50, zone d'entrée, SL, TP1/TP2, horizon synthwave.
- **Setup structuré** : 1. Biais & Contexte · 2. Niveaux clés · 3. Risque & Exécution (sizing en lots de 100 oz, risque plafonné à 2 %).
- **Radar NFP & Macro** : compte à rebours, phases `PRE_ALERT` (< 24 h), `NFP_LOCK` (T-30 min → T+15 min, statut NO-TRADE forcé), `POST` (jusqu'à T+60 min : attendre la clôture M5/M15), saisie précédent/consensus/réel et lecture de l'écart.
- **Checklist**, **DXY / US10Y**, **calendrier**, **Live Tape** (`SCAN`, `ALERT`, `NFP_LOCK`, `SETUP_VALIDATED`, `TV_UPDATE`, `TRADE`).

## Données
- **Flux live** (page publiée sur claude.ai, capability `mcp`) :
  - Prix : XAU spot `https://api.gold-api.com/price/XAU`, lu via le connecteur **TinyFish** (`fetch_content`), toutes les 5 min.
  - Structure : bougies H1 **PAXG/USD** (jeton adossé à l'or) de **Kraken** (`https://api.kraken.com/0/public/OHLC?pair=PAXGUSD&interval=60`, ~720 heures consécutives), lues elles aussi via **TinyFish**, toutes les 5 min, recalées sur le spot XAU (l'écart s'affiche).
  - Sans connecteurs (fichier ouvert en local, connecteur absent ou refusé), la page passe en mode SIM : les prix sont **générés** autour d'une référence de 3 665 $ (spot relevé le 2026-12-02).
- Collez un payload TradingView (JSON) pour fixer les indicateurs (et ancrer le prix en mode SIM) :
  `{"symbol":"OANDA:XAUUSD","close":3665.0,"rsi":56,"ema20":3658,"ema50":3646,"atr":9.5,"support":3640,"resistance":3690,"dxy":99.4,"us10y":4.12}`
  Tout symbole autre que XAUUSD est refusé.
- **Calendrier macro** (`js/calendar.js`) : dates officielles NFP et CPI (BLS, 08:30 ET) et décisions FOMC (Fed, 14:00 ET), de 2024 à décembre 2027, converties en UTC avec l'heure d'été US. Relevé le 2026-12-02, reports du shutdown 2025 compris. Le radar verrouille NFP, CPI et FOMC. Le scan prévient 30 jours avant la fin du calendrier.

## Macro en direct (`js/macro.js`)
- **DXY** (DX-Y.NYB) et **taux US 10 ans** (^TNX) : API chart de Yahoo Finance (non officielle, gratuite), via TinyFish dans la page, toutes les 10 min. Variation sur la séance.
- **NFP réel** : série FRED `PAYEMS` (emplois non agricoles). La variation mensuelle remplit automatiquement « Réel » et « Précédent » après publication (chiffres révisables). Le consensus reste à saisir : aucune source gratuite fiable.
- **Lecture pour l'or** : dollar ↓ et taux ↓ = SOUTIEN, l'inverse = PRESSION, sinon MIXTE ; comparée au biais (ALIGNÉ / CONTRAIRE). Information seulement : elle ne valide ni ne bloque un setup, car elle n'a pas été backtestée.

## Backtest (`js/backtest.js`, `scripts/backtest.js`)
```
bash xau-terminal/scripts/fetch-history.sh 2025-05-01 history.json   # Coinbase PAXG-USD H1
node xau-terminal/scripts/backtest.js --candles history.json [--cost 0.4] [--no-calendar] [--write-reference]
```
Rejoue bougie par bougie les règles exactes du terminal et du compte papier, sans regarder l'avenir. Les cas ambigus dans une bougie sont comptés contre le trade. `--write-reference` enregistre le résultat affiché dans le terminal (`js/backtest-ref.js`). La page rejoue aussi les 30 derniers jours Kraken (échantillon trop court pour conclure).

Résultat du 2026-12-02 (Coinbase PAXG-USD H1, mai 2025 → déc. 2026, coûts 0,40 $/oz) : 302 trades, réussite 21 %, **espérance −0,03 R par trade**, profit factor 0,94, drawdown max 30 R, pire série 17 pertes. Sans le verrou macro : −0,02 R. Première moitié +0,04 R, seconde −0,15 R. **Aucun avantage démontré.**

## Laboratoire de stratégies V3 (`lab/`, `scripts/lab.js`)
```
node xau-terminal/scripts/lab.js --candles history.json --out xau-terminal/LAB.md
```
Teste 72 configurations en achat **et** en vente : 3 stratégies (pullback EMA actuelle, prise de liquidité PDH/PDL/ASH/ASL, cassure du range asiatique entre 08:00 et 12:00 UTC) × filtre de tendance H4 × filtre de volatilité (rang de l'ATR sur 30 jours) × 3 sorties (point mort à TP1, 50 % à TP1, 50 % à TP1 puis stop suiveur à 2 ATR) × stop temps de 24 h. Les indicateurs sont calculés sans regarder l'avenir (testé). Le protocole de validation a été fixé avant les résultats (`lab/evaluate.js`), et le rapport complet est dans `LAB.md`.

**Résultat du 2026-12-02** : 1 configuration sur 72 passe le protocole. Il s'agit de la **prise de liquidité + tendance H4 + filtre ATR, sortie stop suiveur** : 114 trades, +0,25 R par trade, profit factor 1,44, 1re moitié +0,17 R, 2e moitié +0,32 R, achats +0,29 R, ventes +0,20 R, drawdown au 95e centile de 16,5 R.

Robustesse : l'espérance reste positive avec des coûts de 0,80 $/oz (+0,22 R) ou de 1,20 $/oz (+0,18 R), un stop suiveur de 1,5 à 3 ATR (+0,12 à +0,33 R), une marge de stop de 0,1 à 0,5 ATR et une autre bande de volatilité. **Limites** :
- premier tiers de l'historique négatif (−0,24 R) ;
- gains concentrés sur déc. 2025–mars 2026 et août 2026 ;
- t = 1,5, intervalle de confiance à 90 % de −0,06 à +0,50 R, soit environ 10 % de chances d'un avantage nul ou négatif, et ce avant même de tenir compte des 72 essais.

C'est une **candidate à suivre en papier**, pas une stratégie prouvée. Le setup principal du terminal reste la règle pullback.

### Suivi en papier de la candidate (`js/candidate.js`, `js/candidate-ui.js`)
La carte « Stratégie candidate · papier » rejoue exactement le code du backtest (`lab/executor.js`) sur les bougies H1 **clôturées** de Coinbase PAXG-USD, la source sur laquelle la stratégie a été validée. Il faut environ 850 h d'historique, récupérées en 3 blocs de 300 h. Elle affiche la position en cours ou le signal (entrée à l'ouverture suivante), et inscrit SIGNAL / ENTRÉE / TP1 / SORTIE dans la console (tag `CANDIDATE`). Les prix sont ramenés à l'échelle XAU spot en ajoutant l'écart spot − PAXG. Le **suivi réel** (trades ouverts après la date d'activation) est enregistré à part du compte papier principal (`data/users/<id>/candidate`) : c'est lui, et non le backtest, qui dira si l'avantage tient. Aucun ordre réel, aucun effet sur le compte papier principal.

## Compte papier
- **Ordres limites** : « Placer un ordre limite » pose un ordre dans la zone d'entrée. Il est exécuté quand le prix spot entre dans la zone, au meilleur entre ce prix et le bord de la zone. Il est annulé à expiration (4 h), si le SL est touché avant l'exécution, en cas de verrou macro ou si le biais s'inverse.
- Ordres et positions ne suivent que les prix **LIVE**. Les prix simulés ne touchent jamais le compte enregistré.
- **Persistance** : capability `db`, dans le sous-arbre privé `data/users/<id>/account` du lecteur (suit vos appareils). Repli : `localStorage` (cet appareil uniquement).
- **Export CSV** du journal via la capability `downloads`. « Nouveau compte » demande une confirmation (deuxième clic).

## Liquidité
`liquidityLevels` calcule le plus haut et le plus bas de la veille (PDH/PDL, sans le week-end), le range Asie 23:00–08:00 UTC (ASH/ASL, `*` = en cours) et la semaine précédente (PWH/PWL). `detectSweeps` signale une mèche au-delà d'un niveau suivie d'une clôture en retour.

## Alertes push (`scripts/scan.js`)
`node xau-terminal/scripts/scan.js --spot spot.json --candles candles.json [--dxy dxy.json --us10y us10y.json --payems payems.csv] [--cb1 cb1.json --cb2 cb2.json --cb3 cb3.json] [--now ISO]` applique les mêmes règles et renvoie `{notify, title, message, ...}`. Une notification part sur : un setup qui **devient** valide (déduplication sans état, par rapport à la bougie H1 précédente), une prise de liquidité sur la dernière bougie clôturée, la pré-alerte NFP/CPI/FOMC (≤ 90 min), le chiffre NFP réel après publication, le verrou et la fenêtre post-annonce, et les événements de la stratégie candidate (marqués « papier ») quand les 3 blocs Coinbase sont fournis. Rien n'est envoyé si le marché est fermé ou si le prix spot a plus de 30 min. Une tâche programmée exécute ce scan toutes les heures en semaine.

## Règles du setup (`buildSetup`)
- Biais HAUSSIER si Prix > EMA20 > EMA50, BAISSIER si l'ordre est inverse, sinon NEUTRE.
- Zone = EMA20 ± 0,25 ATR · SL = bord de zone ∓ 1 ATR · TP1 = 1,5 R · TP2 = 3 R.
- **Qualité des données** : au-delà de 3 bougies H1 manquantes sur 72 h, la checklist échoue (« Historique complet »), le terminal affiche une alerte et le scan n'envoie ni setup ni prise de liquidité. Pourquoi Kraken : le 2026-12-02, l'historique Gemini PAXG/USD revenait incomplet selon l'appel (1 440 ou 1 456 bougies, trou du 2 déc. 08:00–16:00 UTC) et s'écartait de 10 à 140 $ des carnets Kraken et Coinbase. Kraken (721 bougies) et Coinbase (350 bougies) étaient complets sur des appels répétés et concordaient à 0,87 $ près en moyenne.
- `SETUP_VALIDATED` seulement si toute la checklist est verte. `NO_TRADE` pendant le verrou macro.

## Tests
`npm test` : tests unitaires du moteur et du flux/compte papier (node:test).

> Outil d'analyse et de simulation. Aucune promesse de gain, pas un conseil financier.
