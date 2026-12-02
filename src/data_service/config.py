"""Application settings loaded from environment variables."""

import os
from collections.abc import Mapping
from dataclasses import dataclass

APP_ENVS = frozenset({"development", "test", "production"})
LOG_LEVELS = frozenset({"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"})

DEFAULT_APP_ENV = "development"
DEFAULT_LOG_LEVEL = "INFO"


@dataclass(frozen=True)
class Settings:
    app_env: str
    log_level: str


def _validated(name: str, value: str, allowed: frozenset[str]) -> str:
    if value not in allowed:
        choices = ", ".join(sorted(allowed))
        raise ValueError(f"{name} must be one of: {choices} (got {value!r})")
    return value


def load_settings(environ: Mapping[str, str] | None = None) -> Settings:
    """Build validated settings from `environ` (defaults to the process environment)."""
    env = os.environ if environ is None else environ
    app_env = env.get("APP_ENV", DEFAULT_APP_ENV).strip().lower()
    log_level = env.get("LOG_LEVEL", DEFAULT_LOG_LEVEL).strip().upper()
    return Settings(
        app_env=_validated("APP_ENV", app_env, APP_ENVS),
        log_level=_validated("LOG_LEVEL", log_level, LOG_LEVELS),
    )
