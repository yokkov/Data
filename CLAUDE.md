# Data

Data service: a stock management HTTP API (FastAPI + SQLite) for a single owner, meant to be used by a personal app. Manages products and stock movements.

## Stack

- Python 3.12+, dependencies managed with `uv` (`pyproject.toml`, `uv.lock`).
- Source in `src/data_service/`, tests in `tests/` (pytest, coverage gate 80%).
- API: FastAPI app built by `data_service.api.create_app()`; run with `uv run uvicorn data_service.api:create_app --factory --reload`.
- Storage: SQLite via stdlib `sqlite3` (`data_service.db`), accessed only through `ProductRepository` (`products/repository.py`). Always use parameterized queries.
- Auth: single API key (`API_KEY` env var, `X-API-Key` header) on every route except `/health`.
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
- Product quantity changes only through stock movements (atomic update + history row); never allow negative stock.
