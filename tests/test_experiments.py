import numpy as np
import pandas as pd
import pytest

from qlib_bot.experiments import (
    Variant,
    all_variants,
    cs_rank,
    cs_rank_frame,
    cs_zscore,
    rank_average,
    select_best,
    split,
    transform_label,
)


def _panel(values, dates=("2015-01-02",), inst=("A", "B", "C", "D")):
    idx = pd.MultiIndex.from_product([pd.to_datetime(dates), inst], names=["datetime", "instrument"])
    return pd.Series(values, index=idx, dtype=float)


def test_variant_grid_covers_every_combination_once():
    variants = all_variants()
    assert len(variants) == 18
    assert len({v.name for v in variants}) == 18
    assert Variant(5, "rank", "ridge").name == "ridge_h5_rank"


def test_cs_zscore_is_centred_per_day():
    z = cs_zscore(_panel([1, 2, 3, 4, 10, 20, 30, 40], dates=("2015-01-02", "2015-01-05")))
    per_day = z.groupby(level="datetime")
    assert np.allclose(per_day.mean(), 0)
    assert np.allclose(per_day.std(), 1)


def test_cs_rank_is_bounded_and_ordered():
    r = cs_rank(_panel([5, 1, 3, 2]))
    assert r.between(-0.5, 0.5).all()
    assert list(r.sort_values().index.get_level_values("instrument")) == ["B", "D", "C", "A"]


def test_cs_rank_frame_fills_missing_with_neutral_zero():
    df = pd.DataFrame({"f": [1.0, np.nan, 3.0, 2.0]}, index=_panel([0, 0, 0, 0]).index)
    out = cs_rank_frame(df)
    assert out["f"].iloc[1] == 0.0
    assert out.dtypes["f"] == np.float32


def test_transform_label_rejects_unknown():
    with pytest.raises(ValueError):
        transform_label(_panel([1, 2, 3, 4]), "minmax")


def test_select_best_refuses_test_metrics():
    table = pd.DataFrame({"valid_rank_ic": [0.01, 0.03], "test_rank_ic": [0.9, 0.0]}, index=["a", "b"])
    assert select_best(table) == ["b"]
    with pytest.raises(ValueError):
        select_best(table, metric="test_rank_ic")


def test_rank_average_mixes_models_on_different_scales():
    a = _panel([1, 2, 3, 4])
    b = _panel([100, 300, 200, 400])
    ens = rank_average([a, b])
    assert ens.idxmax()[1] == "D"
    assert ens.idxmin()[1] == "A"


def test_split_keeps_only_segment_dates():
    s = _panel([1] * 8, dates=("2014-12-31", "2015-01-02"))
    assert set(split(s, "valid").index.get_level_values("datetime")) == {pd.Timestamp("2015-01-02")}
