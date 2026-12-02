# Project memory

Durable notes and decisions for this repository. Add an entry when a decision is made.

## Decisions

- 2026-12-02: Installed ECC (plugin `ecc@ecc`, v2.2.3) at project scope, with the common rule pack.
- 2026-12-02: Chose Python 3.12+ with uv, pytest (80% coverage gate), ruff and GitHub Actions CI. Package `data_service` in `src/` layout.
- 2026-12-02: The service is an HTTP API built with FastAPI (app factory `create_app`, response envelope `{success, data, error}`). Starts with `/health` only.
- 2026-12-02: Domain = stock management for one owner (+ a future app). SQLite via stdlib sqlite3 behind a repository; API key auth (X-API-Key); in-memory per-IP rate limit; prices in cents; quantity only changes via stock movements, never negative.
