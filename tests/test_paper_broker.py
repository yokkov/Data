from pathlib import Path

import pytest

from tests.conftest import T0
from trading_desk.models import Decision, Portfolio, Side, Verdict
from trading_desk.paper_broker import (
    equity,
    load_portfolio,
    mark_to_market,
    open_position,
    save_portfolio,
)


def buy(ticker="ABC", pct=10.0) -> Decision:
    return Decision(ticker=ticker, verdict=Verdict.ACHETER, side=Side.ACHAT, entry=10.0, target=12.0, stop=9.0, position_pct=pct)


def test_open_position_spends_pct_of_equity_and_keeps_original():
    start = Portfolio(cash=10_000)

    after = open_position(start, buy(pct=10.0), price=10.0, now=T0)

    assert start.cash == 10_000 and start.positions == ()
    assert after.cash == pytest.approx(9_000)
    assert after.positions[0].quantity == pytest.approx(100)


def test_open_position_ignores_non_buy_and_duplicates():
    start = Portfolio(cash=10_000)
    wait = Decision(ticker="ABC", verdict=Verdict.ATTENDRE)

    assert open_position(start, wait, price=10.0, now=T0) == start
    once = open_position(start, buy(), price=10.0, now=T0)
    assert open_position(once, buy(), price=10.0, now=T0) == once


def test_open_position_skips_when_cash_insufficient():
    start = Portfolio(cash=0)
    assert open_position(start, buy(), price=10.0, now=T0) == start


def test_mark_to_market_closes_on_target_and_stop():
    p = open_position(Portfolio(cash=10_000), buy("AAA"), price=10.0, now=T0)
    p = open_position(p, buy("BBB"), price=10.0, now=T0)

    after = mark_to_market(p, {"AAA": 12.5, "BBB": 8.5}, now=T0)

    assert after.positions == ()
    reasons = {t.ticker: (t.reason, t.exit) for t in after.history}
    assert reasons == {"AAA": ("objectif", 12.0), "BBB": ("stop", 9.0)}
    assert after.cash == pytest.approx(10_000 + 100 * 2 - 90 * 1, rel=1e-3)


def test_mark_to_market_keeps_open_position_and_missing_prices():
    p = open_position(Portfolio(cash=10_000), buy(), price=10.0, now=T0)

    assert mark_to_market(p, {"ABC": 10.5}, now=T0) == p
    assert mark_to_market(p, {}, now=T0) == p


def test_equity_values_positions_at_market():
    p = open_position(Portfolio(cash=10_000), buy(), price=10.0, now=T0)

    assert equity(p, {"ABC": 11.0}) == pytest.approx(9_000 + 1_100)
    assert equity(p, {}) == pytest.approx(10_000)


def test_save_and_load_roundtrip(tmp_path: Path):
    path = tmp_path / "state" / "portfolio.json"
    p = mark_to_market(open_position(Portfolio(cash=10_000), buy(), 10.0, T0), {"ABC": 13}, T0)

    save_portfolio(p, path)

    assert load_portfolio(path, initial_cash=1) == p


def test_load_creates_fresh_portfolio_when_missing(tmp_path: Path):
    assert load_portfolio(tmp_path / "nope.json", initial_cash=5_000) == Portfolio(cash=5_000)


def sell(ticker="XAU", pct=10.0) -> Decision:
    from trading_desk.models import Side

    return Decision(ticker=ticker, verdict=Verdict.VENDRE, side=Side.VENTE, entry=100.0, target=90.0, stop=105.0, position_pct=pct)


def test_short_position_profits_when_price_falls_to_target():
    p = open_position(Portfolio(cash=10_000), sell(), price=100.0, now=T0)
    assert p.cash == pytest.approx(9_000)
    assert equity(p, {"XAU": 95.0}) == pytest.approx(10_000 + 10 * 5)

    after = mark_to_market(p, {"XAU": 89.0}, now=T0)

    trade = after.history[0]
    assert (trade.reason, trade.exit) == ("objectif", 90.0)
    assert trade.pnl == pytest.approx(100.0)
    assert after.cash == pytest.approx(10_100)


def test_short_position_stops_out_when_price_rises():
    p = open_position(Portfolio(cash=10_000), sell(), price=100.0, now=T0)

    after = mark_to_market(p, {"XAU": 106.0}, now=T0)

    assert after.history[0].reason == "stop"
    assert after.history[0].pnl == pytest.approx(-50.0)
    assert after.cash == pytest.approx(9_950)
    assert mark_to_market(p, {"XAU": 101.0}, now=T0) == p


def test_old_state_without_side_loads_as_long(tmp_path):
    path = tmp_path / "p.json"
    path.write_text('{"cash": 5, "positions": [{"ticker": "A", "quantity": 1, "entry": 10, "target": 12, "stop": 9, "opened_at": "2026-12-01T00:00:00Z"}], "history": []}')

    from trading_desk.models import Side

    assert load_portfolio(path, initial_cash=0).positions[0].side is Side.ACHAT
