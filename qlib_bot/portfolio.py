"""Turn model scores into a target portfolio and a list of orders.

``topk_dropout`` mirrors Qlib's ``TopkDropoutStrategy``: hold the ``k`` best
names, but replace at most ``n_drop`` of them per rebalance to limit turnover.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Iterable, Mapping, Sequence

import pandas as pd

DEFAULT_CASH_BUFFER = 0.02
DEFAULT_MIN_TRADE_VALUE = 1.0


@dataclass(frozen=True)
class Order:
    symbol: str
    side: str  # "buy" | "sell"
    qty: int


def topk_dropout(scores: pd.Series, current: Iterable[str], k: int, n_drop: int) -> list[str]:
    """Return the symbols to hold after today's rebalance."""
    if k <= 0:
        raise ValueError("k must be positive")
    if n_drop < 0:
        raise ValueError("n_drop must be >= 0")

    ranked = scores.dropna().sort_values(ascending=False)
    held = [s for s in current if s in ranked.index]
    held_ranked = ranked.loc[held].sort_values(ascending=False)

    n_new = n_drop + k - len(held_ranked)
    candidates = ranked[~ranked.index.isin(held_ranked.index)].iloc[: max(n_new, 0)]

    combined = pd.concat([held_ranked, candidates]).sort_values(ascending=False)
    worst = set(combined.index[-n_drop:]) if n_drop > 0 else set()
    to_sell = [s for s in held_ranked.index if s in worst]

    n_buy = len(to_sell) + k - len(held_ranked)
    to_buy = list(candidates.index[: max(n_buy, 0)])

    kept = [s for s in held_ranked.index if s not in to_sell]
    return list(pd.Series(ranked.loc[kept + to_buy]).sort_values(ascending=False).index)


def compute_orders(
    target: Sequence[str],
    positions: Mapping[str, float],
    prices: Mapping[str, float],
    equity: float,
    cash_buffer: float = DEFAULT_CASH_BUFFER,
    min_trade_value: float = DEFAULT_MIN_TRADE_VALUE,
) -> list[Order]:
    """Equal-weight ``target`` in whole shares. Sells come first to free cash."""
    if equity <= 0:
        raise ValueError("equity must be positive")

    # Weight is 1/len(target) even if some names have no price: the missing
    # slice stays in cash instead of over-concentrating into the others.
    tradable = [s for s in target if prices.get(s, 0) > 0]
    per_name = equity * (1 - cash_buffer) / len(target) if target else 0.0
    wanted = {s: math.floor(per_name / prices[s]) for s in tradable}

    sells: list[Order] = []
    buys: list[Order] = []
    for symbol in sorted(set(positions) | set(wanted)):
        diff = wanted.get(symbol, 0) - int(positions.get(symbol, 0))
        price = prices.get(symbol, 0.0)
        if diff == 0 or (price > 0 and abs(diff) * price < min_trade_value):
            continue
        if diff < 0:
            sells.append(Order(symbol, "sell", -diff))
        else:
            buys.append(Order(symbol, "buy", diff))
    return sells + buys
