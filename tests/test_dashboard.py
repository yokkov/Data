import json
import threading
import urllib.error
import urllib.request
from datetime import timedelta
from pathlib import Path

import pytest

from tests.conftest import T0
from trading_desk.dashboard import build_state, make_server
from trading_desk.journal import EquityPoint, Journal, JournalEntry, record_round, save_journal
from trading_desk.models import ClosedTrade, Decision, DeskMessage, Portfolio, Position, Side, Verdict
from trading_desk.paper_broker import save_portfolio


def sample():
    portfolio = Portfolio(
        cash=9_000,
        positions=(Position(ticker="XAUUSD", side=Side.VENTE, quantity=0.5, entry=2650, target=2620, stop=2665, opened_at=T0),),
        history=(
            ClosedTrade(ticker="XAUUSD", side=Side.ACHAT, quantity=1, entry=2600, exit=2640, reason="objectif", closed_at=T0),
            ClosedTrade(ticker="XAUUSD", side=Side.VENTE, quantity=1, entry=2640, exit=2650, reason="stop", closed_at=T0 + timedelta(hours=1)),
        ),
    )
    decision = Decision(ticker="XAUUSD", verdict=Verdict.VENDRE, side=Side.VENTE, entry=2650, target=2620, stop=2665,
                        position_pct=3, transcript=(DeskMessage(bot="Scanner", text="Amplitude x3"),))
    journal = Journal(initial_cash=10_000)
    journal = record_round(journal, [], EquityPoint(time=T0, equity=10_000))
    journal = record_round(
        journal,
        [JournalEntry(time=T0 + timedelta(hours=2), ticker="XAUUSD", price=2640, decision=decision)],
        EquityPoint(time=T0 + timedelta(hours=2), equity=10_035),
    )
    return portfolio, journal


def test_build_state_summarises_performance():
    state = build_state(*sample())

    assert state["equity"] == pytest.approx(10_035)
    assert state["pnl"] == pytest.approx(35)
    assert state["roi"] == pytest.approx(1.0035)
    assert state["win_rate"] == pytest.approx(0.5)
    assert state["best_trade"] == pytest.approx(40) and state["worst_trade"] == pytest.approx(-10)
    assert state["trades_closed"] == 2
    assert [p["v"] for p in state["curve"]] == [10_000, 10_035]


def test_build_state_values_open_position_at_last_price():
    position = build_state(*sample())["positions"][0]

    assert position["side"] == "VENTE"
    assert position["last_price"] == 2640
    assert position["unrealized"] == pytest.approx(5.0)


def test_build_state_exposes_latest_decision_and_tape():
    state = build_state(*sample())

    assert state["latest"]["decision"]["verdict"] == "VENDRE"
    assert state["latest"]["decision"]["transcript"][0]["bot"] == "Scanner"
    kinds = [e["kind"] for e in state["tape"]]
    assert kinds[0] == "VENDRE"
    assert {"stop", "objectif"} <= set(kinds)


def test_build_state_on_empty_journal():
    state = build_state(Portfolio(cash=10_000), Journal(initial_cash=10_000))

    assert state["equity"] == 10_000 and state["pnl"] == 0
    assert state["win_rate"] is None and state["best_trade"] is None
    assert state["latest"] is None and state["curve"] == []


@pytest.fixture
def server(tmp_path: Path):
    portfolio, journal = sample()
    save_portfolio(portfolio, tmp_path / "portfolio.json")
    save_journal(journal, tmp_path / "journal.json")
    httpd = make_server(tmp_path, host="127.0.0.1", port=0)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}"
    httpd.shutdown()
    httpd.server_close()


def test_server_serves_page_and_state(server):
    page = urllib.request.urlopen(server + "/").read().decode()
    state = json.loads(urllib.request.urlopen(server + "/api/state").read())

    assert "<title>" in page
    assert state["equity"] == pytest.approx(10_035)


def test_server_rejects_other_paths(server):
    for path in ["/portfolio.json", "/../journal.json", "/api/other"]:
        with pytest.raises(urllib.error.HTTPError) as err:
            urllib.request.urlopen(server + path)
        assert err.value.code == 404


def test_state_includes_mode_intel_and_execution(tmp_path: Path):
    from trading_desk.intel import IntelRepository, Observation
    from trading_desk.models import ExecutionResult

    portfolio, journal = sample()
    last = journal.entries[-1].model_copy(update={"execution": ExecutionResult(status="exécuté", detail="Ordre rempli chez OANDA.")})
    journal = journal.model_copy(update={"entries": (last,), "broker_mode": "oanda-demo"})
    save_portfolio(portfolio, tmp_path / "portfolio.json")
    save_journal(journal, tmp_path / "journal.json")
    repo = IntelRepository(tmp_path / "desk.db")
    repo.upsert_observations([Observation(series_id="LNS14000000", period="2026-10", value=4.1, label="Chômage", source="BLS")], T0)
    repo.close()
    httpd = make_server(tmp_path, port=0)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    try:
        state = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{httpd.server_address[1]}/api/state").read())
    finally:
        httpd.shutdown()
        httpd.server_close()

    assert state["broker_mode"] == "oanda-demo"
    assert state["intel"]["macro"][0]["value"] == 4.1
    assert "Ordre rempli" in state["tape"][0]["text"]
