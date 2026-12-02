"""Historique des rondes : courbe de valeur et décisions, pour le tableau de bord."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Sequence

from .models import Decision, ExecutionResult, Frozen, MarketSnapshot
from .storage import atomic_write_text

MAX_ENTRIES = 200
MAX_POINTS = 2000


class EquityPoint(Frozen):
    time: datetime
    equity: float


class JournalEntry(Frozen):
    time: datetime
    ticker: str
    price: float | None = None
    snapshot: MarketSnapshot | None = None
    decision: Decision | None = None
    execution: ExecutionResult | None = None
    error: str | None = None


class Journal(Frozen):
    initial_cash: float
    broker_mode: str = "paper"
    equity_curve: tuple[EquityPoint, ...] = ()
    entries: tuple[JournalEntry, ...] = ()


def record_round(
    journal: Journal,
    entries: Sequence[JournalEntry],
    point: EquityPoint,
    max_entries: int = MAX_ENTRIES,
    max_points: int = MAX_POINTS,
) -> Journal:
    return journal.model_copy(
        update={
            "entries": (*journal.entries, *entries)[-max_entries:],
            "equity_curve": (*journal.equity_curve, point)[-max_points:],
        }
    )


def load_journal(path: Path, initial_cash: float) -> Journal:
    if not path.is_file():
        return Journal(initial_cash=initial_cash)
    return Journal.model_validate_json(path.read_text())


def save_journal(journal: Journal, path: Path) -> None:
    atomic_write_text(path, journal.model_dump_json(indent=2))
