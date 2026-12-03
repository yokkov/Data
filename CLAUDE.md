# Data

Data service. The project purpose and stack are still to be defined; update this file as code lands.

## Tooling

- Claude Code loads the ECC plugin (`ecc@ecc`) from `.claude/settings.json`.
- Shared coding rules live in `.claude/rules/ecc/common/` (style, testing, security, git workflow).
- Durable project notes go in `.claude/memory.md`.

## Conventions

- Work on a feature branch and open a pull request into `main`.
- Never commit secrets: `.env` files are ignored by `.gitignore`.
- Add tests alongside new code once a stack is chosen.

## Vendored references

- `vendor/public-apis/` — git submodule of [public-apis/public-apis](https://github.com/public-apis/public-apis), a curated list of free public APIs (see its `README.md`). After cloning, run `git submodule update --init` to fetch it; update with `git submodule update --remote vendor/public-apis`.
