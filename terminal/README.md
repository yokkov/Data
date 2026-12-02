# XAU/USD Institutional Terminal

Terminal de trading néon dédié **exclusivement** à XAU/USD : moteur Smart Money Concepts / ICT,
radar macro NFP, checklist de confluence /6, calculateur de lot et console d'exécution.

> Outil d'aide à la décision et de simulation quantitative — ne constitue pas un conseil en investissement.

## Lancer

Application statique (HTML/CSS/JS modules, aucune dépendance) :

```bash
cd terminal
npm start          # python3 -m http.server 8080 → http://localhost:8080
npm test           # tests unitaires (node:test)
npm run coverage   # couverture des modules js/
```

Les modules ES exigent un serveur HTTP (pas d'ouverture directe en `file://`).

## Sources de données

| Mode | Contenu | Badge |
|------|---------|-------|
| `SIMULATION` (défaut) | Bougies M15 synthétiques déterministes (prix de référence et graine réglables). **Prix fictifs.** | `SIMULATION / ANALYSE SUR DONNÉES DISPONIBLES` |
| `DONNÉES UTILISATEUR` | CSV OHLC ou JSON de bougies collé dans « Entrée données » (≥ 30 bougies). | `DONNÉES UTILISATEUR / …` |
| Onglet TradingView | Widget OANDA:XAUUSD M15 pour la lecture visuelle (le moteur ne lit pas ce flux). | — |

Aucun flux tick-by-tick n'est connecté : le terminal n'invente jamais de cotation.

### Formats acceptés par le parser

- Webhook TradingView : `{"ticker":"OANDA:XAUUSD","close":2658.4,"rsi":71,"atr":12.5,"vwap":2651,"ema50":2648,"ema200":2630,"htf_bias":"bearish","dxy":"up","us10y":"up"}`
- Indicateurs en texte : `RSI=42 ATR=11.8 VWAP=2651.2`
- CSV : `time,open,high,low,close` (ISO 8601 ou epoch s/ms)
- JSON de bougies : `[{"t":…,"o":…,"h":…,"l":…,"c":…}]` ou `{"symbol":"XAUUSD","candles":[…]}`
- Macro : `{"event":"NFP","time":"2026-12-04T13:30:00Z","previous":150,"consensus":180,"actual":210}`

Tout symbole autre que XAU/USD (BTC, EURUSD, XAGUSD, actions…) est rejeté.

## Moteur

1. **Liquidité** : pools BSL/SSL = Asia High/Low (20:00–00:00 NY), PDH/PDL (jour de trading 17:00 NY), EQH/EQL ; un pool cassé en clôture est retiré.
2. **Sweep** : mèche au-delà du pool en nouvel extrême local + clôture de retour, sans clôture ultérieure au-delà.
3. **MSS / CHoCH** : clôture au-delà du dernier swing opposé ; MSS si le corps ≥ 0.8 × ATR (déplacement), sinon CHoCH.
4. **POI** : FVG non comblé dans la jambe de déplacement (priorité au FVG en Premium/Discount), sinon Order Block.
5. **Plan** : entrée au milieu du POI, SL au-delà de l'extrême du sweep + 0.15 ATR, TP1 = liquidité interne (bas/haut de la jambe), TP2 = prochain pool externe (sinon 3R).
6. **Validation** : sweep + MSS avec déplacement + Premium/Discount + POI + fenêtre macro dégagée, score ≥ 5/6 et R:R TP2 ≥ 2. Prix sorti de la zone ⇒ `NO CHASE`.

**Radar macro** : `NFP_LOCK` de −30 min à +15 min autour des publications à fort impact (NFP, CPI, PCE, ISM/PMI, FOMC, Powell). Calendrier intégré : dates officielles BLS / Fed connues (NFP 04/12/2026, FOMC 09/12/2026, CPI 10/12/2026, NFP 08/01/2027, CPI 13/01/2027) puis NFP estimés au premier vendredi. À revérifier en cas de report.

**Risque** : 1 lot = 100 oz ⇒ lots = capital × risque % / (distance SL × 100), arrondi vers le bas au 0.01.

**Métriques** : backtest walk-forward du moteur sur l'historique chargé (ordre limite au milieu du POI, 50 % à TP1 puis stop au break-even, 50 % à TP2).
