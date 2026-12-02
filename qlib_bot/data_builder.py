"""Write daily OHLCV data in Qlib's binary format.

Layout produced (same as Qlib's official datasets)::

    <out>/calendars/day.txt            one trading date per line
    <out>/instruments/<universe>.txt   SYMBOL<TAB>start<TAB>end
    <out>/features/<symbol>/<field>.day.bin
        little-endian float32: [start index in calendar, v0, v1, ...]
"""

from __future__ import annotations

from pathlib import Path
from typing import Mapping

import numpy as np
import pandas as pd
from qlib.utils import code_to_fname

FIELDS = ("open", "high", "low", "close", "volume", "factor", "change", "vwap")
RAW_COLUMNS = ("Open", "High", "Low", "Close", "Adj Close", "Volume")
DATE_FMT = "%Y-%m-%d"


def normalize_ohlcv(raw: pd.DataFrame) -> pd.DataFrame:
    """Convert a yfinance frame (unadjusted prices + Adj Close) to Qlib fields.

    Prices are split/dividend adjusted (``price * factor``) and volume is
    scaled inversely, as in Qlib's Yahoo collector. ``vwap`` is approximated by
    the typical price (H+L+C)/3 because Yahoo does not publish it.
    """
    missing = [c for c in RAW_COLUMNS if c not in raw.columns]
    if missing:
        raise ValueError(f"missing columns: {missing}")

    df = raw.loc[raw["Close"].notna() & (raw["Close"] > 0)].sort_index()
    factor = df["Adj Close"] / df["Close"]
    out = pd.DataFrame(index=pd.DatetimeIndex(df.index).normalize())
    for col in ("Open", "High", "Low", "Close"):
        out[col.lower()] = (df[col] * factor).to_numpy()
    out["volume"] = (df["Volume"] / factor).to_numpy()
    out["factor"] = factor.to_numpy()
    out["change"] = out["close"].pct_change()
    out["vwap"] = (out["high"] + out["low"] + out["close"]) / 3
    out = out[~out.index.duplicated(keep="last")]
    return out[list(FIELDS)]


def _write_symbol(frame: pd.DataFrame, calendar: pd.DatetimeIndex, feature_dir: Path) -> None:
    span = calendar[(calendar >= frame.index.min()) & (calendar <= frame.index.max())]
    aligned = frame.reindex(span)
    start_index = float(calendar.get_loc(span[0]))
    feature_dir.mkdir(parents=True, exist_ok=True)
    for field in FIELDS:
        values = np.concatenate([[start_index], aligned[field].to_numpy(dtype=float)])
        values.astype("<f4").tofile(feature_dir / f"{field}.day.bin")


def write_qlib_dataset(
    frames: Mapping[str, pd.DataFrame], out_dir: str | Path, universe: str = "sp500"
) -> Path:
    """Write normalised frames (``normalize_ohlcv`` output) as a Qlib dataset."""
    frames = {sym: f for sym, f in frames.items() if not f.empty}
    if not frames:
        raise ValueError("no data to write")

    out = Path(out_dir)
    calendar = pd.DatetimeIndex(sorted(set().union(*(f.index for f in frames.values()))))
    (out / "calendars").mkdir(parents=True, exist_ok=True)
    (out / "calendars" / "day.txt").write_text("\n".join(calendar.strftime(DATE_FMT)) + "\n")

    lines = []
    for symbol in sorted(frames):
        frame = frames[symbol]
        _write_symbol(frame, calendar, out / "features" / code_to_fname(symbol).lower())
        lines.append(
            f"{symbol.upper()}\t{frame.index.min().strftime(DATE_FMT)}\t{frame.index.max().strftime(DATE_FMT)}"
        )

    (out / "instruments").mkdir(parents=True, exist_ok=True)
    content = "\n".join(lines) + "\n"
    (out / "instruments" / f"{universe}.txt").write_text(content)
    (out / "instruments" / "all.txt").write_text(content)
    return out
