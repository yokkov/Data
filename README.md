# Data

Stock management API: products and stock movements (Python 3.12+, managed with [uv](https://docs.astral.sh/uv/)).

## Setup

```bash
uv sync                 # create .venv and install dependencies
cp .env.example .env    # then set API_KEY (never commit .env)
```

## Run the API

```bash
set -a; source .env; set +a
uv run uvicorn data_service.api:create_app --factory --reload
```

Then open http://localhost:8000/health or the interactive docs at http://localhost:8000/docs.

Every response uses the same envelope:
`{"success": bool, "data": ..., "error": str | null, "meta": {...} | null}`.

### Endpoints

All `/products` endpoints require the header `X-API-Key: <API_KEY>`. Prices are in cents.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness check (public) |
| GET | `/products?limit=&offset=&q=&low_stock_below=` | List products (paginated, search by name/SKU, low-stock filter) |
| POST | `/products` | Create a product (`sku`, `name`, `price_cents`, optional `quantity`) |
| GET | `/products/{id}` | Get one product |
| PATCH | `/products/{id}` | Change `sku`, `name` or `price_cents` |
| DELETE | `/products/{id}` | Delete a product and its stock history |
| POST | `/products/{id}/stock-movements` | Stock in (`delta` > 0) or out (`delta` < 0), with optional `reason` |
| GET | `/products/{id}/stock-movements` | Stock history, newest first |

Quantity only changes through stock movements, and can never go below zero (409).
Requests are rate-limited per client IP (`RATE_LIMIT_PER_MINUTE`, 429 when exceeded).

## Development

```bash
uv run pytest           # tests + coverage (fails under 80%)
uv run ruff check .     # lint
uv run ruff format .    # format
```

## Layout

```
src/data_service/   application package
  api.py            FastAPI app factory (create_app), error handlers, rate limiting
  config.py         settings loaded and validated from environment variables
  db.py             SQLite connection and schema
  products/         product models, repository (SQLite) and routes
  rate_limit.py     in-memory sliding-window rate limiter
  responses.py      response envelope helpers (ok / fail / page_meta)
  security.py       API key check
tests/              pytest tests
```
