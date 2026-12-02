# Data

Data service. Project purpose still to be defined; update this file as code lands.

## Stack

- Python 3.12+, dependencies managed with `uv` (`pyproject.toml`, `uv.lock`).
- Source in `src/data_service/`, tests in `tests/` (pytest, coverage gate 80%).
- Lint/format with `ruff`. CI: `.github/workflows/ci.yml`.
- Commands: `uv sync`, `uv run pytest`, `uv run ruff check .`, `uv run ruff format .`.

## Tooling

- Claude Code loads the ECC plugin (`ecc@ecc`) from `.claude/settings.json`.
- Shared coding rules live in `.claude/rules/ecc/common/` (style, testing, security, git workflow).
- Durable project notes go in `.claude/memory.md`.

## Conventions

- Work on a feature branch and open a pull request into `main`.
- Never commit secrets: `.env` files are ignored by `.gitignore`.
- Add tests alongside new code (write the test first).
- Read configuration through `data_service.config.load_settings`, never `os.environ` directly.
