"""Settings read from environment variables (GitHub secrets in production)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Mapping

from bonplan.ia import DEFAULT_BASE_URL, DEFAULT_MODEL
from bonplan.scoring import ScoringRules

ROOT = Path(__file__).resolve().parent.parent


class ConfigError(ValueError):
    pass


def _number(env: Mapping[str, str], name: str, default: float) -> float:
    raw = env.get(name, "").strip()
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} doit être un nombre (reçu {raw!r})") from exc


def _flag(env: Mapping[str, str], name: str, default: bool) -> bool:
    raw = env.get(name, "").strip().lower()
    if not raw:
        return default
    return raw in ("1", "true", "yes", "oui", "on")


@dataclass(frozen=True)
class Settings:
    telegram_token: str
    telegram_chat_id: str
    ebay_client_id: str
    ebay_client_secret: str
    enable_vinted: bool
    send_blocked: bool
    vinted_proxy_url: str
    max_alerts_per_run: int
    dry_run: bool
    cotes_path: Path
    state_path: Path
    rules: ScoringRules
    send_test: bool = False
    ia_api_key: str = ""
    ia_base_url: str = DEFAULT_BASE_URL
    ia_model: str = DEFAULT_MODEL

    @property
    def ebay_enabled(self) -> bool:
        return bool(self.ebay_client_id and self.ebay_client_secret)

    @property
    def ia_enabled(self) -> bool:
        return bool(self.ia_api_key)

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> "Settings":
        env = os.environ if env is None else env
        settings = cls(
            telegram_token=env.get("TELEGRAM_BOT_TOKEN", "").strip(),
            telegram_chat_id=env.get("TELEGRAM_CHAT_ID", "").strip(),
            ebay_client_id=env.get("EBAY_CLIENT_ID", "").strip(),
            ebay_client_secret=env.get("EBAY_CLIENT_SECRET", "").strip(),
            enable_vinted=_flag(env, "ENABLE_VINTED", True),
            send_blocked=_flag(env, "SEND_BLOCKED", True),
            vinted_proxy_url=env.get("VINTED_PROXY_URL", "").strip(),
            max_alerts_per_run=int(_number(env, "MAX_ALERTS_PER_RUN", 10)),
            dry_run=_flag(env, "DRY_RUN", False),
            cotes_path=Path(env.get("COTES_PATH") or ROOT / "config" / "cotes.yaml"),
            state_path=Path(env.get("STATE_PATH") or ROOT / ".state" / "seen.json"),
            rules=ScoringRules(
                excellent_margin=_number(env, "MARGE_EXCELLENT", 100),
                good_margin=_number(env, "MARGE_BON", 60),
                min_margin=_number(env, "MARGE_MIN", 30),
            ),
            send_test=_flag(env, "SEND_TEST", False),
            ia_api_key=env.get("ANTHROPIC_API_KEY", "").strip(),
            ia_base_url=env.get("ANTHROPIC_BASE_URL", "").strip() or DEFAULT_BASE_URL,
            ia_model=env.get("IA_MODEL", "").strip() or DEFAULT_MODEL,
        )
        settings.validate()
        return settings

    def validate(self) -> None:
        if not self.dry_run and not (self.telegram_token and self.telegram_chat_id):
            raise ConfigError("TELEGRAM_BOT_TOKEN et TELEGRAM_CHAT_ID sont requis (ou DRY_RUN=1)")
        if not self.ebay_enabled and not self.enable_vinted:
            raise ConfigError("Aucune source active : ajoute les clés eBay ou active Vinted")
        if self.max_alerts_per_run < 1:
            raise ConfigError("MAX_ALERTS_PER_RUN doit être au moins 1")
