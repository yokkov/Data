from datetime import timedelta
from pathlib import Path

import pytest

from tests.conftest import T0
from tests.test_intel import FakeHttp
from trading_desk.broker import (
    LIVE_CONFIRMATION,
    PaperBroker,
    SafetyLimits,
    day_start_equity,
    make_broker,
    safety_block,
    units_for_risk,
)
from trading_desk.journal import EquityPoint
from trading_desk.models import Decision, Portfolio, Position, Side, Verdict
from trading_desk.oanda import (
    OandaBroker,
    OandaClient,
    OandaProvider,
    build_market_order,
    parse_time,
    read_order_response,
    to_instrument,
)

SELL = Decision(ticker="XAUUSD", verdict=Verdict.VENDRE, side=Side.VENTE, entry=2650, target=2620, stop=2665, position_pct=5)


def test_units_for_risk_caps_loss_at_risk_pct():
    units = units_for_risk(nav=10_000, entry=2650, stop=2665, risk_pct=0.5, max_notional_pct=100, units_precision=2)

    assert units == pytest.approx(3.33)
    assert units * 15 <= 50


def test_units_for_risk_capped_by_notional_and_minimum():
    assert units_for_risk(10_000, 2650, 2665, 0.5, 5, units_precision=2) == pytest.approx(0.18)
    assert units_for_risk(1_000, 2650, 2665, 0.5, 5, units_precision=0, minimum=1) == 0.0
    assert units_for_risk(1_000, 2650, 2650, 0.5, 5) == 0.0


def test_safety_block_rules(tmp_path: Path):
    limits = SafetyLimits(daily_loss_limit_pct=2.0, kill_switch=tmp_path / "STOP")
    empty = Portfolio(cash=10_000)

    assert safety_block(SELL, empty, 9_850, 10_000, limits) is None
    assert "Perte du jour" in safety_block(SELL, empty, 9_790, 10_000, limits)
    held = Portfolio(cash=0, positions=(Position(ticker="XAUUSD", quantity=1, entry=1, target=2, stop=0.5, opened_at=T0),))
    assert "déjà ouverte" in safety_block(SELL, held, 10_000, None, limits)
    (tmp_path / "STOP").write_text("")
    assert "Arrêt d'urgence" in safety_block(SELL, empty, 10_000, 10_000, limits)


def test_day_start_equity_picks_first_point_of_today():
    curve = [EquityPoint(time=T0 - timedelta(days=1), equity=1), EquityPoint(time=T0, equity=2),
             EquityPoint(time=T0 + timedelta(hours=1), equity=3)]

    assert day_start_equity(curve, T0 + timedelta(hours=2)) == 2
    assert day_start_equity([], T0) is None


def test_paper_broker_executes_and_persists(tmp_path: Path):
    broker = PaperBroker(tmp_path / "p.json", 10_000, SafetyLimits())

    result = broker.execute(SELL, 2650, T0)
    broker.mark({"XAUUSD": 2619}, T0)
    broker.persist()

    assert result.status == "exécuté"
    assert broker.portfolio().history[0].reason == "objectif"
    assert (tmp_path / "p.json").exists()
    no_plan = Decision(ticker="X", verdict=Verdict.ATTENDRE)
    assert broker.execute(no_plan, 1, T0).status == "ignoré"


def test_make_broker_refuses_live_without_confirmation(tmp_path: Path):
    env = {"OANDA_API_TOKEN": "t", "OANDA_ACCOUNT_ID": "a"}

    with pytest.raises(PermissionError, match="RÉEL"):
        make_broker("oanda-reel", tmp_path / "p.json", 1, SafetyLimits(), env=env)
    with pytest.raises(PermissionError, match="OANDA_API_TOKEN"):
        make_broker("oanda-demo", tmp_path / "p.json", 1, SafetyLimits(), env={})
    with pytest.raises(ValueError):
        make_broker("binance", tmp_path / "p.json", 1, SafetyLimits(), env=env)

    live = make_broker("oanda-reel", tmp_path / "p.json", 1, SafetyLimits(),
                       env={**env, "TRADING_DESK_LIVE": LIVE_CONFIRMATION}, http=FakeHttp())
    demo = make_broker("oanda-demo", tmp_path / "p.json", 1, SafetyLimits(), env=env, http=FakeHttp())
    assert live.mode == "oanda-reel" and live.client.base == "https://api-fxtrade.oanda.com"
    assert demo.mode == "oanda-demo" and demo.client.base == "https://api-fxpractice.oanda.com"
    assert make_broker("paper", tmp_path / "p.json", 1, SafetyLimits()).mode == "paper"


