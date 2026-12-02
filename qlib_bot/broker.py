"""Brokers: a dry-run broker (prints only) and Alpaca (paper trading by default).

Alpaca credentials come from the environment, never from code:
    ALPACA_API_KEY_ID, ALPACA_API_SECRET_KEY, ALPACA_BASE_URL (optional)
"""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from typing import Protocol

import requests

from qlib_bot.portfolio import Order

log = logging.getLogger(__name__)

PAPER_URL = "https://paper-api.alpaca.markets"
REQUEST_TIMEOUT_S = 15


class Broker(Protocol):
    def account_equity(self) -> float: ...
    def positions(self) -> dict[str, int]: ...
    def submit(self, order: Order) -> dict: ...


def to_broker_symbol(symbol: str) -> str:
    """Yahoo/Qlib use BRK-B, Alpaca uses BRK.B."""
    return symbol.upper().replace("-", ".")


def from_broker_symbol(symbol: str) -> str:
    return symbol.upper().replace(".", "-")


@dataclass
class DryRunBroker:
    """Simulated account: never sends anything anywhere."""

    equity: float = 100_000.0
    holdings: dict[str, int] = field(default_factory=dict)
    submitted: list[Order] = field(default_factory=list)

    def account_equity(self) -> float:
        return self.equity

    def positions(self) -> dict[str, int]:
        return dict(self.holdings)

    def submit(self, order: Order) -> dict:
        self.submitted.append(order)
        log.info("[dry-run] %s %d %s", order.side, order.qty, order.symbol)
        return {"status": "dry_run", "symbol": order.symbol, "side": order.side, "qty": order.qty}


class AlpacaBroker:
    def __init__(self, key_id: str, secret: str, base_url: str = PAPER_URL,
                 allow_live: bool = False, session: requests.Session | None = None):
        if not key_id or not secret:
            raise ValueError("Alpaca credentials missing (ALPACA_API_KEY_ID / ALPACA_API_SECRET_KEY)")
        base_url = base_url.rstrip("/")
        if base_url != PAPER_URL and not allow_live:
            raise PermissionError(
                f"Refusing to trade on {base_url}: only paper trading is enabled. "
                "Pass allow_live=True (CLI: --live-money) only if you accept real-money risk."
            )
        self.base_url = base_url
        self.session = session or requests.Session()
        self.session.headers.update({"APCA-API-KEY-ID": key_id, "APCA-API-SECRET-KEY": secret})

    @classmethod
    def from_env(cls, allow_live: bool = False) -> "AlpacaBroker":
        return cls(
            key_id=os.environ.get("ALPACA_API_KEY_ID", ""),
            secret=os.environ.get("ALPACA_API_SECRET_KEY", ""),
            base_url=os.environ.get("ALPACA_BASE_URL", PAPER_URL),
            allow_live=allow_live,
        )

    def _request(self, method: str, path: str, **kwargs):
        resp = self.session.request(method, f"{self.base_url}{path}", timeout=REQUEST_TIMEOUT_S, **kwargs)
        if resp.status_code >= 400:
            # Do not echo headers: they contain the API keys.
            raise RuntimeError(f"Alpaca {method} {path} failed ({resp.status_code}): {resp.text[:300]}")
        return resp.json()

    def account_equity(self) -> float:
        return float(self._request("GET", "/v2/account")["equity"])

    def positions(self) -> dict[str, int]:
        return {
            from_broker_symbol(p["symbol"]): int(float(p["qty"]))
            for p in self._request("GET", "/v2/positions")
        }

    def submit(self, order: Order) -> dict:
        payload = {
            "symbol": to_broker_symbol(order.symbol),
            "qty": str(order.qty),
            "side": order.side,
            "type": "market",
            "time_in_force": "day",
        }
        return self._request("POST", "/v2/orders", json=payload)
