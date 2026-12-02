import numpy as np
import pandas as pd
import pytest

from qlib_bot.data_builder import normalize_ohlcv, write_qlib_dataset


def _raw(dates, close, adj_ratio=0.5, volume=1000.0):
    close = np.asarray(close, dtype=float)
    return pd.DataFrame(
        {
            "Open": close,
            "High": close * 1.01,
            "Low": close * 0.99,
            "Close": close,
            "Adj Close": close * adj_ratio,
            "Volume": volume,
        },
        index=pd.to_datetime(dates),
    )


def test_normalize_ohlcv_applies_adjustment_factor():
    raw = _raw(["2024-01-02", "2024-01-03"], [10.0, 11.0], adj_ratio=0.5)

    norm = normalize_ohlcv(raw)

    assert list(norm.columns) == ["open", "high", "low", "close", "volume", "factor", "change", "vwap"]
    assert norm["factor"].tolist() == pytest.approx([0.5, 0.5])
    assert norm["close"].tolist() == pytest.approx([5.0, 5.5])
    assert norm["volume"].tolist() == pytest.approx([2000.0, 2000.0])
    assert np.isnan(norm["change"].iloc[0])
    assert norm["change"].iloc[1] == pytest.approx(0.1)


def test_normalize_ohlcv_drops_rows_without_close_and_sorts():
    raw = _raw(["2024-01-03", "2024-01-02", "2024-01-04"], [11.0, 10.0, np.nan])

    norm = normalize_ohlcv(raw)

    assert list(norm.index) == list(pd.to_datetime(["2024-01-02", "2024-01-03"]))


def test_normalize_ohlcv_rejects_missing_columns():
    with pytest.raises(ValueError, match="missing columns"):
        normalize_ohlcv(pd.DataFrame({"Close": [1.0]}))


def test_write_qlib_dataset_layout(tmp_path):
    frames = {
        "AAA": normalize_ohlcv(_raw(["2024-01-02", "2024-01-03", "2024-01-04"], [1, 2, 3])),
        "BBB": normalize_ohlcv(_raw(["2024-01-03", "2024-01-04"], [5, 6])),
    }

    write_qlib_dataset(frames, tmp_path, universe="test")

    calendar = (tmp_path / "calendars" / "day.txt").read_text().split()
    assert calendar == ["2024-01-02", "2024-01-03", "2024-01-04"]
    lines = (tmp_path / "instruments" / "test.txt").read_text().splitlines()
    assert lines == ["AAA\t2024-01-02\t2024-01-04", "BBB\t2024-01-03\t2024-01-04"]
    assert (tmp_path / "instruments" / "all.txt").exists()
    data = np.fromfile(tmp_path / "features" / "bbb" / "close.day.bin", dtype="<f4")
    assert data[0] == 1.0  # start index in calendar
    assert data[1:].tolist() == pytest.approx([2.5, 3.0])


def test_write_qlib_dataset_is_readable_by_qlib(tmp_path):
    import qlib
    from qlib.data import D

    frames = {"AAA": normalize_ohlcv(_raw(["2024-01-02", "2024-01-03", "2024-01-04"], [1, 2, 4]))}
    write_qlib_dataset(frames, tmp_path, universe="test")

    qlib.init(provider_uri=str(tmp_path), region="us", kernels=1)
    df = D.features(D.instruments("test"), ["$close", "$close/Ref($close,1)-1"])

    assert df["$close"].tolist() == pytest.approx([0.5, 1.0, 2.0])
    assert df.iloc[2, 1] == pytest.approx(1.0)


def test_write_qlib_dataset_rejects_empty_input(tmp_path):
    with pytest.raises(ValueError):
        write_qlib_dataset({}, tmp_path)
