# Data

Data service (Python 3.12+, managed with [uv](https://docs.astral.sh/uv/)).

## Setup

```bash
uv sync                 # create .venv and install dependencies
cp .env.example .env    # local settings (never commit .env)
```

## Run the API

```bash
uv run uvicorn data_service.api:create_app --factory --reload
```

Then open http://localhost:8000/health or the interactive docs at http://localhost:8000/docs.

Every response uses the same envelope: `{"success": bool, "data": ..., "error": str | null}`.

## Development

```bash
uv run pytest           # tests + coverage (fails under 80%)
uv run ruff check .     # lint
uv run ruff format .    # format
```

## Layout

```
src/data_service/   application package
  api.py            FastAPI app factory (create_app) and routes
  config.py         settings loaded and validated from environment variables
  responses.py      response envelope helpers (ok / fail)
tests/              pytest tests
```
