"""Connexion OANDA v20 (REST) : prix, compte, ordres. Démo ou réel selon `live`.

Références (developer.oanda.com/rest-live-v20) :
- démo : https://api-fxpractice.oanda.com ; réel : https://api-fxtrade.oanda.com
- en-tête `Authorization: Bearer <jeton>` ; 120 requêtes/s max
- POST /v3/accounts/{id}/orders : 201 + orderFillTransaction (rempli) ou orderCancelTransaction
- GET /v3/accounts/{id}/instruments/{instrument}/candles ?price=M&granularity=M15&count=N
"""

from __future__ import annotations

import logging
import re
from datetime import datetime
from typing import Any

from .broker import ExecutionResult, SafetyLimits, units_for_risk
from .http_client import HttpClient, HttpError
from .models import Bar, ClosedTrade, Decision, Portfolio, Position, Side

logger = logging.getLogger("trading_desk.oanda")

PRACTICE_URL = "https://api-fxpractice.oanda.com"
LIVE_URL = "https://api-fxtrade.oanda.com"
CLOSED_TRADES_SHOWN = 50


def to_instrument(ticker: str) -> str:
    """XAUUSD -> XAU_USD ; EURUSD -> EUR_USD ; un nom déjà au format OANDA est gardé."""
    t = ticker.strip().upper()
    if "_" in t:
        return t
    if re.fullmatch(r"[A-Z]{6}", t):
        return f"{t[:3]}_{t[3:]}"
    raise ValueError(f"Instrument OANDA inconnu pour {ticker!r} (ex. XAUUSD, EURUSD)")


def from_instrument(instrument: str) -> str:
    return instrument.replace("_", "")


def parse_time(value: str) -> datetime:
    """RFC3339 d'OANDA (jusqu'à 9 décimales) -> datetime."""
    match = re.match(r"(.*T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$", value)
    if not match:
        return datetime.fromisoformat(value)
    base, frac, tz = match.groups()
    frac = (frac or "0")[:6].ljust(6, "0")
    return datetime.fromisoformat(f"{base}.{frac}{'+00:00' if tz == 'Z' else tz}")


class OandaClient:
    def __init__(self, http: HttpClient, token: str, account_id: str, live: bool):
        self.http = http
        self.account_id = account_id
        self.live = live
        self.base = LIVE_URL if live else PRACTICE_URL
        self._headers = {"Authorization": f"Bearer {token}"}
        self._specs: dict[str, dict] = {}

    def _call(self, method: str, path: str, params=None, body=None, ok=(200,)) -> Any:
        status, payload = self.http.request(method, self.base + path, headers=self._headers,
                                            params=params, json_body=body)
        if status not in ok:
            message = payload.get("errorMessage") if isinstance(payload, dict) else payload
            raise HttpError(status, f"OANDA {path.split('?')[0]} : {message}", payload)
        return payload

    def summary(self) -> dict:
        return self._call("GET", f"/v3/accounts/{self.account_id}/summary")["account"]

    def instrument_spec(self, instrument: str) -> dict:
        if instrument not in self._specs:
            data = self._call("GET", f"/v3/accounts/{self.account_id}/instruments",
                              params={"instruments": instrument})
            specs = data.get("instruments") or []
            if not specs:
                raise HttpError(404, f"{instrument} n'est pas négociable sur ce compte")
            self._specs[instrument] = specs[0]
        return self._specs[instrument]

    def candles(self, instrument: str, granularity: str = "M15", count: int = 60) -> list[dict]:
        data = self._call("GET", f"/v3/accounts/{self.account_id}/instruments/{instrument}/candles",
                          params={"price": "M", "granularity": granularity, "count": count})
        return data.get("candles", [])

    def trades(self, state: str = "OPEN", count: int = 50) -> list[dict]:
        return self._call("GET", f"/v3/accounts/{self.account_id}/trades",
                          params={"state": state, "count": count}).get("trades", [])

    def market_order(self, order: dict) -> tuple[int, dict]:
        status, payload = self.http.request("POST", f"{self.base}/v3/accounts/{self.account_id}/orders",
                                            headers=self._headers, json_body={"order": order})
        return status, payload if isinstance(payload, dict) else {}


class OandaProvider:
    """Bougies OANDA (prix au comptant du courtier, ex. XAU_USD)."""

    def __init__(self, client: OandaClient, granularity: str = "M15", count: int = 60):
        self.client = client
        self.granularity = granularity
        self.count = count

    def get_bars(self, ticker: str) -> list[Bar]:
        rows = self.client.candles(to_instrument(ticker), self.granularity, self.count)
        return [
            Bar(time=parse_time(c["time"]), open=float(c["mid"]["o"]), high=float(c["mid"]["h"]),
                low=float(c["mid"]["l"]), close=float(c["mid"]["c"]), volume=float(c.get("volume", 0)))
            for c in rows if "mid" in c
        ]


