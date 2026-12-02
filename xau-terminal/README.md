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
- Événements programmés (UTC) dans `js/engine.js` → `DEFAULT_EVENTS` : NFP du 4 déc. 2026 à 13:30 (calendrier BLS) et FOMC du 9 déc. 2026 à 19:00. Le consensus et le réel ne sont jamais inventés : saisissez-les.

## Compte papier
- **Ordres limites** : « Placer un ordre limite » pose un ordre dans la zone d'entrée. Il est exécuté quand le prix spot entre dans la zone, au meilleur entre ce prix et le bord de la zone. Il est annulé à expiration (4 h), si le SL est touché avant l'exécution, en cas de verrou macro ou si le biais s'inverse.
- Ordres et positions ne suivent que les prix **LIVE**. Les prix simulés ne touchent jamais le compte enregistré.
- **Persistance** : capability `db`, dans le sous-arbre privé `data/users/<id>/account` du lecteur (suit vos appareils). Repli : `localStorage` (cet appareil uniquement).
- **Export CSV** du journal via la capability `downloads`. « Nouveau compte » demande une confirmation (deuxième clic).

## Liquidité
`liquidityLevels` calcule le plus haut et le plus bas de la veille (PDH/PDL, sans le week-end), le range Asie 23:00–08:00 UTC (ASH/ASL, `*` = en cours) et la semaine précédente (PWH/PWL). `detectSweeps` signale une mèche au-delà d'un niveau suivie d'une clôture en retour.

## Alertes push (`scripts/scan.js`)
`node xau-terminal/scripts/scan.js --spot spot.json --candles candles.txt [--now ISO]` applique les mêmes règles et renvoie `{notify, title, message, ...}`. Une notification part sur : un setup qui **devient** valide (déduplication sans état, par rapport à la bougie H1 précédente), une prise de liquidité sur la dernière bougie clôturée, la pré-alerte NFP/FOMC (≤ 90 min), le verrou et la fenêtre post-annonce. Rien n'est envoyé si le marché est fermé ou si le prix spot a plus de 30 min. Une tâche programmée exécute ce scan toutes les heures en semaine.

## Règles du setup (`buildSetup`)
- Biais HAUSSIER si Prix > EMA20 > EMA50, BAISSIER si l'ordre est inverse, sinon NEUTRE.
- Zone = EMA20 ± 0,25 ATR · SL = bord de zone ∓ 1 ATR · TP1 = 1,5 R · TP2 = 3 R.
- **Qualité des données** : au-delà de 3 bougies H1 manquantes sur 72 h, la checklist échoue (« Historique complet »), le terminal affiche une alerte et le scan n'envoie ni setup ni prise de liquidité. Pourquoi Kraken : le 2026-12-02, l'historique Gemini PAXG/USD revenait incomplet selon l'appel (1 440 ou 1 456 bougies, trou du 2 déc. 08:00–16:00 UTC) et s'écartait de 10 à 140 $ des carnets Kraken et Coinbase. Kraken (721 bougies) et Coinbase (350 bougies) étaient complets sur des appels répétés et concordaient à 0,87 $ près en moyenne.
- `SETUP_VALIDATED` seulement si toute la checklist est verte. `NO_TRADE` pendant le verrou macro.

## Tests
`npm test` : tests unitaires du moteur et du flux/compte papier (node:test).

> Outil d'analyse et de simulation. Aucune promesse de gain, pas un conseil financier.
