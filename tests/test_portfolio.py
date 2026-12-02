import pandas as pd
import pytest

from qlib_bot.portfolio import Order, compute_orders, topk_dropout


SCORES = pd.Series({"A": 0.9, "B": 0.8, "C": 0.7, "D": 0.6, "E": 0.5, "F": 0.4})


def test_topk_dropout_from_empty_portfolio_buys_top_k():
    target = topk_dropout(SCORES, current=[], k=3, n_drop=1)
    assert target == ["A", "B", "C"]


def test_topk_dropout_replaces_at_most_n_drop_holdings_per_day():
    # Holding the three worst names: only one of them may be swapped today.
    target = topk_dropout(SCORES, current=["D", "E", "F"], k=3, n_drop=1)

    assert len(target) == 3
    assert "F" not in target          # the worst holding is dropped
    assert {"D", "E"} <= set(target)  # the others are kept (low turnover)
    assert "A" in target              # replaced by the best candidate


def test_topk_dropout_keeps_holdings_that_are_already_top_ranked():
    target = topk_dropout(SCORES, current=["A", "B", "C"], k=3, n_drop=2)
    assert sorted(target) == ["A", "B", "C"]


def test_topk_dropout_sells_holdings_without_a_score():
    target = topk_dropout(SCORES, current=["A", "ZZZ"], k=2, n_drop=1)
    assert "ZZZ" not in target
    assert target == ["A", "B"]


def test_topk_dropout_validates_arguments():
    with pytest.raises(ValueError):
        topk_dropout(SCORES, current=[], k=0, n_drop=1)
    with pytest.raises(ValueError):
        topk_dropout(SCORES, current=[], k=3, n_drop=-1)


def test_compute_orders_equal_weights_target_with_cash_buffer():
    orders = compute_orders(
        target=["A", "B"],
        positions={},
        prices={"A": 10.0, "B": 20.0},
        equity=1_000.0,
        cash_buffer=0.0,
    )
    assert orders == [Order("A", "buy", 50), Order("B", "buy", 25)]


def test_compute_orders_sells_before_buys_and_liquidates_dropped_names():
    orders = compute_orders(
        target=["A"],
        positions={"A": 10, "Z": 7},
        prices={"A": 10.0, "Z": 5.0},
        equity=1_000.0,
        cash_buffer=0.0,
    )
    assert orders[0] == Order("Z", "sell", 7)
    assert orders[1] == Order("A", "buy", 90)


def test_compute_orders_skips_tiny_trades():
    orders = compute_orders(
        target=["A"],
        positions={"A": 99},
        prices={"A": 10.0},
        equity=1_000.0,
        cash_buffer=0.0,
        min_trade_value=50.0,
    )
    assert orders == []


def test_compute_orders_ignores_target_names_without_price():
    orders = compute_orders(
        target=["A", "NOPRICE"],
        positions={},
        prices={"A": 10.0},
        equity=1_000.0,
        cash_buffer=0.0,
    )
    assert orders == [Order("A", "buy", 50)]


def test_compute_orders_rejects_non_positive_equity():
    with pytest.raises(ValueError):
        compute_orders(target=["A"], positions={}, prices={"A": 1.0}, equity=0.0)


def test_compute_orders_does_not_mutate_inputs():
    positions = {"A": 1}
    target = ["A", "B"]
    compute_orders(target=target, positions=positions, prices={"A": 1.0, "B": 1.0}, equity=100.0)
    assert positions == {"A": 1}
    assert target == ["A", "B"]
