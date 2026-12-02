import numpy as np
import pandas as pd
import pytest

from qlib_bot.metrics import daily_ic, quantile_returns, summarize_ic


def _frame(dates, instruments, values):
    index = pd.MultiIndex.from_product([dates, instruments], names=["datetime", "instrument"])
    return pd.Series(values, index=index, dtype=float)


def test_daily_ic_is_one_when_prediction_matches_label_order():
    # Arrange
    dates = pd.to_datetime(["2020-01-02", "2020-01-03"])
    inst = ["A", "B", "C", "D"]
    pred = _frame(dates, inst, [1, 2, 3, 4, 4, 3, 2, 1])
    label = _frame(dates, inst, [0.1, 0.2, 0.3, 0.4, 0.4, 0.3, 0.2, 0.1])

    # Act
    ic = daily_ic(pred, label, method="spearman")

    # Assert
    assert list(ic.round(6)) == [1.0, 1.0]


def test_daily_ic_is_minus_one_for_inverted_ranking():
    dates = pd.to_datetime(["2020-01-02"])
    pred = _frame(dates, ["A", "B", "C"], [3, 2, 1])
    label = _frame(dates, ["A", "B", "C"], [0.1, 0.2, 0.3])

    ic = daily_ic(pred, label, method="spearman")

    assert ic.iloc[0] == pytest.approx(-1.0)


def test_daily_ic_ignores_missing_labels():
    dates = pd.to_datetime(["2020-01-02"])
    pred = _frame(dates, ["A", "B", "C", "D"], [1, 2, 3, 4])
    label = _frame(dates, ["A", "B", "C", "D"], [0.1, 0.2, 0.3, np.nan])

    ic = daily_ic(pred, label)

    assert ic.iloc[0] == pytest.approx(1.0)


def test_daily_ic_rejects_unknown_method():
    dates = pd.to_datetime(["2020-01-02"])
    s = _frame(dates, ["A", "B"], [1, 2])
    with pytest.raises(ValueError):
        daily_ic(s, s, method="kendall-ish")


def test_quantile_returns_orders_groups_from_low_to_high_score():
    dates = pd.to_datetime(["2020-01-02"])
    inst = [f"S{i}" for i in range(10)]
    scores = list(range(10))
    labels = [i / 100 for i in range(10)]
    pred = _frame(dates, inst, scores)
    label = _frame(dates, inst, labels)

    q = quantile_returns(pred, label, n_quantiles=5)

    assert list(q.columns) == ["Q1", "Q2", "Q3", "Q4", "Q5"]
    row = q.iloc[0]
    assert row["Q1"] == pytest.approx(0.005)
    assert row["Q5"] == pytest.approx(0.085)
    assert row.is_monotonic_increasing


def test_quantile_returns_skips_days_with_too_few_stocks():
    dates = pd.to_datetime(["2020-01-02"])
    pred = _frame(dates, ["A", "B"], [1, 2])
    label = _frame(dates, ["A", "B"], [0.1, 0.2])

    q = quantile_returns(pred, label, n_quantiles=5)

    assert q.empty


def test_summarize_ic_reports_mean_std_icir_and_hit_ratio():
    ic = pd.Series([0.1, 0.0, 0.2, -0.1])

    summary = summarize_ic(ic)

    assert summary["mean"] == pytest.approx(0.05)
    assert summary["std"] == pytest.approx(ic.std())
    assert summary["icir"] == pytest.approx(0.05 / ic.std())
    assert summary["positive_ratio"] == pytest.approx(0.5)
    assert summary["n_days"] == 4


def test_summarize_ic_handles_empty_series():
    summary = summarize_ic(pd.Series(dtype=float))
    assert summary["n_days"] == 0
    assert np.isnan(summary["mean"])
