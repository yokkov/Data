"""Sources de données de marché et calcul déterministe des signaux du scanner."""

from __future__ import annotations

import csv
import re
from datetime import datetime
from pathlib import Path
from typing import Protocol, Sequence

from .models import Bar, MarketSnapshot

VOLUME_WINDOW = 20
TICKER_PATTERN = re.compile(r"^[A-Z0-9.\-=^]{1,15}$")

# Yahoo n'a pas de symbole « XAUUSD » fiable ni de volume au comptant :
# on lit le contrat à terme or (GC=F), qui suit le spot et publie un volume.
YAHOO_ALIASES = {"XAUUSD": "GC=F", "GOLD": "GC=F", "XAGUSD": "SI=F"}


class MarketDataProvider(Protocol):
    def get_bars(self, ticker: str) -> list[Bar]: ...


def normalize_ticker(ticker: str) -> str:
    cleaned = ticker.strip().upper()
    if not TICKER_PATTERN.match(cleaned) or ".." in cleaned:
        raise ValueError(f"Ticker invalide : {ticker!r}")
    return cleaned


def yahoo_symbol(ticker: str) -> str:
    symbol = normalize_ticker(ticker)
    return YAHOO_ALIASES.get(symbol, symbol)


def _ratio(last: float, values: Sequence[float]) -> float:
    average = sum(values) / len(values)
    return round(last / average, 4) if average > 0 else 0.0


def compute_snapshot(ticker: str, bars: Sequence[Bar], window: int = VOLUME_WINDOW) -> MarketSnapshot:
    """Résume les dernières bougies : variation, ratio de volume, plus haut/bas."""
    if len(bars) < 2:
        raise ValueError(f"{ticker} : il faut au moins 2 bougies, reçu {len(bars)}")

    last, previous = bars[-1], bars[-2]
    history = bars[-(window + 1):-1]
    recent = bars[-window:]
    volume_ratio = _ratio(last.volume, [b.volume for b in history])
    range_ratio = _ratio(last.high - last.low, [b.high - b.low for b in history])
    change_pct = (last.close / previous.close - 1) * 100 if previous.close else 0.0

    return MarketSnapshot(
        ticker=normalize_ticker(ticker),
        last_price=last.close,
        change_pct=round(change_pct, 4),
        volume_ratio=volume_ratio,
        range_ratio=range_ratio,
        has_volume=any(b.volume > 0 for b in bars),
        high_20=max(b.high for b in recent),
        low_20=min(b.low for b in recent),
        recent_closes=tuple(b.close for b in bars[-10:]),
    )


class CsvProvider:
    """Lit <dossier>/<TICKER>.csv (colonnes : time,open,high,low,close,volume)."""

    def __init__(self, directory: str | Path):
        self.directory = Path(directory)

    def get_bars(self, ticker: str) -> list[Bar]:
        symbol = normalize_ticker(ticker)
        path = self.directory / f"{symbol}.csv"
        if not path.is_file():
            raise FileNotFoundError(f"Pas de données pour {symbol} ({path})")
        with path.open(newline="") as handle:
            return [
                Bar(
                    time=datetime.fromisoformat(row["time"]),
                    open=float(row["open"]),
                    high=float(row["high"]),
                    low=float(row["low"]),
                    close=float(row["close"]),
                    volume=float(row["volume"]),
                )
                for row in csv.DictReader(handle)
            ]


class YahooProvider:  # pragma: no cover - dépend du réseau
    """Données Yahoo Finance via yfinance (pip install 'trading-desk[yahoo]')."""

    def __init__(self, period: str = "5d", interval: str = "15m"):
        try:
            import yfinance  # noqa: F401
        except ImportError as exc:
            raise RuntimeError("Installe yfinance : pip install yfinance") from exc
        self.period = period
        self.interval = interval

    def get_bars(self, ticker: str) -> list[Bar]:
        import yfinance

        symbol = normalize_ticker(ticker)
        frame = yfinance.Ticker(yahoo_symbol(symbol)).history(period=self.period, interval=self.interval)
        if frame.empty:
            raise FileNotFoundError(f"Yahoo n'a rien renvoyé pour {symbol}")
        return [
            Bar(
                time=index.to_pydatetime(),
                open=float(row["Open"]),
                high=float(row["High"]),
                low=float(row["Low"]),
                close=float(row["Close"]),
                volume=float(row["Volume"]),
            )
            for index, row in frame.iterrows()
        ]
