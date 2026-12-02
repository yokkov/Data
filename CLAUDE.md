# Data

Data service: an HTTP API built with FastAPI. The data it manages is still to be defined; update this file as code lands.

## Stack

- Python 3.12+, dependencies managed with `uv` (`pyproject.toml`, `uv.lock`).
- Source in `src/data_service/`, tests in `tests/` (pytest, coverage gate 80%).
- API: FastAPI app built by `data_service.api.create_app()`; run with `uv run uvicorn data_service.api:create_app --factory --reload`.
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
- Every API response uses the envelope from `data_service.responses` (`ok(...)` / `fail(...)`).