class OandaBroker:
    def __init__(self, client: OandaClient, limits: SafetyLimits):
        self.client = client
        self.limits = limits
        self.mode = "oanda-reel" if client.live else "oanda-demo"

    def portfolio(self) -> Portfolio:
        account = self.client.summary()
        positions = tuple(_position(t) for t in self.client.trades("OPEN"))
        history = tuple(_closed(t) for t in reversed(self.client.trades("CLOSED", CLOSED_TRADES_SHOWN))
                        if t.get("averageClosePrice"))
        return Portfolio(cash=float(account["balance"]), nav=float(account["NAV"]),
                         currency=account.get("currency", "USD"), positions=positions, history=history)

    def mark(self, prices: dict[str, float], now: datetime) -> None:
        """Rien à faire : stop et objectif sont des ordres posés chez OANDA."""

    def persist(self) -> None:
        """L'état vit chez OANDA."""

    def execute(self, decision: Decision, price: float, now: datetime) -> ExecutionResult:
        if decision.side is None or decision.stop is None or decision.target is None:
            return ExecutionResult(status="ignoré", detail="Décision sans plan complet.")
        instrument = to_instrument(decision.ticker)
        spec = self.client.instrument_spec(instrument)
        nav = float(self.client.summary()["NAV"])
        units = units_for_risk(
            nav, price, decision.stop, self.limits.risk_per_trade_pct, decision.position_pct,
            int(spec.get("tradeUnitsPrecision", 0)), float(spec.get("minimumTradeSize", 0)),
        )
        if units <= 0:
            return ExecutionResult(status="ignoré", detail=(
                f"Taille trop petite pour {instrument} avec ce capital et ce stop "
                f"(min {spec.get('minimumTradeSize')} unité)."))
        order = build_market_order(instrument, decision, units, price, int(spec.get("displayPrecision", 3)),
                                   int(spec.get("tradeUnitsPrecision", 0)), self.limits.max_slippage_pct)
        status, payload = self.client.market_order(order)
        return read_order_response(status, payload)


def build_market_order(
    instrument: str, decision: Decision, units: float, price: float, price_decimals: int,
    units_decimals: int, max_slippage_pct: float,
) -> dict:
    sign = 1 if decision.side is Side.ACHAT else -1
    slip = price * max_slippage_pct / 100
    bound = price + slip if sign > 0 else price - slip  # pire prix accepté
    fmt = f"{{:.{price_decimals}f}}"
    return {
        "type": "MARKET",
        "instrument": instrument,
        "units": f"{sign * units:.{units_decimals}f}",
        "timeInForce": "FOK",
        "positionFill": "DEFAULT",
        "priceBound": fmt.format(bound),
        "stopLossOnFill": {"price": fmt.format(decision.stop), "timeInForce": "GTC"},
        "takeProfitOnFill": {"price": fmt.format(decision.target), "timeInForce": "GTC"},
    }


def read_order_response(status: int, payload: dict) -> ExecutionResult:
    fill = payload.get("orderFillTransaction")
    if status == 201 and fill:
        opened = fill.get("tradeOpened") or {}
        return ExecutionResult(
            status="exécuté",
            detail=f"Ordre rempli chez OANDA (trade {opened.get('tradeID', '?')}).",
            order_id=fill.get("orderID") or fill.get("id"),
            units=abs(float(opened.get("units", fill.get("units", 0)))),
            price=float(opened.get("price", fill.get("price", 0)) or 0) or None,
        )
    cancel = payload.get("orderCancelTransaction")
    if cancel:
        return ExecutionResult(status="refusé", detail=f"Ordre annulé par OANDA : {cancel.get('reason', '?')}.")
    reject = payload.get("orderRejectTransaction") or {}
    reason = payload.get("errorMessage") or reject.get("rejectReason") or f"HTTP {status}"
    return ExecutionResult(status="refusé", detail=f"Ordre rejeté par OANDA : {reason}.")


def _position(t: dict) -> Position:
    units = float(t.get("currentUnits", t.get("initialUnits", 0)))
    price = float(t["price"])
    return Position(
        ticker=from_instrument(t["instrument"]),
        side=Side.ACHAT if units > 0 else Side.VENTE,
        quantity=abs(units),
        entry=price,
        target=float((t.get("takeProfitOrder") or {}).get("price", price)),
        stop=float((t.get("stopLossOrder") or {}).get("price", price)),
        opened_at=parse_time(t["openTime"]),
    )


def _closed(t: dict) -> ClosedTrade:
    units = float(t.get("initialUnits", 0))
    realized = float(t.get("realizedPL", 0))
    return ClosedTrade(
        ticker=from_instrument(t["instrument"]),
        side=Side.ACHAT if units > 0 else Side.VENTE,
        quantity=abs(units),
        entry=float(t["price"]),
        exit=float(t["averageClosePrice"]),
        reason="objectif" if realized > 0 else "stop",
        closed_at=parse_time(t.get("closeTime", t["openTime"])),
    )
