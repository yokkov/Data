"""Tableau de bord web local : `python -m trading_desk.dashboard`.

Sert la page et `/api/state` (lecture seule des fichiers d'état). N'écoute que sur
127.0.0.1 par défaut : rien n'est exposé sur le réseau sans le demander.
"""

from __future__ import annotations

import argparse
import json
import logging
import sqlite3
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib import resources
from pathlib import Path
from typing import Any, Sequence

from .intel import IntelRepository, dashboard_payload
from .journal import Journal, JournalEntry, load_journal
from .models import Portfolio, signed_pnl
from .paper_broker import load_portfolio

logger = logging.getLogger("trading_desk.dashboard")

DEFAULT_PORT = 8765
TAPE_LENGTH = 40


def build_state(portfolio: Portfolio, journal: Journal, intel: dict | None = None) -> dict[str, Any]:
    """Résumé JSON de tout ce que la page affiche."""
    initial = journal.initial_cash
    equity = journal.equity_curve[-1].equity if journal.equity_curve else portfolio.cash
    pnls = [t.pnl for t in portfolio.history]
    wins = [p for p in pnls if p > 0]
    latest = next((e for e in reversed(journal.entries) if e.decision is not None), None)

    return {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "broker_mode": journal.broker_mode,
        "currency": portfolio.currency,
        "intel": intel,
        "initial_cash": initial,
        "equity": equity,
        "cash": portfolio.cash,
        "pnl": equity - initial,
        "roi": equity / initial if initial else None,
        "since": journal.equity_curve[0].time.isoformat() if journal.equity_curve else None,
        "realized": sum(pnls),
        "win_rate": len(wins) / len(pnls) if pnls else None,
        "best_trade": max(pnls) if pnls else None,
        "worst_trade": min(pnls) if pnls else None,
        "trades_closed": len(pnls),
        "curve": [{"t": p.time.isoformat(), "v": p.equity} for p in journal.equity_curve],
        "positions": _positions(portfolio, _last_prices(journal.entries)),
        "latest": latest.model_dump(mode="json") if latest else None,
        "tape": _tape(portfolio, journal.entries),
    }


def _last_prices(entries: Sequence[JournalEntry]) -> dict[str, float]:
    return {e.ticker: e.price for e in entries if e.price is not None}


def _positions(portfolio: Portfolio, prices: dict[str, float]) -> list[dict[str, Any]]:
    rows = []
    for p in portfolio.positions:
        price = prices.get(p.ticker, p.entry)
        rows.append(
            {
                **p.model_dump(mode="json"),
                "last_price": price,
                "unrealized": signed_pnl(p.side, p.entry, price, p.quantity),
            }
        )
    return rows


def _tape(portfolio: Portfolio, entries: Sequence[JournalEntry]) -> list[dict[str, Any]]:
    events: list[dict[str, Any]] = []
    for e in entries:
        if e.error:
            events.append({"t": e.time.isoformat(), "ticker": e.ticker, "kind": "ERREUR", "text": e.error})
        elif e.decision:
            text = e.decision.override_reason or (e.decision.transcript[-1].text if e.decision.transcript else "")
            if e.execution:
                text = f"{text} · ordre {e.execution.status} : {e.execution.detail}"
            events.append({"t": e.time.isoformat(), "ticker": e.ticker, "kind": e.decision.verdict.value,
                           "text": text, "price": e.price})
    for t in portfolio.history:
        events.append({"t": t.closed_at.isoformat(), "ticker": t.ticker, "kind": t.reason,
                       "text": f"{t.side.value} {t.entry:.2f} → {t.exit:.2f}", "pnl": t.pnl})
    events.sort(key=lambda ev: ev["t"], reverse=True)
    return events[:TAPE_LENGTH]


def _intel(db_path: Path) -> dict | None:
    if not db_path.is_file():
        return None
    repo = IntelRepository(db_path)
    try:
        return dashboard_payload(repo, datetime.now(timezone.utc))
    finally:
        repo.close()


def _page() -> bytes:
    return resources.files("trading_desk").joinpath("static/dashboard.html").read_bytes()


def make_server(state_dir: Path, host: str = "127.0.0.1", port: int = DEFAULT_PORT) -> ThreadingHTTPServer:
    portfolio_path = state_dir / "portfolio.json"
    journal_path = state_dir / "journal.json"
    db_path = state_dir / "desk.db"

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802 - nom imposé par http.server
            route = self.path.split("?", 1)[0]
            if route in ("/", "/index.html"):
                self._send(HTTPStatus.OK, "text/html; charset=utf-8", _page())
            elif route == "/api/state":
                self._send_state()
            else:
                self._send(HTTPStatus.NOT_FOUND, "text/plain; charset=utf-8", b"Introuvable")

        def _send_state(self) -> None:
            try:
                journal = load_journal(journal_path, initial_cash=0)
                portfolio = load_portfolio(portfolio_path, initial_cash=journal.initial_cash)
                body = json.dumps(build_state(portfolio, journal, _intel(db_path))).encode()
            except (OSError, ValueError, sqlite3.Error) as exc:
                logger.error("Lecture de l'état impossible : %s", exc)
                body = json.dumps({"error": "État illisible, voir les logs du serveur."}).encode()
                self._send(HTTPStatus.INTERNAL_SERVER_ERROR, "application/json", body)
                return
            self._send(HTTPStatus.OK, "application/json", body)

        def _send(self, status: HTTPStatus, content_type: str, body: bytes) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, fmt: str, *args: Any) -> None:
            logger.debug(fmt, *args)

    return ThreadingHTTPServer((host, port), Handler)


def main(argv: Sequence[str] | None = None) -> int:  # pragma: no cover - câblage
    parser = argparse.ArgumentParser(prog="trading-desk-dashboard", description="Tableau de bord du desk.")
    parser.add_argument("--state-dir", type=Path, default=Path("desk_state"))
    parser.add_argument("--host", default="127.0.0.1", help="0.0.0.0 pour l'ouvrir depuis ton téléphone (réseau local)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    server = make_server(args.state_dir, args.host, args.port)
    print(f"Tableau de bord : http://{args.host}:{server.server_address[1]}  (Ctrl+C pour arrêter)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
