# Data

Bot « bons plans iPhone » : scanne eBay (Browse API) et Vinted, note les annonces /10 selon la marge vs `config/cotes.yaml`, envoie les alertes sur Telegram. Python 3.13, `requests` + `PyYAML`, tests `pytest` (`python -m pytest --cov`). Exécuté toutes les 15 min par `.github/workflows/alertes.yml`, qui publie ensuite sur GitHub Pages (`/bonplans/`) le tableau de bord `tableau/` (React + Astryx, tests `node --test tests/*.test.ts`) à partir du journal `annonces.json`.

## Language

- Always reply to the user in French.

## Tooling

- Claude Code loads the ECC plugin (`ecc@ecc`), UI UX Pro Max (`ui-ux-pro-max@ui-ux-pro-max-skill`), the Instagram agent skills (`instagram-agent@instagram-agent-skill`), Astryx, the Meta design system (`astryx@astryx`, CLI `npm i -g @astryxdesign/cli`) and treg, the agent tools registry (`treg@treg`, hosted MCP server `https://treg.to/mcp/`, pay per call) from `.claude/settings.json`.
- Shared coding rules live in `.claude/rules/ecc/common/` (style, testing, security, git workflow).
- Durable project notes go in `.claude/memory.md`.

## Conventions

- Work on a feature branch and open a pull request into `main`.
- Never commit secrets: `.env` files are ignored by `.gitignore`.
- Add tests alongside new code once a stack is chosen.