def test_instrument_names_and_time_parsing():
    assert to_instrument("xauusd") == "XAU_USD" and to_instrument("XAU_USD") == "XAU_USD"
    with pytest.raises(ValueError):
        to_instrument("GC=F")
    t = parse_time("2026-12-01T14:30:00.123456789Z")
    assert (t.microsecond, t.utcoffset().total_seconds()) == (123456, 0)
    assert parse_time("2026-12-01T14:30:00Z").hour == 14
    assert parse_time("2026-12-01").day == 1


def test_build_market_order_for_short_with_bounds():
    order = build_market_order("XAU_USD", SELL, 3.0, 2650.0, 3, 0, 0.1)

    assert order["units"] == "-3"
    assert order["priceBound"] == "2647.350"
    assert order["stopLossOnFill"]["price"] == "2665.000"
    assert order["takeProfitOnFill"]["price"] == "2620.000"
    assert order["timeInForce"] == "FOK" and order["type"] == "MARKET"


def test_read_order_response_variants():
    filled = read_order_response(201, {"orderFillTransaction": {"orderID": "7", "units": "-3", "price": "2649.9",
                                                                "tradeOpened": {"tradeID": "8", "units": "-3", "price": "2649.9"}}})
    assert (filled.status, filled.order_id, filled.units, filled.price) == ("exécuté", "7", 3.0, 2649.9)
    cancelled = read_order_response(201, {"orderCancelTransaction": {"reason": "BOUNDS_VIOLATION"}})
    assert cancelled.status == "refusé" and "BOUNDS_VIOLATION" in cancelled.detail
    rejected = read_order_response(400, {"errorMessage": "Insufficient margin"})
    assert "Insufficient margin" in rejected.detail
    assert "HTTP 404" in read_order_response(404, {}).detail


def oanda_http():
    summary = (200, {"account": {"balance": "10000.0", "NAV": "10012.5", "currency": "EUR"}})
    spec = (200, {"instruments": [{"name": "XAU_USD", "displayPrecision": 3, "tradeUnitsPrecision": 0, "minimumTradeSize": "1"}]})
    fill = (201, {"orderFillTransaction": {"orderID": "11", "tradeOpened": {"tradeID": "12", "units": "-3", "price": "2650.1"}}})
    return FakeHttp(spec, summary, fill)


def test_oanda_broker_sizes_and_sends_order():
    http = oanda_http()
    broker = OandaBroker(OandaClient(http, token="secret", account_id="001-1", live=False), SafetyLimits())

    result = broker.execute(SELL, 2650.0, T0)

    assert result.status == "exécuté" and result.units == 3
    order_call = http.calls[2]
    assert order_call["url"] == "https://api-fxpractice.oanda.com/v3/accounts/001-1/orders"
    assert order_call["headers"]["Authorization"] == "Bearer secret"
    assert order_call["body"]["order"]["units"] == "-3"


def test_oanda_broker_skips_when_size_below_minimum():
    http = oanda_http()
    broker = OandaBroker(OandaClient(http, token="t", account_id="a", live=False), SafetyLimits())

    result = broker.execute(SELL.model_copy(update={"position_pct": 1}), 2650.0, T0)

    assert result.status == "ignoré" and "trop petite" in result.detail
    assert len(http.calls) == 2


def test_oanda_broker_portfolio_from_account():
    open_trade = {"instrument": "XAU_USD", "price": "2650.0", "openTime": "2026-12-01T14:30:00.000000000Z",
                  "currentUnits": "-2", "takeProfitOrder": {"price": "2620.0"}, "stopLossOrder": {"price": "2665.0"}}
    closed = {"instrument": "XAU_USD", "price": "2600.0", "openTime": "2026-12-01T10:00:00Z", "initialUnits": "1",
              "averageClosePrice": "2640.0", "realizedPL": "40.0", "closeTime": "2026-12-01T12:00:00Z"}
    http = FakeHttp(
        (200, {"account": {"balance": "10040.0", "NAV": "10050.0", "currency": "EUR"}}),
        (200, {"trades": [open_trade]}),
        (200, {"trades": [closed, {"instrument": "XAU_USD", "price": "1", "openTime": "2026-12-01T09:00:00Z"}]}),
    )
    broker = OandaBroker(OandaClient(http, token="t", account_id="a", live=True), SafetyLimits())

    p = broker.portfolio()

    assert (p.nav, p.cash, p.currency) == (10050.0, 10040.0, "EUR")
    assert p.positions[0].side is Side.VENTE and p.positions[0].quantity == 2 and p.positions[0].stop == 2665
    assert p.history[0].pnl == pytest.approx(40) and p.history[0].reason == "objectif"
    assert http.calls[2]["params"]["state"] == "CLOSED"
    broker.mark({}, T0)
    broker.persist()


