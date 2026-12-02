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
        units = plan_units(nav, price, decision.stop, decision.position_pct, spec, self.limits)
        if units <= 0:
            risk = abs(price - decision.stop) * float(spec.get("minimumTradeSize", 1) or 1)
            return ExecutionResult(status="ignoré", detail=(
                f"Taille trop petite : 1 unité minimum de {instrument} risquerait {risk:.2f} $ avec ce stop, "
                f"au-delà de la limite (--risk {self.limits.risk_per_trade_pct} %, "
                f"--max-exposure {self.limits.max_exposure}x)."))
        order = build_market_order(instrument, decision, units, price, int(spec.get("displayPrecision", 3)),
                                   int(spec.get("tradeUnitsPrecision", 0)), self.limits.max_slippage_pct)
        status, payload = self.client.market_order(order)
        return read_order_response(status, payload)


RISK_BOT_SCALE = 5.0  # le bot Risque propose 0 à 5 : 5 = risque plein, 2 = 40 % du risque


def plan_units(nav: float, price: float, stop: float, bot_size: float, spec: dict, limits: SafetyLimits) -> float:
    """Taille CFD : la perte au stop ≤ --risk (modulée par le bot Risque), la valeur ≤ capital × --max-exposure."""
    conviction = max(0.0, min(1.0, bot_size / RISK_BOT_SCALE))
    return units_for_risk(
        nav, price, stop, limits.risk_per_trade_pct * conviction, limits.max_exposure * 100,
        int(spec.get("tradeUnitsPrecision", 0)), float(spec.get("minimumTradeSize", 0) or 0),
    )


def _fr(amount: float) -> str:
    return f"{amount:,.2f}".replace(",", " ").replace(".", ",")


def account_check(client: OandaClient, ticker: str, limits: SafetyLimits) -> str:
    """Vérification en lecture seule : compte, instrument, tailles possibles. Ne passe aucun ordre."""
    account = client.summary()
    instrument = to_instrument(ticker)
    spec = client.instrument_spec(instrument)
    candles = client.candles(instrument, "M1", 1)
    price = float(candles[-1]["mid"]["c"]) if candles else 0.0
    nav = float(account["NAV"])
    currency = account.get("currency", "?")
    minimum = spec.get("minimumTradeSize", "?")
    lines = [
        f"Compte OANDA {'RÉEL' if client.live else 'DÉMO'} {client.account_id}",
        f"Valeur : {_fr(nav)} {currency} (solde {_fr(float(account['balance']))}, "
        f"marge disponible {_fr(float(account.get('marginAvailable', 0)))})",
        f"{instrument} : dernier prix {price:.{int(spec.get('displayPrecision', 3))}f} · taille minimum {minimum} unité"
        f" · marge {float(spec.get('marginRate', 0)) * 100:g} %",
        f"Avec --risk {limits.risk_per_trade_pct} % et --max-exposure {limits.max_exposure}x :",
    ]
    for distance in (5, 10, 20, 40):
        units = plan_units(nav, price, price - distance, RISK_BOT_SCALE, spec, limits) if price else 0
        lines.append(f"  stop à {distance} $ du prix → {units:g} unité(s)" + ("  (pas de trade possible)" if not units else ""))
    lines.append("Aucun ordre n'a été passé.")
    return "\n".join(lines)


def main(argv=None) -> int:  # pragma: no cover - câblage
    import argparse
    import os

    from .http_client import UrllibClient

    parser = argparse.ArgumentParser(prog="trading-desk-oanda", description="Vérifie la connexion OANDA (lecture seule).")
    parser.add_argument("ticker", nargs="?", default="XAUUSD")
    parser.add_argument("--reel", action="store_true", help="vérifier le compte réel au lieu du démo")
    parser.add_argument("--risk", type=float, default=0.5)
    parser.add_argument("--max-exposure", type=float, default=1.0)
    args = parser.parse_args(argv)
    token, account = os.environ.get("OANDA_API_TOKEN"), os.environ.get("OANDA_ACCOUNT_ID")
    if not token or not account:
        print("Définis d'abord OANDA_API_TOKEN et OANDA_ACCOUNT_ID.")
        return 2
    client = OandaClient(UrllibClient(), token=token, account_id=account, live=args.reel)
    try:
        print(account_check(client, args.ticker, SafetyLimits(risk_per_trade_pct=args.risk, max_exposure=args.max_exposure)))
    except HttpError as exc:
        print(f"Échec : {exc}")
        if exc.status == 401:
            print("Jeton refusé : vérifie qu'il correspond bien à ce type de compte (démo ou réel).")
        return 1
    return 0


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


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
