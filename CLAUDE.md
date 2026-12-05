# Data

Data service. The project purpose and stack are still to be defined; update this file as code lands.

## Language

- Always reply to the user in French.

## Tooling

- Claude Code loads the ECC plugin (`ecc@ecc`), UI UX Pro Max (`ui-ux-pro-max@ui-ux-pro-max-skill`) and swift-lsp (`swift-lsp@claude-plugins-official`) from `.claude/settings.json`.
- Shared coding rules live in `.claude/rules/ecc/common/` (style, testing, security, git workflow).
- Durable project notes go in `.claude/memory.md`.

## Conventions

- Work on a feature branch and open a pull request into `main`.
- Never commit secrets: `.env` files are ignored by `.gitignore`.
- Add tests alongside new code once a stack is chosen.
