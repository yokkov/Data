import pytest

from qlib_bot.broker import (
    PAPER_URL,
    AlpacaBroker,
    DryRunBroker,
    from_broker_symbol,
    to_broker_symbol,
)
from qlib_bot.portfolio import Order


class FakeResponse:
    def __init__(self, status_code, payload):
        self.status_code = status_code
        self._payload = payload
        self.text = str(payload)

    def json(self):
        return self._payload


class FakeSession:
    def __init__(self, responses):
        self.headers = {}
        self.calls = []
        self._responses = responses

    def request(self, method, url, timeout=None, **kwargs):
        self.calls.append((method, url, kwargs))
        return self._responses[(method, url.removeprefix(PAPER_URL))]


def test_symbol_mapping_round_trip():
    assert to_broker_symbol("brk-b") == "BRK.B"
    assert from_broker_symbol("BRK.B") == "BRK-B"


def test_dry_run_broker_records_orders_without_side_effects():
    broker = DryRunBroker(equity=1000.0, holdings={"A": 3})

    result = broker.submit(Order("A", "sell", 3))

    assert result["status"] == "dry_run"
    assert broker.submitted == [Order("A", "sell", 3)]
    assert broker.positions() == {"A": 3}
    assert broker.account_equity() == 1000.0


def test_alpaca_requires_credentials():
    with pytest.raises(ValueError):
        AlpacaBroker(key_id="", secret="")


def test_alpaca_refuses_live_url_unless_explicitly_allowed():
    with pytest.raises(PermissionError):
        AlpacaBroker("k", "s", base_url="https://api.alpaca.markets", session=FakeSession({}))
    broker = AlpacaBroker("k", "s", base_url="https://api.alpaca.markets",
                          allow_live=True, session=FakeSession({}))
    assert broker.base_url == "https://api.alpaca.markets"


def test_alpaca_reads_account_and_positions():
    session = FakeSession({
        ("GET", "/v2/account"): FakeResponse(200, {"equity": "1234.5"}),
        ("GET", "/v2/positions"): FakeResponse(200, [{"symbol": "BRK.B", "qty": "4"}]),
    })
    broker = AlpacaBroker("k", "s", session=session)

    assert broker.account_equity() == 1234.5
    assert broker.positions() == {"BRK-B": 4}
    assert session.headers["APCA-API-KEY-ID"] == "k"


def test_alpaca_submits_market_day_order_with_broker_symbol():
    session = FakeSession({("POST", "/v2/orders"): FakeResponse(200, {"id": "1"})})
    broker = AlpacaBroker("k", "s", session=session)

    broker.submit(Order("BRK-B", "buy", 2))

    _, _, kwargs = session.calls[0]
    assert kwargs["json"] == {"symbol": "BRK.B", "qty": "2", "side": "buy",
                              "type": "market", "time_in_force": "day"}


def test_alpaca_raises_on_http_error():
    session = FakeSession({("GET", "/v2/account"): FakeResponse(403, {"message": "forbidden"})})
    broker = AlpacaBroker("k", "s", session=session)

    with pytest.raises(RuntimeError, match="403"):
        broker.account_equity()


def test_alpaca_from_env_reads_environment(monkeypatch):
    monkeypatch.setenv("ALPACA_API_KEY_ID", "kid")
    monkeypatch.setenv("ALPACA_API_SECRET_KEY", "sec")
    monkeypatch.delenv("ALPACA_BASE_URL", raising=False)

    broker = AlpacaBroker.from_env()

    assert broker.base_url == PAPER_URL
