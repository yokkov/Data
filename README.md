# Data

Data service (Python 3.12+, managed with [uv](https://docs.astral.sh/uv/)).

## Setup

```bash
uv sync                 # create .venv and install dependencies
cp .env.example .env    # local settings (never commit .env)
```

## Development

```bash
uv run pytest           # tests + coverage (fails under 80%)
uv run ruff check .     # lint
uv run ruff format .    # format
```

## Layout

```
src/data_service/   application package
  config.py         settings loaded and validated from environment variables
tests/              pytest tests
```
