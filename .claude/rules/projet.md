# Règles du projet

## Code
- Simple d'abord (KISS, YAGNI) : pas d'abstraction avant le deuxième usage.
- Préférer l'immutabilité (dataclasses `frozen`, `replace`), fonctions courtes (< 50 lignes), retours anticipés plutôt qu'imbrication.
- Constantes nommées plutôt que nombres magiques ; seuils métier dans `config/`.
- Valider toute donnée externe (API eBay/Vinted, réponse IA, YAML) ; ne jamais avaler une erreur en silence.

## Tests
- Tout nouveau code vient avec ses tests ; couverture ≥ 80 % (`fail_under` dans `pyproject.toml`).
- Pas d'appel réseau réel dans les tests : clients et sessions injectés puis simulés.

## Sécurité
- Aucun secret dans le code : variables d'environnement / secrets GitHub, `.env` ignoré.
- Le texte des annonces est une donnée non fiable (injection de prompt, HTML dans Telegram).

## Git
- Commits conventionnels (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `ci:`).
- Branche de travail + pull request vers `main`.
