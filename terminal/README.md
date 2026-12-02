# XAU/USD Institutional Terminal

Aide à la décision sur XAU/USD (Smart Money Concepts / ICT) : détection de la structure sur de vraies bougies OHLC, checklist de confluence, plan de trade, radar macro US et calculateur de risque. **Ce n'est pas un conseil en investissement, et le score n'a pas été validé par un backtest.**

## Lancer en local

Prérequis : Node.js 22+.

```bash
npm install
cp .env.example .env.local   # puis renseigner les clés
npm run dev                  # http://localhost:3000
npm test                     # tests unitaires (node:test via tsx)
npm run lint                 # typecheck
```

| Variable | Rôle | Sans elle |
| --- | --- | --- |
| `TWELVE_DATA_API_KEY` | Bougies XAU/USD réelles ([twelvedata.com](https://twelvedata.com), offre gratuite : 8 req/min, 800 req/jour) | Mode **DÉMO** : bougies synthétiques, signalé par un badge orange |
| `GEMINI_API_KEY` | Contexte macro, DXY / US10Y (recherche web) et lecture de captures | Inter-marché « non synchronisé », analyse de capture indisponible |

## Modes de données

- **LIVE** : le serveur récupère les bougies du timeframe affiché et du timeframe supérieur (M5→H1, M15→H4, H1→H4, H4→D1), avec un cache de 60 s. Le navigateur rafraîchit toutes les minutes. Si un rafraîchissement échoue, les dernières bougies réelles restent affichées avec un avertissement : on ne bascule jamais en silence sur des données synthétiques.
- **DÉMO** : bougies synthétiques pour explorer l'interface hors ligne. La détection y tourne exactement comme sur des données réelles et peut donc ne rien trouver.

Le bouton « Sync Macro / DXY » interroge Gemini avec recherche web. Il ne met à jour que le contexte macro et DXY/US10Y, **jamais le prix**. Le prix vient uniquement du flux de bougies.

## Comment la checklist est calculée

Tout vient des bougies (`src/engine/smcDetection.ts`). Aucun point n'est supposé vrai par défaut.

| Point | Règle |
| --- | --- |
| Biais HTF aligné | Direction de la dernière cassure de structure sur le timeframe supérieur = scénario évalué |
| Prise de liquidité | Une bougie dépasse un swing confirmé (fractal 2/2) en mèche puis clôture de retour. Une clôture au-delà est une cassure, pas un balayage. Le balayage est invalidé si le prix clôture ensuite au-delà de sa mèche |
| MSS / BOS | Clôture au-delà du dernier swing opposé après le balayage |
| Premium / Discount | Position du prix dans le range [extrême du balayage, plus haut/bas depuis] |
| FVG / OB valide | FVG (≥ 0,1 × ATR) ou Order Block laissé par le déplacement, non mitigé |
| Pas d'annonce imminente | Fenêtre [-30 min, +15 min] autour des annonces US à fort impact |

Un plan n'est **VALIDÉ** que si le prix est dans la bonne moitié du range, qu'un FVG/OB valide existe et que le score atteint au moins 5/6. Les cibles sont les swings intacts de l'autre côté du prix (interne = le plus proche, externe = le plus lointain). Sinon, elles sont exprimées en multiples de R, et TP2 est toujours placé au-delà de TP1.

## Risque

- 1 lot = 100 oz, donc 1 $ de mouvement = 100 $ par lot. Vérifiez la spécification de votre courtier.
- La taille de lot est arrondie **à l'inférieur**. Si même 0,01 lot dépasse le risque autorisé, l'exécution simulée est bloquée avec un message explicite.
- Pour l'impact macro, un chiffre supérieur au consensus est baissier pour l'or, sauf pour les indicateurs inversés (taux de chômage, inscriptions au chômage).
- Le journal de trades démarre vide et ne contient que les trades simulés par l'utilisateur.

## Limites connues

- Les fenêtres de session (killzones) sont en heures UTC fixes et ne suivent pas l'heure d'été. Les repères minuit NY et ouverture de Londres, eux, la suivent.
- Les routes `/api/*` n'ont ni authentification ni limite de débit : ne pas exposer le serveur publiquement en l'état.
- `npm start` (`node server.ts`) suppose un Node capable d'exécuter du TypeScript nativement.
- Le score n'a **pas** été backtesté. Des motifs « 6/6 » apparaissent aussi sur des marches aléatoires.

## Structure

```
server.ts                      Express : /api/market/candles, /api/market/live-grounding, /api/analyze/chart
src/market/twelveData.ts       Client Twelve Data (validation stricte, cache TTL)
src/engine/smcDetection.ts     Swings, balayages, MSS/BOS, FVG, OB, range actif
src/engine/indicators.ts       ATR / RSI (Wilder)
src/engine/sessionAnchors.ts   Minuit NY / ouverture Londres (gère l'heure d'été)
src/engine/marketView.ts       Assemble la vue de marché à partir des bougies
src/engine/xauQuantitativeEngine.ts  Checklist, plan, risque, radar macro, parser TradingView
src/App.tsx                    Orchestration UI (flux, repli démo, journal)
```
