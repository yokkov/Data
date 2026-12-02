"""Courtier fictif : ouvre/ferme des positions sur papier. Fonctions pures, aucun ordre réel."""

from __future__ import annotations

import json
import os
import tempfile
from datetime import datetime
from pathlib import Path

from .models import ClosedTrade, Decision, Portfolio, Position, Side, signed_pnl

# Achat comme vente : on bloque `quantité × entrée` (mise ou marge) à l'ouverture,
# et on rend `mise + P&L` à la clôture.


def _position_value(position: Position, price: float) -> float:
    return position.quantity * position.entry + signed_pnl(
        position.side, position.entry, price, position.quantity
    )


def equity(portfolio: Portfolio, prices: dict[str, float]) -> float:
    held = sum(_position_value(p, prices.get(p.ticker, p.entry)) for p in portfolio.positions)
    return portfolio.cash + held


def open_position(portfolio: Portfolio, decision: Decision, price: float, now: datetime) -> Portfolio:
    if decision.side is None or decision.stop is None or decision.target is None:
        return portfolio
    if any(p.ticker == decision.ticker for p in portfolio.positions):
        return portfolio

    budget = equity(portfolio, {}) * decision.position_pct / 100
    budget = min(budget, portfolio.cash)
    if budget <= 0 or price <= 0:
        return portfolio

    position = Position(
        ticker=decision.ticker,
        side=decision.side,
        quantity=budget / price,
        entry=price,
        target=decision.target,
        stop=decision.stop,
        opened_at=now,
    )
    return portfolio.model_copy(
        update={"cash": portfolio.cash - budget, "positions": (*portfolio.positions, position)}
    )


def mark_to_market(portfolio: Portfolio, prices: dict[str, float], now: datetime) -> Portfolio:
    """Ferme les positions dont le stop ou l'objectif est touché (exécution au niveau prévu)."""
    still_open: list[Position] = []
    closed: list[ClosedTrade] = []
    for position in portfolio.positions:
        price = prices.get(position.ticker)
        exit_info = _exit_for(position, price)
        if exit_info is None:
            still_open.append(position)
            continue
        level, reason = exit_info
        closed.append(
            ClosedTrade(
                ticker=position.ticker,
                side=position.side,
                quantity=position.quantity,
                entry=position.entry,
                exit=level,
                reason=reason,
                closed_at=now,
            )
        )
    if not closed:
        return portfolio
    proceeds = sum(t.quantity * t.entry + t.pnl for t in closed)
    return portfolio.model_copy(
        update={
            "cash": portfolio.cash + proceeds,
            "positions": tuple(still_open),
            "history": (*portfolio.history, *closed),
        }
    )


def _exit_for(position: Position, price: float | None) -> tuple[float, str] | None:
    if price is None:
        return None
    direction = 1 if position.side is Side.ACHAT else -1
    if (price - position.stop) * direction <= 0:
        return position.stop, "stop"
    if (price - position.target) * direction >= 0:
        return position.target, "objectif"
    return None


def load_portfolio(path: Path, initial_cash: float) -> Portfolio:
    if not path.is_file():
        return Portfolio(cash=initial_cash)
    return Portfolio.model_validate_json(path.read_text())


def save_portfolio(portfolio: Portfolio, path: Path) -> None:
    """Écriture atomique pour ne jamais laisser un fichier à moitié écrit."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    with os.fdopen(fd, "w") as handle:
        json.dump(json.loads(portfolio.model_dump_json()), handle, indent=2)
    os.replace(tmp, path)
