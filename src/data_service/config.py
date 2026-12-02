"""Application settings loaded from environment variables."""

import os
from collections.abc import Mapping
from dataclasses import dataclass, field

APP_ENVS = frozenset({"development", "test", "production"})
LOG_LEVELS = frozenset({"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"})

DEFAULT_APP_ENV = "development"
DEFAULT_LOG_LEVEL = "INFO"
DEFAULT_DATABASE_PATH = "data/stock.db"
DEFAULT_RATE_LIMIT_PER_MINUTE = 120
MIN_API_KEY_LENGTH = 16


@dataclass(frozen=True)
class Settings:
    api_key: str = field(repr=False)
    app_env: str = DEFAULT_APP_ENV
    log_level: str = DEFAULT_LOG_LEVEL
    database_path: str = DEFAULT_DATABASE_PATH
    rate_limit_per_minute: int = DEFAULT_RATE_LIMIT_PER_MINUTE


def _validated(name: str, value: str, allowed: frozenset[str]) -> str:
    if value not in allowed:
        choices = ", ".join(sorted(allowed))
        raise ValueError(f"{name} must be one of: {choices} (got {value!r})")
    return value


def _api_key(raw: str) -> str:
    key = raw.strip()
    if len(key) < MIN_API_KEY_LENGTH:
        raise ValueError(f"API_KEY must be set and at least {MIN_API_KEY_LENGTH} characters long")
    return key


def _positive_int(name: str, raw: str) -> int:
    try:
        value = int(raw)
    except ValueError:
        raise ValueError(f"{name} must be a positive integer (got {raw!r})") from None
    if value < 1:
        raise ValueError(f"{name} must be a positive integer (got {raw!r})")
    return value


def load_settings(environ: Mapping[str, str] | None = None) -> Settings:
    """Build validated settings from `environ` (defaults to the process environment)."""
    env = os.environ if environ is None else environ
    app_env = env.get("APP_ENV", DEFAULT_APP_ENV).strip().lower()
    log_level = env.get("LOG_LEVEL", DEFAULT_LOG_LEVEL).strip().upper()
    rate_limit = env.get("RATE_LIMIT_PER_MINUTE", str(DEFAULT_RATE_LIMIT_PER_MINUTE))
    return Settings(
        api_key=_api_key(env.get("API_KEY", "")),
        app_env=_validated("APP_ENV", app_env, APP_ENVS),
        log_level=_validated("LOG_LEVEL", log_level, LOG_LEVELS),
        database_path=env.get("DATABASE_PATH", DEFAULT_DATABASE_PATH).strip(),
        rate_limit_per_minute=_positive_int("RATE_LIMIT_PER_MINUTE", rate_limit.strip()),
    )
