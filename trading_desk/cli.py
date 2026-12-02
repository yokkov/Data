"""Ligne de commande : une ronde sur chaque titre, en boucle si demandé."""

from __future__ import annotations

import argparse
import logging
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from .broker import Broker, ExecutionResult, SafetyLimits, day_start_equity, make_broker, safety_block
from .desk import DeskContext, RiskLimits, run_desk
from .http_client import HttpError
from .intel import IntelRepository, imminent_events, macro_context
from .llm import LLM, LLMError
from .market_data import MarketDataProvider, compute_snapshot
from .models import Decision
from .journal import EquityPoint, JournalEntry, load_journal, record_round, save_journal
from .paper_broker import equity, save_portfolio

logger = logging.getLogger("trading_desk")

DISCLAIMERS = {
    "paper": "Paper trading : aucun ordre réel n'est passé.",
    "oanda-demo": "Compte DÉMO OANDA : vrais ordres, argent fictif.",
    "oanda-reel": "!!! COMPTE RÉEL OANDA : VRAI ARGENT. Arrêt d'urgence : crée le fichier desk_state/STOP !!!",
}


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
    broker: Broker,
    state_dir: Path,
    limits: RiskLimits,
    initial_cash: float,
    safety: SafetyLimits | None = None,
    intel: IntelRepository | None = None,
    now: datetime | None = None,
) -> str:
    """Une ronde : prix -> bots -> garde-fous -> sécurités -> ordre -> journal."""
    now = now or datetime.now(timezone.utc)
    safety = safety or SafetyLimits(kill_switch=state_dir / "STOP")
    journal_path = state_dir / "journal.json"
    journal = load_journal(journal_path, initial_cash)
    context = _context(intel, now, limits)
    entries: list[JournalEntry] = []
    prices: dict[str, float] = {}
    sections: list[str] = []

    for ticker in tickers:
        try:
            snapshot = compute_snapshot(ticker, provider.get_bars(ticker))
            prices[snapshot.ticker] = snapshot.last_price
            broker.mark({snapshot.ticker: snapshot.last_price}, now)
            decision = run_desk(snapshot, llm, limits, context)
        except (FileNotFoundError, ValueError, LLMError, HttpError) as exc:
            logger.warning("%s ignoré : %s", ticker, exc)
            sections.append(f"=== {ticker} ===\n  Erreur : {exc}")
            entries.append(JournalEntry(time=now, ticker=ticker, error=str(exc)))
            continue
        execution = _execute(broker, decision, snapshot.last_price, journal, safety, now)
        if intel is not None and decision.transcript and len(decision.transcript) > 1:
            intel.add_news(snapshot.ticker, decision.transcript[1].text, now)
        text = format_decision(decision)
        if execution:
            text += f"\n  [{broker.mode}] {execution.status} : {execution.detail}"
        sections.append(text)
        entries.append(JournalEntry(time=now, ticker=snapshot.ticker, price=snapshot.last_price,
                                    snapshot=snapshot, decision=decision, execution=execution))

    broker.persist()
    portfolio = broker.portfolio()
    save_portfolio(portfolio, state_dir / "portfolio.json")
    point = EquityPoint(time=now, equity=equity(portfolio, prices))
    journal = record_round(journal, entries, point).model_copy(update={"broker_mode": broker.mode})
    save_journal(journal, journal_path)
    sections.append(_summary(portfolio, prices, broker.mode))
    return "\n\n".join(sections)


def _context(intel: IntelRepository | None, now: datetime, limits: RiskLimits) -> DeskContext:
    if intel is None:
        return DeskContext()
    return DeskContext(macro=macro_context(intel, now),
                       imminent_events=tuple(imminent_events(intel, now, limits.event_blackout_min)))


def _execute(broker, decision, price, journal, safety, now) -> ExecutionResult | None:
    if decision.side is None:
        return None
    portfolio = broker.portfolio()
    current = equity(portfolio, {})
    block = safety_block(decision, portfolio, current, day_start_equity(journal.equity_curve, now), safety)
    if block:
        return ExecutionResult(status="ignoré", detail=block)
    try:
        return broker.execute(decision, price, now)
    except HttpError as exc:
        logger.error("Ordre non passé : %s", exc)
        return ExecutionResult(status="refusé", detail=str(exc))


