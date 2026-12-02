# XAU Neon Terminal

Terminal d'analyse **XAU/USD uniquement**, style néon/cyberpunk. Statique, sans dépendance : ouvrez `index.html` (ou lancez `npm start` puis http://localhost:8080).

## Modules
- **Top bar** : statut du flux (SIM / LIVE·TV manuel), session UTC (Asie / Londres / New York), pastille NFP RADAR, stats du compte papier (Equity, P&L, Win Rate, DD max).
- **Graphique M15** : chandeliers, EMA20/EMA50, zone d'entrée, SL, TP1/TP2, horizon synthwave.
- **Setup structuré** : 1. Biais & Contexte · 2. Niveaux clés · 3. Risque & Exécution (sizing en lots de 100 oz, risque plafonné à 2 %).
- **Radar NFP & Macro** : compte à rebours, phases `PRE_ALERT` (< 24 h), `NFP_LOCK` (T-30 min → T+15 min, statut NO-TRADE forcé), `POST` (jusqu'à T+60 min : attendre la clôture M5/M15), saisie précédent/consensus/réel et lecture de l'écart.
- **Checklist**, **DXY / US10Y**, **calendrier**, **Live Tape** (`SCAN`, `ALERT`, `NFP_LOCK`, `SETUP_VALIDATED`, `TV_UPDATE`, `TRADE`).

## Données
- Aucun flux live n'est branché : en mode SIM, les prix sont **générés**, à partir d'un prix de référence indicatif non vérifié.
- Collez un payload TradingView (JSON) pour ancrer le prix et fixer les indicateurs :
  `{"symbol":"OANDA:XAUUSD","close":4455.0,"rsi":56,"ema20":4448,"ema50":4436,"atr":7.5,"support":4430,"resistance":4480,"dxy":99.4,"us10y":4.12}`
  Tout symbole autre que XAUUSD est refusé.
- Événements programmés (UTC) dans `js/engine.js` → `DEFAULT_EVENTS` : NFP du 4 déc. 2026 à 13:30 (calendrier BLS) et FOMC du 9 déc. 2026 à 19:00. Le consensus et le réel ne sont jamais inventés : saisissez-les.

## Règles du setup (`buildSetup`)
- Biais HAUSSIER si Prix > EMA20 > EMA50, BAISSIER si l'ordre est inverse, sinon NEUTRE.
- Zone = EMA20 ± 0,25 ATR · SL = bord de zone ∓ 1 ATR · TP1 = 1,5 R · TP2 = 3 R.
- `SETUP_VALIDATED` seulement si toute la checklist est verte. `NO_TRADE` pendant le verrou macro.

## Tests
`npm test` : tests unitaires du moteur et du flux/compte papier (node:test).

> Outil d'analyse et de simulation. Aucune promesse de gain, pas un conseil financier.
