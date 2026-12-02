"""Model / label search on Alpha158 to find a better signal.

Alpha158 features are loaded ONCE with three label horizons (1, 5, 20 days);
each variant (horizon x label transform x model) is then trained on that panel.

Selection rule (fixed before looking at the test set):
    pick the variant with the best mean Rank IC on VALID (2015-2016),
    then report its TEST (2017-2020) numbers once, next to the baseline.

    python -m qlib_bot.experiments
"""

from __future__ import annotations

import argparse
import json
import logging
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

from qlib_bot.metrics import daily_ic, quantile_returns, summarize_ic

log = logging.getLogger(__name__)

HORIZONS = {
    1: "Ref($close, -2) / Ref($close, -1) - 1",
    5: "Ref($close, -6) / Ref($close, -1) - 1",
    20: "Ref($close, -21) / Ref($close, -1) - 1",
}
SEGMENTS = {
    "train": ("2008-01-01", "2014-12-31"),
    "valid": ("2015-01-01", "2016-12-31"),
    "test": ("2017-01-01", "2020-11-10"),
}
LGB_BASE = dict(objective="regression", learning_rate=0.05, colsample_bytree=0.8879,
                subsample=0.8789, subsample_freq=1, lambda_l1=205.7, lambda_l2=581.0,
                max_depth=8, num_leaves=210, num_threads=4, verbosity=-1)
LGB_SMALL = dict(objective="regression", learning_rate=0.03, num_leaves=31, max_depth=6,
                 min_data_in_leaf=1000, feature_fraction=0.6, bagging_fraction=0.7,
                 bagging_freq=1, lambda_l2=10.0, num_threads=4, verbosity=-1)
MAX_ROUNDS = 2000
EARLY_STOP = 100
RIDGE_ALPHA = 1000.0
ENSEMBLE_SIZE = 3
BACKTEST_TOPK = 50
BACKTEST_NDROP = 5


@dataclass(frozen=True)
class Variant:
    horizon: int
    label_transform: str  # "zscore" | "rank"
    model: str            # "lgb_base" | "lgb_small" | "ridge"

    @property
    def name(self) -> str:
        return f"{self.model}_h{self.horizon}_{self.label_transform}"


def all_variants() -> list[Variant]:
    return [Variant(h, t, m) for h in HORIZONS for t in ("zscore", "rank")
            for m in ("lgb_base", "lgb_small", "ridge")]


# ---------- cross-sectional transforms (per day) ----------

def cs_zscore(s: pd.Series) -> pd.Series:
    g = s.groupby(level="datetime")
    return (s - g.transform("mean")) / g.transform("std").replace(0, np.nan)


def cs_rank(s: pd.Series) -> pd.Series:
    """Per-day percentile rank centred on 0, in [-0.5, 0.5]."""
    return s.groupby(level="datetime").rank(pct=True) - 0.5


def cs_rank_frame(df: pd.DataFrame) -> pd.DataFrame:
    return (df.groupby(level="datetime").rank(pct=True) - 0.5).fillna(0.0).astype("float32")


def transform_label(label: pd.Series, how: str) -> pd.Series:
    if how == "zscore":
        return cs_zscore(label)
    if how == "rank":
        return cs_rank(label)
    raise ValueError(f"unknown label transform {how!r}")


def select_best(scores: pd.DataFrame, metric: str = "valid_rank_ic", n: int = 1) -> list[str]:
    """Names of the ``n`` best variants by a validation metric (never a test one)."""
    if not metric.startswith("valid_"):
        raise ValueError("selection must use a validation metric")
    return list(scores.sort_values(metric, ascending=False).index[:n])


def rank_average(preds: list[pd.Series]) -> pd.Series:
    """Ensemble: average of per-day ranks, so models on different scales mix fairly."""
    return pd.concat([cs_rank(p) for p in preds], axis=1).mean(axis=1).rename("score")


# ---------- data ----------

def load_panel(provider_uri: str, market: str = "sp500"):
    """Alpha158 features + raw forward returns for every horizon."""
    import qlib
    from qlib.contrib.data.handler import Alpha158

    qlib.init(provider_uri=str(Path(provider_uri).expanduser()), region="us")
    names = [f"LABEL_{h}" for h in HORIZONS]
    handler = Alpha158(
        instruments=market, start_time=SEGMENTS["train"][0], end_time=SEGMENTS["test"][1],
        fit_start_time=SEGMENTS["train"][0], fit_end_time=SEGMENTS["train"][1],
        infer_processors=[], learn_processors=[],
        label=(list(HORIZONS.values()), names),
    )
    features = handler.fetch(col_set="feature").astype("float32")
    labels = handler.fetch(col_set="label")
    labels.columns = list(HORIZONS)
    return features, labels


def split(df, segment: str):
    start, end = SEGMENTS[segment]
    dates = df.index.get_level_values("datetime")
    return df[(dates >= start) & (dates <= end)]


# ---------- training ----------

def _fit_predict_lgb(params, x_tr, y_tr, x_va, y_va, x_all) -> pd.Series:
    import lightgbm as lgb

    model = lgb.train(params, lgb.Dataset(x_tr.values, y_tr.values),
                      num_boost_round=MAX_ROUNDS,
                      valid_sets=[lgb.Dataset(x_va.values, y_va.values)],
                      callbacks=[lgb.early_stopping(EARLY_STOP, verbose=False)])
    log.info("  best iteration: %d", model.best_iteration)
    return pd.Series(model.predict(x_all.values, num_iteration=model.best_iteration), index=x_all.index)


