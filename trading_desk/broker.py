"""Courtiers : papier (simulé) ou OANDA (démo / réel), avec les sécurités communes.

Sécurités appliquées AVANT tout ordre, quel que soit le courtier :
- fichier d'arrêt d'urgence (desk_state/STOP) : plus aucune nouvelle position ;
- perte du jour au-delà de la limite : plus aucune nouvelle position jusqu'à demain (UTC) ;
- une seule position à la fois par titre ;
- taille calculée sur le risque : si le stop est touché, on perd au plus X % du capital.
"""

from __future__ import annotations

import math
import os
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Protocol, Sequence

from .journal import EquityPoint
from .models import Decision, ExecutionResult, Portfolio
from .paper_broker import load_portfolio, mark_to_market, open_position, save_portfolio

LIVE_CONFIRMATION = "JE-COMPRENDS-LES-RISQUES"


@dataclass(frozen=True)
class SafetyLimits:
    risk_per_trade_pct: float = 0.5
    daily_loss_limit_pct: float = 2.0
    max_slippage_pct: float = 0.15
    max_exposure: float = 1.0  # valeur des positions ≤ capital × ce multiple (effet de levier max)
    kill_switch: Path = Path("desk_state/STOP")


class Broker(Protocol):
    mode: str

    def portfolio(self) -> Portfolio: ...

    def mark(self, prices: dict[str, float], now: datetime) -> None: ...

    def execute(self, decision: Decision, price: float, now: datetime) -> ExecutionResult: ...

    def persist(self) -> None: ...


def units_for_risk(
    nav: float,
    entry: float,
    stop: float,
    risk_pct: float,
    max_notional_pct: float,
    units_precision: int = 6,
    minimum: float = 0.0,
) -> float:
    """Taille telle qu'un stop touché coûte au plus `risk_pct` % du capital, plafonnée en valeur."""
    distance = abs(entry - stop)
    if nav <= 0 or entry <= 0 or distance <= 0:
        return 0.0
    by_risk = nav * risk_pct / 100 / distance
    by_notional = nav * max_notional_pct / 100 / entry
    step = 10 ** -units_precision
    units = math.floor(min(by_risk, by_notional) / step) * step
    units = round(units, units_precision)
    return units if units >= max(minimum, step) else 0.0


def day_start_equity(curve: Sequence[EquityPoint], now: datetime) -> float | None:
    today = now.date()
    return next((p.equity for p in curve if p.time.date() == today), None)


def safety_block(
    decision: Decision,
    portfolio: Portfolio,
    current_equity: float,
    start_of_day: float | None,
    limits: SafetyLimits,
) -> str | None:
    if limits.kill_switch.exists():
        return f"Arrêt d'urgence actif ({limits.kill_switch}). Supprime le fichier pour reprendre."
    if start_of_day and start_of_day > 0:
        loss_pct = (start_of_day - current_equity) / start_of_day * 100
        if loss_pct >= limits.daily_loss_limit_pct:
            return f"Perte du jour {loss_pct:.2f} % ≥ limite {limits.daily_loss_limit_pct} % : plus de trade aujourd'hui."
    if any(p.ticker == decision.ticker for p in portfolio.positions):
        return f"Une position {decision.ticker} est déjà ouverte."
    return None


class PaperBroker:
    """Portefeuille fictif, fichier JSON local."""

    mode = "paper"

    def __init__(self, state_path: Path, initial_cash: float, limits: SafetyLimits):
        self.state_path = state_path
        self.limits = limits
        self._portfolio = load_portfolio(state_path, initial_cash)

    def portfolio(self) -> Portfolio:
        return self._portfolio

    def mark(self, prices: dict[str, float], now: datetime) -> None:
        self._portfolio = mark_to_market(self._portfolio, prices, now)

    def execute(self, decision: Decision, price: float, now: datetime) -> ExecutionResult:
        before = self._portfolio
        self._portfolio = open_position(before, decision, price, now)
        if self._portfolio is before:
            return ExecutionResult(status="ignoré", detail="Pas de cash disponible ou décision sans plan.")
        opened = self._portfolio.positions[-1]
        return ExecutionResult(status="exécuté", detail="Position fictive ouverte.", units=opened.quantity, price=price)

    def persist(self) -> None:
        save_portfolio(self._portfolio, self.state_path)


def make_broker(
    mode: str,
    state_path: Path,
    initial_cash: float,
    limits: SafetyLimits,
    env: dict[str, str] | None = None,
    http=None,
) -> Broker:
    """Crée le courtier demandé. Le réel exige une confirmation explicite dans l'environnement."""
    env = dict(os.environ) if env is None else env
    if mode == "paper":
        return PaperBroker(state_path, initial_cash, limits)
    if mode not in ("oanda-demo", "oanda-reel"):
        raise ValueError(f"Courtier inconnu : {mode}")
    live = mode == "oanda-reel"
    if live and env.get("TRADING_DESK_LIVE") != LIVE_CONFIRMATION:
        raise PermissionError(
            "Mode RÉEL refusé : définis TRADING_DESK_LIVE=" + LIVE_CONFIRMATION
            + " pour confirmer que tu trades avec de l'argent réel."
        )
    token, account = env.get("OANDA_API_TOKEN"), env.get("OANDA_ACCOUNT_ID")
    if not token or not account:
        raise PermissionError("Il manque OANDA_API_TOKEN ou OANDA_ACCOUNT_ID dans l'environnement.")
    from .http_client import UrllibClient
    from .oanda import OandaBroker, OandaClient

    client = OandaClient(http or UrllibClient(), token=token, account_id=account, live=live)
    return OandaBroker(client, limits)
