"""Signal-quality metrics: Information Coefficient and quantile returns.

All inputs are pandas Series indexed by (datetime, instrument), the layout Qlib
uses for predictions and labels.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

_METHODS = ("pearson", "spearman")
MIN_STOCKS_PER_QUANTILE = 1


def _aligned(pred: pd.Series, label: pd.Series) -> pd.DataFrame:
    frame = pd.DataFrame({"score": pred, "label": label}).dropna()
    return frame


def daily_ic(pred: pd.Series, label: pd.Series, method: str = "pearson") -> pd.Series:
    """Cross-sectional correlation between score and realised return, per day.

    ``method="spearman"`` gives the *Rank IC*, which is robust to outliers.
    """
    if method not in _METHODS:
        raise ValueError(f"method must be one of {_METHODS}, got {method!r}")
    frame = _aligned(pred, label)
    if method == "spearman":
        frame = frame.groupby(level="datetime").rank()
    return frame.groupby(level="datetime").apply(
        lambda day: day["score"].corr(day["label"])
    ).rename(f"ic_{method}")


def quantile_returns(pred: pd.Series, label: pd.Series, n_quantiles: int = 5) -> pd.DataFrame:
    """Average label of each score quantile, per day (Q1 = lowest scores)."""
    frame = _aligned(pred, label)
    columns = [f"Q{i + 1}" for i in range(n_quantiles)]

    def _one_day(day: pd.DataFrame) -> pd.Series:
        if len(day) < n_quantiles * MIN_STOCKS_PER_QUANTILE:
            return pd.Series(np.nan, index=columns)
        buckets = pd.qcut(day["score"].rank(method="first"), n_quantiles, labels=columns)
        return day["label"].groupby(buckets, observed=False).mean().reindex(columns)

    if frame.empty:
        return pd.DataFrame(columns=columns)
    result = frame.groupby(level="datetime").apply(_one_day)
    return result.dropna(how="all")


def summarize_ic(ic: pd.Series) -> dict:
    """Mean, std, ICIR (mean/std) and share of days with positive IC."""
    ic = ic.dropna()
    if ic.empty:
        return {"mean": np.nan, "std": np.nan, "icir": np.nan, "positive_ratio": np.nan, "n_days": 0}
    std = ic.std()
    return {
        "mean": float(ic.mean()),
        "std": float(std),
        "icir": float(ic.mean() / std) if std > 0 else np.nan,
        "positive_ratio": float((ic > 0).mean()),
        "n_days": int(len(ic)),
    }