def _summary(portfolio, prices, mode: str) -> str:
    held = ", ".join(
        f"{p.ticker} {p.side.value} x{p.quantity:.2f} @ {p.entry:.2f}" for p in portfolio.positions
    ) or "aucune"
    realized = sum(t.pnl for t in portfolio.history)
    return (
        f"--- [{mode}] Portefeuille : valeur {equity(portfolio, prices):,.2f} {portfolio.currency} "
        f"| cash {portfolio.cash:,.2f} | P&L réalisé {realized:+,.2f} | positions : {held}"
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="trading-desk", description="Salle de marché IA.")
    parser.add_argument("tickers", nargs="+", help="ex. XAUUSD EURUSD")
    parser.add_argument("--broker", choices=["paper", "oanda-demo", "oanda-reel"], default="paper",
                        help="paper (simulé, défaut), oanda-demo (compte démo), oanda-reel (VRAI ARGENT)")
    parser.add_argument("--data", choices=["auto", "yahoo", "csv", "oanda"], default="auto",
                        help="auto = prix OANDA si courtier OANDA, sinon Yahoo")
    parser.add_argument("--csv-dir", type=Path, default=Path("data"))
    parser.add_argument("--state-dir", type=Path, default=Path("desk_state"))
    parser.add_argument("--cash", type=float, default=10_000.0, help="capital fictif de départ (paper)")
    parser.add_argument("--loop", type=int, default=0, help="secondes entre deux rondes (0 = une seule)")
    parser.add_argument("--model", default=None, help="modèle Claude (défaut : claude-opus-5-5)")
    parser.add_argument("--effort", default="medium", choices=["low", "medium", "high", "xhigh", "max"])
    parser.add_argument("--max-position", type=float, default=5.0, help="%% max du capital engagé par trade")
    parser.add_argument("--risk", type=float, default=0.5, help="%% du capital perdu au maximum si le stop saute")
    parser.add_argument("--max-exposure", type=float, default=1.0,
                        help="valeur max des positions en multiple du capital (1 = sans effet de levier)")
    parser.add_argument("--daily-loss", type=float, default=2.0, help="%% de perte du jour qui stoppe les trades")
    parser.add_argument("--no-intel", action="store_true", help="sans base macro (emploi US, calendrier, news)")
    parser.add_argument("--intel-every", type=float, default=6.0, help="heures entre deux mises à jour de la base")
    return parser


def main(argv: Sequence[str] | None = None) -> int:  # pragma: no cover - câblage
    import os
    from datetime import timedelta

    from .http_client import UrllibClient
    from .intel import is_stale, refresh_intel
    from .llm import DEFAULT_MODEL, ClaudeLLM
    from .market_data import CsvProvider, YahooProvider

    args = build_parser().parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    state_dir: Path = args.state_dir
    safety = SafetyLimits(risk_per_trade_pct=args.risk, daily_loss_limit_pct=args.daily_loss,
                          max_exposure=args.max_exposure, kill_switch=state_dir / "STOP")
    try:
        broker = make_broker(args.broker, state_dir / "portfolio.json", args.cash, safety)
    except (PermissionError, ValueError) as exc:
        print(f"Impossible de démarrer : {exc}")
        return 2

    data = args.data if args.data != "auto" else ("oanda" if args.broker != "paper" else "yahoo")
    if data == "oanda":
        if args.broker == "paper":
            print("--data oanda demande --broker oanda-demo ou oanda-reel (pour le jeton).")
            return 2
        from .oanda import OandaProvider

        provider = OandaProvider(broker.client)
    else:
        provider = CsvProvider(args.csv_dir) if data == "csv" else YahooProvider()

    llm = ClaudeLLM(model=args.model or DEFAULT_MODEL, effort=args.effort)
    limits = RiskLimits(max_position_pct=args.max_position)
    intel = None if args.no_intel else IntelRepository(state_dir / "desk.db")
    http = UrllibClient()

    print("Pas un conseil financier. " + DISCLAIMERS[broker.mode])
    while True:
        now = datetime.now(timezone.utc)
        if intel is not None and is_stale(intel, now, timedelta(hours=args.intel_every)):
            report = refresh_intel(intel, http, llm, now, os.environ.get("FRED_API_KEY"),
                                   os.environ.get("BLS_API_KEY"))
            print("Base mise à jour : " + ", ".join(f"{k} {v}" for k, v in report.items()))
        print(run_once(args.tickers, provider, llm, broker, state_dir, limits, args.cash, safety, intel, now))
        if args.loop <= 0:
            return 0
        time.sleep(args.loop)
