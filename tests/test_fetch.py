import numpy as np
import pandas as pd

from qlib_bot.fetch import split_download

FIELDS = ["Open", "High", "Low", "Close", "Adj Close", "Volume"]


def _yf_frame(symbols):
    dates = pd.to_datetime(["2024-01-02", "2024-01-03"])
    columns = pd.MultiIndex.from_product([symbols, FIELDS])
    data = np.tile([10.0, 11.0, 9.0, 10.0, 10.0, 100.0], (2, len(symbols)))
    return pd.DataFrame(data, index=dates, columns=columns)


def test_split_download_returns_one_normalised_frame_per_symbol():
    raw = _yf_frame(["AAA", "BBB"])

    frames = split_download(raw, ["AAA", "BBB"])

    assert set(frames) == {"AAA", "BBB"}
    assert frames["AAA"]["close"].tolist() == [10.0, 10.0]


def test_split_download_skips_missing_and_empty_symbols():
    raw = _yf_frame(["AAA", "BBB"])
    raw.loc[:, "BBB"] = np.nan

    frames = split_download(raw, ["AAA", "BBB", "CCC"])

    assert set(frames) == {"AAA"}


def test_split_download_handles_single_ticker_flat_columns():
    raw = _yf_frame(["AAA"])["AAA"]

    frames = split_download(raw, ["AAA"])

    assert list(frames) == ["AAA"]