def test_oanda_errors_and_provider():
    client = OandaClient(FakeHttp((401, {"errorMessage": "Insufficient authorization"}), (200, {"instruments": []})),
                         token="t", account_id="a", live=False)
    from trading_desk.http_client import HttpError

    with pytest.raises(HttpError, match="Insufficient authorization"):
        client.summary()
    with pytest.raises(HttpError, match="pas négociable"):
        client.instrument_spec("XAU_USD")

    candles = {"candles": [{"time": "2026-12-01T14:30:00.000000000Z", "volume": 120, "complete": True,
                            "mid": {"o": "2650.0", "h": "2652.0", "l": "2649.0", "c": "2651.0"}}, {"time": "x"}]}
    http = FakeHttp((200, candles))
    bars = OandaProvider(OandaClient(http, token="t", account_id="a", live=False)).get_bars("XAUUSD")
    assert [(b.close, b.volume) for b in bars] == [(2651.0, 120.0)]
    assert http.calls[0]["url"].endswith("/v3/accounts/a/instruments/XAU_USD/candles")
    assert http.calls[0]["params"] == {"price": "M", "granularity": "M15", "count": 60}


def test_oanda_broker_requires_full_plan():
    broker = OandaBroker(OandaClient(FakeHttp(), token="t", account_id="a", live=False), SafetyLimits())

    assert broker.execute(Decision(ticker="XAUUSD", verdict=Verdict.ATTENDRE), 1, T0).status == "ignoré"


def test_oanda_size_follows_risk_not_capital_committed():
    from trading_desk.oanda import plan_units

    spec = {"tradeUnitsPrecision": 0, "minimumTradeSize": "1"}
    limits = SafetyLimits(risk_per_trade_pct=0.5, max_exposure=1.0)

    # 5 000 $ de capital, or à 3 628 $, stop à 15 $ : 1 once risque 15 $ (0,3 %) et vaut 0,73x le capital.
    assert plan_units(5_000, 3628.0, 3613.0, 5.0, spec, limits) == 1
    # Le bot Risque à 2/5 réduit le risque à 0,2 % : 10 $ < 15 $, on ne trade pas.
    assert plan_units(5_000, 3628.0, 3613.0, 2.0, spec, limits) == 0
    # Exposition plafonnée à 1x le capital : 3 000 $ ne suffisent pas pour 1 once à 3 628 $.
    assert plan_units(3_000, 3628.0, 3613.0, 5.0, spec, limits) == 0
    assert plan_units(3_000, 3628.0, 3613.0, 5.0, spec, SafetyLimits(max_exposure=2.0)) == 1


def test_account_check_reports_what_is_possible():
    from trading_desk.oanda import account_check

    http = FakeHttp(
        (200, {"account": {"balance": "5000.0", "NAV": "5000.0", "currency": "EUR", "marginAvailable": "5000.0"}}),
        (200, {"instruments": [{"name": "XAU_USD", "displayPrecision": 3, "tradeUnitsPrecision": 0,
                                "minimumTradeSize": "1", "marginRate": "0.05"}]}),
        (200, {"candles": [{"time": "2026-12-02T11:00:00Z", "volume": 10, "complete": False,
                            "mid": {"o": "3620", "h": "3630", "l": "3615", "c": "3628.0"}}]}),
    )
    client = OandaClient(http, token="t", account_id="101-004-1-001", live=False)

    text = account_check(client, "XAUUSD", SafetyLimits())

    assert "DÉMO" in text and "5 000,00 EUR" in text
    assert "3628.000" in text and "minimum 1" in text
    assert "1 once" in text or "1 unité" in text
    assert all(c["method"] == "GET" for c in http.calls)
