# Data

Data service. First project: `terminal/` — XAU/USD decision-support terminal (React 19 + Vite, Express server, TypeScript).
See `terminal/README.md` for how it works.

## terminal/

- Run: `cd terminal && npm install && npm run dev` (needs `TWELVE_DATA_API_KEY` for real candles; DEMO mode otherwise).
- Test: `npm test` (node:test via tsx, files `src/**/*.test.ts`). Typecheck: `npm run lint`.
- Trading logic lives in pure functions under `src/engine/` — keep it there and test it; UI components stay thin.
- Never present synthetic data as market data: the DEMO badge and the "no setup detected" states must stay honest.

## Tooling

- Claude Code loads the ECC plugin (`ecc@ecc`) from `.claude/settings.json`.
- Shared coding rules live in `.claude/rules/ecc/common/` (style, testing, security, git workflow).
- Durable project notes go in `.claude/memory.md`.

## Conventions

- Work on a feature branch and open a pull request into `main`.
- Never commit secrets: `.env` files are ignored by `.gitignore`.
- Add tests alongside new code.
