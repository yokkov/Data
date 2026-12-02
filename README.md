# Neonwave Copy Terminal

Interface néon « synthwave » d'un bot de copy-trading de memecoins Solana, **100 % simulée** (paper trading).

> ⚠️ Aucune connexion à un wallet, aucune clé privée, aucun ordre réel. Les trades sont tirés au hasard
> selon une distribution volontairement réaliste : l'espérance de gain après frais est **négative**,
> même avec les filtres de sécurité. Ce n'est pas un conseil financier.

## Lancer

Ouvre `app/index.html` dans un navigateur (aucune installation nécessaire).

Commandes du terminal intégré : `help`, `start`, `pause`, `step`, `reset`, `seed <n>`, `size <%>`.

## Structure

| Fichier | Rôle |
|---|---|
| `app/engine.js` | Moteur pur et déterministe (RNG seedé, génération de tokens, filtres, simulation des trades, stats). Fonctionne dans le navigateur et sous Node. |
| `app/app.js` | Interface : rendu, jauge ROI, graphique synthwave, radar, journal, commandes. |
| `app/index.html` | Page et styles. |
| `tests/engine.test.js` | Tests unitaires du moteur. |

## Tests

```bash
npm test
```
