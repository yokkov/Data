# Data

Bot « bons plans iPhone » : scanne eBay (Browse API) et Vinted, note les annonces /10 selon la marge vs `config/cotes.yaml`, envoie les alertes sur Telegram. Python 3.13, `requests` + `PyYAML`, tests `pytest` (`python -m pytest --cov`). Exécuté toutes les 15 min par `.github/workflows/alertes.yml`.

## Language

- Always reply to the user in French.

## Tooling

- Claude Code loads the ECC plugin (`ecc@ecc`), UI UX Pro Max (`ui-ux-pro-max@ui-ux-pro-max-skill`), the Instagram agent skills (`instagram-agent@instagram-agent-skill`) and Superpowers (`superpowers@superpowers-marketplace`) from `.claude/settings.json`.
- Shared coding rules live in `.claude/rules/ecc/common/` (style, testing, security, git workflow).
- Durable project notes go in `.claude/memory.md`.

## Conventions

- Work on a feature branch and open a pull request into `main`.
- Never commit secrets: `.env` files are ignored by `.gitignore`.
- Add tests alongside new code once a stack is chosen.
