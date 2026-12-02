"""Download fresh daily data from Yahoo Finance (run on your own machine)."""

from __future__ import annotations

import io
import logging

import pandas as pd
import requests

from qlib_bot.data_builder import RAW_COLUMNS, normalize_ohlcv

log = logging.getLogger(__name__)

SP500_URL = "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies"
BENCHMARK = "^GSPC"
CHUNK_SIZE = 100
REQUEST_TIMEOUT_S = 30


def get_sp500_symbols() -> list[str]:
    """Current S&P 500 constituents, Yahoo format (BRK-B, not BRK.B)."""
    resp = requests.get(SP500_URL, timeout=REQUEST_TIMEOUT_S,
                        headers={"User-Agent": "Mozilla/5.0 (qlib-bot)"})
    resp.raise_for_status()
    table = pd.read_html(io.StringIO(resp.text))[0]
    return sorted(str(s).strip().replace(".", "-") for s in table["Symbol"])


def split_download(raw: pd.DataFrame, symbols: list[str]) -> dict[str, pd.DataFrame]:
    """Split a ``yf.download(group_by='ticker')`` frame into normalised per-symbol frames."""
    frames = {}
    for symbol in symbols:
        if isinstance(raw.columns, pd.MultiIndex):
            if symbol not in raw.columns.get_level_values(0):
                log.warning("No data for %s", symbol)
                continue
            sub = raw[symbol]
        else:
            sub = raw
        sub = sub.dropna(how="all")
        if sub.empty or any(c not in sub.columns for c in RAW_COLUMNS):
            log.warning("Incomplete data for %s", symbol)
            continue
        frames[symbol] = normalize_ohlcv(sub)
    return frames


def download_history(symbols: list[str], start: str) -> dict[str, pd.DataFrame]:
    import yfinance as yf

    frames: dict[str, pd.DataFrame] = {}
    for i in range(0, len(symbols), CHUNK_SIZE):
        chunk = symbols[i:i + CHUNK_SIZE]
        log.info("Downloading %d-%d / %d", i + 1, i + len(chunk), len(symbols))
        raw = yf.download(chunk, start=start, auto_adjust=False, group_by="ticker",
                          progress=False, threads=True)
        frames.update(split_download(raw, chunk))
    if not frames:
        raise RuntimeError("Yahoo Finance returned no data (network blocked or rate-limited?)")
    return frames