def _fit_predict_ridge(x_tr, y_tr, x_all) -> pd.Series:
    from sklearn.linear_model import Ridge

    model = Ridge(alpha=RIDGE_ALPHA).fit(x_tr.values, y_tr.values)
    return pd.Series(model.predict(x_all.values), index=x_all.index)


def run_variant(v: Variant, features, ranked_features, labels) -> pd.Series:
    """Train on TRAIN (early-stop on VALID) and score VALID + TEST."""
    y = transform_label(labels[v.horizon], v.label_transform)
    x = ranked_features if v.model == "ridge" else features
    x_tr, y_tr = split(x, "train"), split(y, "train")
    x_va, y_va = split(x, "valid"), split(y, "valid")
    ok_tr, ok_va = y_tr.notna(), y_va.notna()
    x_eval = x[x.index.get_level_values("datetime") >= SEGMENTS["valid"][0]]
    if v.model == "ridge":
        return _fit_predict_ridge(x_tr[ok_tr], y_tr[ok_tr], x_eval)
    params = LGB_BASE if v.model == "lgb_base" else LGB_SMALL
    return _fit_predict_lgb(params, x_tr[ok_tr], y_tr[ok_tr], x_va[ok_va], y_va[ok_va], x_eval)


def evaluate(pred: pd.Series, label: pd.Series) -> dict:
    out = {}
    for seg in ("valid", "test"):
        ric = summarize_ic(daily_ic(split(pred, seg), split(label, seg), "spearman"))
        q = quantile_returns(split(pred, seg), split(label, seg)).mean()
        out[f"{seg}_rank_ic"] = ric["mean"]
        out[f"{seg}_icir"] = ric["icir"]
        out[f"{seg}_q5_minus_q1"] = float(q["Q5"] - q["Q1"])
    return out


# ---------- main ----------

def backtest(pred: pd.Series, benchmark: str = "^gspc") -> pd.DataFrame:
    from qlib.contrib.strategy import TopkDropoutStrategy

    from qlib_bot.research import _clamp_backtest_end
    from qlib.contrib.evaluate import backtest_daily

    strategy = TopkDropoutStrategy(signal=split(pred, "test").rename("score"),
                                   topk=BACKTEST_TOPK, n_drop=BACKTEST_NDROP)
    report, _ = backtest_daily(
        start_time=SEGMENTS["test"][0], end_time=_clamp_backtest_end(SEGMENTS["test"][1]),
        strategy=strategy, account=100_000, benchmark=benchmark,
        exchange_kwargs={"limit_threshold": None, "deal_price": "close",
                         "open_cost": 0.0005, "close_cost": 0.0005, "min_cost": 0},
    )
    return report


def main(argv: list[str] | None = None) -> pd.DataFrame:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--provider-uri", default="~/.qlib/qlib_data/us_data")
    parser.add_argument("--out", default="reports/experiments")
    parser.add_argument("--only", nargs="*", help="subset of variant names (for quick runs)")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    features, labels = load_panel(args.provider_uri)
    log.info("Panel: %d rows x %d features", *features.shape)
    ranked = cs_rank_frame(features)

    variants = [v for v in all_variants() if not args.only or v.name in args.only]
    preds, rows = {}, {}
    for v in variants:
        log.info("Variant %s", v.name)
        preds[v.name] = run_variant(v, features, ranked, labels)
        rows[v.name] = {"horizon": v.horizon, **evaluate(preds[v.name], labels[v.horizon])}
        log.info("  %s", rows[v.name])

    table = pd.DataFrame(rows).T
    top = select_best(table, n=ENSEMBLE_SIZE)
    horizon = int(table.loc[top[0], "horizon"])
    preds["ensemble_top3"] = rank_average([preds[n] for n in top])
    rows["ensemble_top3"] = {"horizon": horizon, **evaluate(preds["ensemble_top3"], labels[horizon])}
    table = pd.DataFrame(rows).T.sort_values("valid_rank_ic", ascending=False)
    table.to_csv(out / "variants.csv")
    log.info("\n%s", table.round(4).to_string())

    winner = select_best(table, n=1)[0]
    baseline = "lgb_base_h1_zscore" if "lgb_base_h1_zscore" in preds else winner
    reports = {name: backtest(preds[name]) for name in dict.fromkeys([baseline, winner])}
    pd.to_pickle({"preds": {k: preds[k] for k in reports}, "reports": reports}, out / "winner.pkl")

    from qlib_bot.research import performance_summary

    summary = {"winner": winner, "baseline": baseline, "selected_on": "valid_rank_ic",
               "ensemble_members": top,
               "backtests": {k: performance_summary(r) for k, r in reports.items()}}
    (out / "summary.json").write_text(json.dumps(summary, indent=2))
    log.info("Summary: %s", json.dumps(summary, indent=2))

    from qlib_bot.report import render_experiments_report

    render_experiments_report(table, summary, reports, out / "experiments.html")
    return table


if __name__ == "__main__":
    main()
