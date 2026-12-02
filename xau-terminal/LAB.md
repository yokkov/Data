# Laboratoire de stratégies XAU/USD

Généré par `scripts/lab.js` le 2026-12-02. Données : Coinbase PAXG-USD H1, 2025-05-01 → 2026-12-02 (13942 bougies H1, 0 manquante(s)).
Coûts : 0.4 $/oz par aller-retour. Calendrier NFP/CPI/FOMC appliqué à toutes les configurations. Coupure 1re/2e moitié : 2026-02-15.

## Protocole fixé avant les résultats
- Validée seulement si, **dans chaque moitié**, espérance > +0.1 R et profit factor > 1.2, avec au moins 100 trades au total et 40 dans la 2e moitié.
- DD 95 % : drawdown maximal au 95e centile sur 1 000 ordres de trades tirés au hasard.
- Dans une bougie, les cas ambigus sont comptés contre le trade (stop avant objectif).

## Verdict
1 configuration(s) validée(s) : Prise de liquidité + régime H4 + filtre ATR · sortie TRAIL.
Meilleures ventes (≥ 40 trades) : Cassure range Asie · sortie TRAIL · stop temps 24 h → +0.36 R sur 64 ventes (2e moitié : +0.72 R sur 36).

## Toutes les configurations (triées par espérance)
| Configuration | Trades | Espérance R | PF | 1re moitié R (n) | 2e moitié R (n) | Achats R (n) | Ventes R (n) | DD 95 % (R) | Validée |
|---|---|---|---|---|---|---|---|---|---|
| Cassure range Asie + régime H4 · sortie TRAIL | 65 | +0.32 | 1.68 | +0.09 (31) | +0.53 (34) | +0.03 (34) | +0.63 (31) | 9.8 | non |
| Cassure range Asie + régime H4 · sortie TRAIL · stop temps 24 h | 65 | +0.29 | 1.62 | +0.09 (31) | +0.48 (34) | -0.02 (34) | +0.63 (31) | 10.2 | non |
| Cassure range Asie + régime H4 · sortie PARTIAL | 66 | +0.28 | 1.60 | +0.08 (32) | +0.46 (34) | +0.02 (34) | +0.54 (32) | 9.5 | non |
| Cassure range Asie + régime H4 · sortie PARTIAL · stop temps 24 h | 66 | +0.26 | 1.57 | +0.08 (32) | +0.43 (34) | -0.00 (34) | +0.54 (32) | 9.8 | non |
| Prise de liquidité + régime H4 + filtre ATR · sortie TRAIL | 114 | +0.25 | 1.44 | +0.17 (50) | +0.32 (64) | +0.29 (64) | +0.20 (50) | 16.5 | **OUI** |
| Cassure range Asie + régime H4 + filtre ATR · sortie PARTIAL | 51 | +0.23 | 1.48 | +0.11 (22) | +0.32 (29) | -0.05 (26) | +0.52 (25) | 9.2 | non |
| Cassure range Asie + régime H4 · sortie BE · stop temps 24 h | 66 | +0.22 | 1.46 | +0.01 (32) | +0.41 (34) | -0.09 (34) | +0.54 (32) | 13.1 | non |
| Cassure range Asie + régime H4 + filtre ATR · sortie TRAIL | 51 | +0.21 | 1.45 | +0.12 (21) | +0.28 (30) | -0.04 (26) | +0.48 (25) | 9.1 | non |
| Cassure range Asie + régime H4 + filtre ATR · sortie PARTIAL · stop temps 24 h | 51 | +0.21 | 1.44 | +0.11 (22) | +0.29 (29) | -0.08 (26) | +0.52 (25) | 9.4 | non |
| Cassure range Asie + régime H4 · sortie BE | 66 | +0.21 | 1.44 | +0.01 (32) | +0.40 (34) | -0.11 (34) | +0.54 (32) | 13.4 | non |
| Cassure range Asie + régime H4 + filtre ATR · sortie TRAIL · stop temps 24 h | 51 | +0.18 | 1.37 | +0.12 (21) | +0.22 (30) | -0.11 (26) | +0.48 (25) | 9.5 | non |
| Prise de liquidité + régime H4 · sortie TRAIL | 137 | +0.18 | 1.30 | +0.10 (68) | +0.25 (69) | +0.21 (77) | +0.14 (60) | 20.3 | non |
| Pullback EMA (actuelle) + régime H4 + filtre ATR · sortie TRAIL | 167 | +0.17 | 1.33 | +0.27 (88) | +0.07 (79) | +0.38 (86) | -0.05 (81) | 19.4 | non |
| Cassure range Asie + régime H4 + filtre ATR · sortie BE · stop temps 24 h | 51 | +0.17 | 1.35 | +0.11 (22) | +0.21 (29) | -0.11 (26) | +0.46 (25) | 12.1 | non |
| Prise de liquidité + régime H4 + filtre ATR · sortie TRAIL · stop temps 24 h | 115 | +0.16 | 1.29 | +0.08 (50) | +0.22 (65) | +0.21 (64) | +0.10 (51) | 17.9 | non |
| Cassure range Asie + régime H4 + filtre ATR · sortie BE | 51 | +0.16 | 1.32 | +0.11 (22) | +0.19 (29) | -0.14 (26) | +0.46 (25) | 12.3 | non |
| Pullback EMA (actuelle) + régime H4 · sortie TRAIL | 210 | +0.15 | 1.29 | +0.25 (120) | +0.02 (90) | +0.33 (111) | -0.05 (99) | 21.2 | non |
| Cassure range Asie · sortie PARTIAL · stop temps 24 h | 133 | +0.14 | 1.29 | +0.03 (67) | +0.26 (66) | -0.05 (68) | +0.34 (65) | 15.4 | non |
| Pullback EMA (actuelle) + régime H4 + filtre ATR · sortie TRAIL · stop temps 24 h | 170 | +0.13 | 1.25 | +0.29 (90) | -0.05 (80) | +0.40 (88) | -0.16 (82) | 19.5 | non |
| Cassure range Asie · sortie TRAIL · stop temps 24 h | 135 | +0.12 | 1.25 | -0.01 (67) | +0.26 (68) | -0.09 (71) | +0.36 (64) | 16.6 | non |
| Pullback EMA (actuelle) + régime H4 · sortie TRAIL · stop temps 24 h | 216 | +0.10 | 1.20 | +0.26 (123) | -0.11 (93) | +0.35 (113) | -0.18 (103) | 21.7 | non |
| Prise de liquidité + régime H4 · sortie TRAIL · stop temps 24 h | 139 | +0.10 | 1.17 | +0.04 (69) | +0.15 (70) | +0.14 (78) | +0.04 (61) | 21.4 | non |
| Pullback EMA (actuelle) + filtre ATR · sortie TRAIL | 245 | +0.09 | 1.16 | +0.07 (121) | +0.12 (124) | +0.17 (129) | +0.01 (116) | 28.2 | non |
| Cassure range Asie · sortie TRAIL | 133 | +0.09 | 1.17 | -0.04 (67) | +0.22 (66) | -0.12 (71) | +0.34 (62) | 18.5 | non |
| Cassure range Asie · sortie BE · stop temps 24 h | 133 | +0.09 | 1.18 | +0.02 (67) | +0.17 (66) | -0.16 (68) | +0.36 (65) | 20.5 | non |
| Cassure range Asie + filtre ATR · sortie PARTIAL · stop temps 24 h | 101 | +0.08 | 1.16 | -0.08 (42) | +0.19 (59) | -0.14 (52) | +0.31 (49) | 15.4 | non |
| Pullback EMA (actuelle) · sortie TRAIL | 299 | +0.07 | 1.13 | +0.05 (165) | +0.10 (134) | +0.14 (161) | -0.01 (138) | 30.6 | non |
| Pullback EMA (actuelle) + filtre ATR · sortie TRAIL · stop temps 24 h | 252 | +0.07 | 1.13 | +0.09 (124) | +0.05 (128) | +0.19 (132) | -0.07 (120) | 28.2 | non |
| Cassure range Asie · sortie PARTIAL | 130 | +0.07 | 1.12 | -0.01 (66) | +0.14 (64) | -0.14 (67) | +0.28 (63) | 19 | non |
| Prise de liquidité + régime H4 + filtre ATR · sortie PARTIAL | 114 | +0.06 | 1.11 | +0.03 (50) | +0.09 (64) | +0.06 (64) | +0.07 (50) | 18.6 | non |
| Cassure range Asie + filtre ATR · sortie TRAIL · stop temps 24 h | 103 | +0.06 | 1.11 | -0.07 (41) | +0.14 (62) | -0.16 (54) | +0.29 (49) | 15.8 | non |
| Pullback EMA (actuelle) · sortie TRAIL · stop temps 24 h | 311 | +0.05 | 1.09 | +0.07 (171) | +0.03 (140) | +0.17 (165) | -0.09 (146) | 31.8 | non |
| Pullback EMA (actuelle) + régime H4 · sortie PARTIAL | 212 | +0.05 | 1.09 | +0.20 (123) | -0.16 (89) | +0.19 (111) | -0.11 (101) | 23.8 | non |
| Pullback EMA (actuelle) + régime H4 · sortie PARTIAL · stop temps 24 h | 216 | +0.04 | 1.08 | +0.22 (125) | -0.20 (91) | +0.23 (112) | -0.16 (104) | 23.2 | non |
| Pullback EMA (actuelle) + régime H4 + filtre ATR · sortie PARTIAL | 165 | +0.04 | 1.07 | +0.18 (88) | -0.12 (77) | +0.18 (84) | -0.11 (81) | 22.4 | non |
| Pullback EMA (actuelle) + régime H4 + filtre ATR · sortie PARTIAL · stop temps 24 h | 167 | +0.04 | 1.08 | +0.21 (89) | -0.16 (78) | +0.21 (85) | -0.14 (82) | 21.7 | non |
| Cassure range Asie + filtre ATR · sortie TRAIL | 101 | +0.03 | 1.06 | -0.09 (41) | +0.12 (60) | -0.17 (54) | +0.26 (47) | 16.6 | non |
| Prise de liquidité + régime H4 + filtre ATR · sortie PARTIAL · stop temps 24 h | 115 | +0.03 | 1.06 | -0.01 (50) | +0.06 (65) | +0.02 (64) | +0.05 (51) | 18.9 | non |
| Prise de liquidité + régime H4 · sortie PARTIAL | 135 | +0.03 | 1.05 | +0.01 (66) | +0.05 (69) | +0.00 (76) | +0.07 (59) | 21.9 | non |
| Pullback EMA (actuelle) + régime H4 + filtre ATR · sortie BE | 165 | +0.03 | 1.05 | +0.21 (88) | -0.17 (77) | +0.23 (84) | -0.18 (81) | 27 | non |
| Pullback EMA (actuelle) + régime H4 · sortie BE | 212 | +0.03 | 1.05 | +0.20 (123) | -0.21 (89) | +0.22 (111) | -0.19 (101) | 30.6 | non |
| Prise de liquidité + régime H4 + filtre ATR · sortie BE | 114 | +0.02 | 1.04 | -0.04 (50) | +0.07 (64) | +0.03 (64) | +0.02 (50) | 24.4 | non |
| Pullback EMA (actuelle) + régime H4 + filtre ATR · sortie BE · stop temps 24 h | 167 | +0.01 | 1.03 | +0.23 (89) | -0.23 (78) | +0.26 (85) | -0.23 (82) | 27.7 | non |
| Pullback EMA (actuelle) + régime H4 · sortie BE · stop temps 24 h | 216 | +0.01 | 1.02 | +0.22 (125) | -0.28 (91) | +0.26 (112) | -0.25 (104) | 31 | non |
| Cassure range Asie + filtre ATR · sortie PARTIAL | 99 | +0.00 | 1.01 | -0.11 (42) | +0.09 (57) | -0.20 (52) | +0.23 (47) | 18.3 | non |
| Prise de liquidité + régime H4 · sortie BE | 135 | +0.00 | 1.00 | -0.05 (66) | +0.05 (69) | -0.02 (76) | +0.03 (59) | 27.4 | non |
| Cassure range Asie · sortie BE | 130 | -0.00 | 0.99 | -0.02 (66) | +0.02 (64) | -0.26 (67) | +0.27 (63) | 26.2 | non |
| Prise de liquidité + régime H4 · sortie PARTIAL · stop temps 24 h | 137 | -0.01 | 0.99 | -0.01 (67) | +0.00 (70) | -0.02 (77) | +0.02 (60) | 23.4 | non |
| Cassure range Asie + filtre ATR · sortie BE · stop temps 24 h | 101 | -0.01 | 0.98 | -0.12 (42) | +0.06 (59) | -0.26 (52) | +0.25 (49) | 21.9 | non |
| Prise de liquidité + régime H4 + filtre ATR · sortie BE · stop temps 24 h | 115 | -0.01 | 0.97 | -0.11 (50) | +0.06 (65) | -0.04 (64) | +0.02 (51) | 24.8 | non |
| Pullback EMA (actuelle) · sortie PARTIAL · stop temps 24 h | 313 | -0.02 | 0.97 | +0.04 (175) | -0.10 (138) | +0.07 (165) | -0.12 (148) | 36.2 | non |
| Pullback EMA (actuelle) + filtre ATR · sortie PARTIAL · stop temps 24 h | 250 | -0.02 | 0.96 | +0.04 (124) | -0.09 (126) | +0.06 (130) | -0.11 (120) | 33.5 | non |
| Pullback EMA (actuelle) · sortie PARTIAL | 302 | -0.03 | 0.95 | +0.02 (170) | -0.09 (132) | +0.04 (162) | -0.11 (140) | 37.9 | non |
| Pullback EMA (actuelle) + filtre ATR · sortie PARTIAL | 243 | -0.04 | 0.93 | +0.02 (122) | -0.09 (121) | +0.03 (128) | -0.11 (115) | 34.8 | non |
| Pullback EMA (actuelle) · sortie BE · stop temps 24 h | 313 | -0.04 | 0.92 | +0.04 (175) | -0.14 (138) | +0.08 (165) | -0.18 (148) | 45.7 | non |
| Pullback EMA (actuelle) · sortie BE | 302 | -0.04 | 0.92 | +0.02 (170) | -0.13 (132) | +0.05 (162) | -0.15 (140) | 46.5 | non |
| Pullback EMA (actuelle) + filtre ATR · sortie BE · stop temps 24 h | 250 | -0.04 | 0.92 | +0.04 (124) | -0.13 (126) | +0.08 (130) | -0.17 (120) | 40.1 | non |
| Prise de liquidité + régime H4 · sortie BE · stop temps 24 h | 137 | -0.05 | 0.92 | -0.10 (67) | +0.00 (70) | -0.07 (77) | -0.02 (60) | 30.3 | non |
| Pullback EMA (actuelle) + filtre ATR · sortie BE | 243 | -0.05 | 0.91 | +0.02 (122) | -0.13 (121) | +0.05 (128) | -0.17 (115) | 42 | non |
| Prise de liquidité + filtre ATR · sortie PARTIAL · stop temps 24 h | 271 | -0.10 | 0.82 | +0.02 (111) | -0.19 (160) | -0.00 (144) | -0.22 (127) | 47.3 | non |
| Cassure range Asie + filtre ATR · sortie BE | 99 | -0.11 | 0.81 | -0.14 (42) | -0.09 (57) | -0.34 (52) | +0.15 (47) | 26.9 | non |
| Prise de liquidité + filtre ATR · sortie TRAIL · stop temps 24 h | 271 | -0.11 | 0.81 | -0.04 (113) | -0.16 (158) | +0.04 (147) | -0.29 (124) | 49.8 | non |
| Prise de liquidité + filtre ATR · sortie TRAIL | 257 | -0.12 | 0.81 | -0.11 (108) | -0.13 (149) | +0.03 (137) | -0.29 (120) | 51.7 | non |
| Prise de liquidité + filtre ATR · sortie PARTIAL | 256 | -0.13 | 0.79 | -0.12 (108) | -0.14 (148) | -0.02 (134) | -0.26 (122) | 51.3 | non |
| Prise de liquidité · sortie PARTIAL · stop temps 24 h | 337 | -0.16 | 0.73 | -0.09 (157) | -0.23 (180) | -0.09 (175) | -0.24 (162) | 70.6 | non |
| Prise de liquidité · sortie TRAIL | 322 | -0.17 | 0.74 | -0.18 (151) | -0.15 (171) | -0.05 (171) | -0.30 (151) | 72.5 | non |
| Prise de liquidité · sortie TRAIL · stop temps 24 h | 338 | -0.17 | 0.72 | -0.15 (162) | -0.20 (176) | -0.06 (180) | -0.31 (158) | 75.8 | non |
| Prise de liquidité + filtre ATR · sortie BE · stop temps 24 h | 271 | -0.19 | 0.68 | -0.10 (111) | -0.25 (160) | -0.10 (144) | -0.28 (127) | 67.8 | non |
| Prise de liquidité · sortie PARTIAL | 319 | -0.19 | 0.70 | -0.20 (148) | -0.19 (171) | -0.13 (165) | -0.26 (154) | 75.6 | non |
| Prise de liquidité + filtre ATR · sortie BE | 256 | -0.22 | 0.66 | -0.28 (108) | -0.17 (148) | -0.10 (134) | -0.34 (122) | 71.9 | non |
| Prise de liquidité · sortie BE · stop temps 24 h | 337 | -0.25 | 0.59 | -0.21 (157) | -0.29 (180) | -0.19 (175) | -0.32 (162) | 98.2 | non |
| Prise de liquidité · sortie BE | 319 | -0.28 | 0.58 | -0.34 (148) | -0.22 (171) | -0.22 (165) | -0.34 (154) | 101.9 | non |

Résultats passés, pas une garantie. Tester 72 variantes augmente le risque qu’une d’elles paraisse bonne par hasard : c’est pourquoi la 2e moitié sert de contrôle. Analyse et simulation, pas un conseil financier.
