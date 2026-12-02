"""Ligne de commande : une ronde sur chaque titre, en boucle si demandé."""

from __future__ import annotations

import argparse
import logging
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from .desk import RiskLimits, run_desk
from .llm import LLM, LLMError
from .market_data import MarketDataProvider, compute_snapshot
from .models import Decision
from .journal import EquityPoint, JournalEntry, load_journal, record_round, save_journal
from .paper_broker import equity, load_portfolio, mark_to_market, open_position, save_portfolio

logger = logging.getLogger("trading_desk")

DISCLAIMER = "Pas un conseil financier. Paper trading uniquement : aucun ordre réel n'est passé."


def format_decision(decision: Decision) -> str:
    lines = [f"=== {decision.ticker} ==="]
    lines += [f"  [{m.bot}] {m.text}" for m in decision.transcript]
    verdict = f"  >>> {decision.verdict.value}"
    if decision.entry is not None:
        verdict += (
            f" | entrée {decision.entry:.2f} objectif {decision.target:.2f} "
            f"stop {decision.stop:.2f} | taille {decision.position_pct:.1f} %"
        )
    lines.append(verdict)
    if decision.override_reason:
        lines.append(f"  (garde-fou : {decision.override_reason})")
    return "\n".join(lines)


def run_once(
    tickers: Sequence[str],
    provider: MarketDataProvider,
    llm: LLM,
    state_path: Path,
    limits: RiskLimits,
    initial_cash: float,
    now: datetime | None = None,
) -> str:
    now = now or datetime.now(timezone.utc)
    portfolio = load_portfolio(state_path, initial_cash)
    journal_path = state_path.with_name("journal.json")
    journal = load_journal(journal_path, initial_cash)
    entries: list[JournalEntry] = []
    prices: dict[str, float] = {}
    sections: list[str] = []

    for ticker in tickers:
        try:
            snapshot = compute_snapshot(ticker, provider.get_bars(ticker))
            prices[snapshot.ticker] = snapshot.last_price
            portfolio = mark_to_market(portfolio, {snapshot.ticker: snapshot.last_price}, now)
            decision = run_desk(snapshot, llm, limits)
        except (FileNotFoundError, ValueError, LLMError) as exc:
            logger.warning("%s ignoré : %s", ticker, exc)
            sections.append(f"=== {ticker} ===\n  Erreur : {exc}")
            entries.append(JournalEntry(time=now, ticker=ticker, error=str(exc)))
            continue
        portfolio = open_position(portfolio, decision, snapshot.last_price, now)
        sections.append(format_decision(decision))
        entries.append(
            JournalEntry(time=now, ticker=snapshot.ticker, price=snapshot.last_price, snapshot=snapshot, decision=decision)
        )

    save_portfolio(portfolio, state_path)
    point = EquityPoint(time=now, equity=equity(portfolio, prices))
    save_journal(record_round(journal, entries, point), journal_path)
    held = ", ".join(
        f"{p.ticker} {p.side.value} x{p.quantity:.2f} @ {p.entry:.2f}" for p in portfolio.positions
    ) or "aucune"
    realized = sum(t.pnl for t in portfolio.history)
    sections.append(
        f"--- Portefeuille : valeur {equity(portfolio, prices):,.2f} $ | cash {portfolio.cash:,.2f} $ "
        f"| P&L réalisé {realized:+,.2f} $ | positions : {held}"
    )
    return "\n\n".join(sections)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="trading-desk", description="Salle de marché IA (paper trading).")
    parser.add_argument("tickers", nargs="+", help="ex. AAPL NVDA BTC-USD")
    parser.add_argument("--data", choices=["yahoo", "csv"], default="yahoo")
    parser.add_argument("--csv-dir", type=Path, default=Path("data"))
    parser.add_argument("--state", type=Path, default=Path("desk_state/portfolio.json"))
    parser.add_argument("--cash", type=float, default=10_000.0, help="capital fictif de départ")
    parser.add_argument("--loop", type=int, default=0, help="secondes entre deux rondes (0 = une seule)")
    parser.add_argument("--model", default=None, help="modèle Claude (défaut : claude-opus-5-5)")
    parser.add_argument("--effort", default="medium", choices=["low", "medium", "high", "xhigh", "max"])
    parser.add_argument("--max-position", type=float, default=5.0, help="%% max du capital par trade")
    return parser


def main(argv: Sequence[str] | None = None) -> int:  # pragma: no cover - câblage
    from .llm import DEFAULT_MODEL, ClaudeLLM
    from .market_data import CsvProvider, YahooProvider

    args = build_parser().parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    provider = CsvProvider(args.csv_dir) if args.data == "csv" else YahooProvider()
    llm = ClaudeLLM(model=args.model or DEFAULT_MODEL, effort=args.effort)
    limits = RiskLimits(max_position_pct=args.max_position)

    print(DISCLAIMER)
    while True:
        print(run_once(args.tickers, provider, llm, args.state, limits, args.cash))
        if args.loop <= 0:
            return 0
        time.sleep(args.loop)
