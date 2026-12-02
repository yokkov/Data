# Data

Data service. First component: `terminal/`, a static XAU/USD-only institutional trading terminal
(vanilla HTML/CSS/ES modules, no dependencies). See `terminal/README.md`.

- Run: `cd terminal && npm start`; tests: `npm test` (node:test), coverage: `npm run coverage`.
- Pure logic lives in `terminal/js/` modules (engine, smc, macro, risk, parser, metrics, backtest); DOM code in `app.js`, `ui.js`, `chart.js`, `tape.js`.

## Tooling

- Claude Code loads the ECC plugin (`ecc@ecc`) from `.claude/settings.json`.
- Shared coding rules live in `.claude/rules/ecc/common/` (style, testing, security, git workflow).
- Durable project notes go in `.claude/memory.md`.

## Conventions

- Work on a feature branch and open a pull request into `main`.
- Never commit secrets: `.env` files are ignored by `.gitignore`.
- Add tests alongside new code (`terminal/tests/*.test.mjs`).
