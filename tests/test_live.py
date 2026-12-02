import pandas as pd
import pytest

from qlib_bot.broker import DryRunBroker
from qlib_bot.live import build_parser, dataset_config, label_lookahead, rebalance, rolling_segments
from qlib_bot.portfolio import Order

CALENDAR = pd.bdate_range("2015-01-01", "2020-12-31")


def test_rolling_segments_excludes_unlabelled_last_days():
    seg = rolling_segments(CALENDAR, "2015-06-01", valid_days=365)

    assert seg["valid"][1] == CALENDAR[-3]
    assert seg["train"][1] < seg["valid"][0]
    assert seg["train"][0] == pd.Timestamp("2015-06-01")
    assert (seg["valid"][1] - seg["valid"][0]).days <= 365


def test_rolling_segments_rejects_too_short_history():
    with pytest.raises(ValueError):
        rolling_segments(CALENDAR, "2020-06-01", valid_days=365)


def test_dataset_config_overrides_dates_without_mutating_base():
    base = {"kwargs": {"handler": {"kwargs": {"start_time": "x", "instruments": "all"}},
                       "segments": {"train": ("a", "b")}}}

    cfg = dataset_config(base, "2020-01-01", "2020-06-30", {"test": ("2020-06-30", "2020-06-30")})

    handler = cfg["kwargs"]["handler"]["kwargs"]
    assert handler["start_time"] == pd.Timestamp("2020-01-01")
    assert handler["instruments"] == "sp500"
    assert cfg["kwargs"]["segments"] == {"test": (pd.Timestamp("2020-06-30"),) * 2}
    assert base["kwargs"]["handler"]["kwargs"]["start_time"] == "x"


def test_rebalance_dry_run_sends_nothing():
    broker = DryRunBroker(equity=1000.0)
    scores = pd.Series({"A": 3.0, "B": 2.0, "C": 1.0})

    orders = rebalance(broker, scores, {"A": 10.0, "B": 10.0, "C": 10.0},
                       topk=2, n_drop=1, execute=False)

    assert [o.symbol for o in orders] == ["A", "B"]
    assert broker.submitted == []


def test_rebalance_execute_submits_sells_then_buys():
    broker = DryRunBroker(equity=1000.0, holdings={"C": 10})
    scores = pd.Series({"A": 3.0, "B": 2.0, "C": 1.0})

    rebalance(broker, scores, {"A": 10.0, "B": 10.0, "C": 10.0}, topk=1, n_drop=1, execute=True)

    assert broker.submitted[0] == Order("C", "sell", 10)
    assert broker.submitted[1].symbol == "A"


def test_trade_defaults_to_dry_run():
    args = build_parser().parse_args(["trade"])
    assert args.execute is False
    assert args.live_money is False


def test_rolling_segments_respects_longer_label_horizon():
    seg = rolling_segments(CALENDAR, "2015-06-01", valid_days=365, lookahead=6)
    assert seg["valid"][1] == CALENDAR[-7]


def test_label_lookahead_reads_config():
    assert label_lookahead({}) == 2
    assert label_lookahead({"label_horizon_days": 5}) == 6
    with pytest.raises(ValueError):
        label_lookahead({"label_horizon_days": 0})
