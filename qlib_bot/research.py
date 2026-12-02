"""Research pipeline: data -> Alpha158 -> LightGBM -> IC / quantiles -> backtest -> report.

Usage::

    python -m qlib_bot.research --config config/workflow_lightgbm_alpha158_sp500.yaml
"""

from __future__ import annotations

import argparse
import copy
import json
import logging
from pathlib import Path

import pandas as pd
import yaml

from qlib_bot.metrics import daily_ic, quantile_returns, summarize_ic

log = logging.getLogger(__name__)
TRADING_DAYS = 252


def load_config(path: str | Path) -> dict:
    with open(path) as fh:
        return yaml.safe_load(fh)


def init_qlib(config: dict) -> None:
    import qlib

    init = config["qlib_init"]
    qlib.init(provider_uri=str(Path(init["provider_uri"]).expanduser()), region=init["region"])


def train_and_predict(config: dict):
    """Fit the model on train/valid and score the test segment."""
    from qlib.data.dataset.handler import DataHandlerLP
    from qlib.utils import init_instance_by_config
    from qlib.workflow import R

    task = config["task"]
    model = init_instance_by_config(task["model"])
    dataset = init_instance_by_config(task["dataset"])
    log.info("Training %s ...", task["model"]["class"])
    with R.start(experiment_name="research"):
        model.fit(dataset)

    pred = model.predict(dataset, segment="test")
    label = dataset.prepare("test", col_set="label", data_key=DataHandlerLP.DK_R).iloc[:, 0]
    return model, dataset, pred.rename("score"), label.rename("label")


def _clamp_backtest_end(end_time) -> pd.Timestamp:
    """Qlib's backtest needs one trading day after ``end_time`` to exist."""
    from qlib.data import D

    calendar = D.calendar(freq="day")
    return min(pd.Timestamp(end_time), pd.Timestamp(calendar[-2]))


def run_backtest(pred: pd.Series, config: dict) -> pd.DataFrame:
    """Run Qlib's daily TopkDropout backtest on the predictions."""
    from qlib.contrib.evaluate import backtest_daily
    from qlib.contrib.strategy import TopkDropoutStrategy

    port = copy.deepcopy(config["port_analysis_config"])
    strategy = TopkDropoutStrategy(signal=pred, **{
        k: v for k, v in port["strategy"]["kwargs"].items() if k != "signal"
    })
    bt = port["backtest"]
    report, _ = backtest_daily(
        start_time=bt["start_time"],
        end_time=_clamp_backtest_end(bt["end_time"]),
        strategy=strategy,
        account=bt["account"],
        benchmark=bt["benchmark"],
        exchange_kwargs=bt["exchange_kwargs"],
    )
    return report


def performance_summary(report: pd.DataFrame) -> dict:
    """Annualised return, volatility, Sharpe and max drawdown (strategy vs benchmark)."""
    strat = report["return"] - report["cost"]
    bench = report["bench"]
    excess = strat - bench

    def _stats(r: pd.Series) -> dict:
        equity = (1 + r).cumprod()
        vol = r.std() * TRADING_DAYS**0.5
        ann = equity.iloc[-1] ** (TRADING_DAYS / len(r)) - 1
        return {
            "annual_return": float(ann),
            "annual_volatility": float(vol),
            "sharpe": float(r.mean() * TRADING_DAYS / vol) if vol > 0 else float("nan"),
            "max_drawdown": float((equity / equity.cummax() - 1).min()),
        }

    return {
        "strategy": _stats(strat),
        "benchmark": _stats(bench),
        "excess": _stats(excess),
        "avg_daily_turnover": float(report["turnover"].mean()),
    }


def main(argv: list[str] | None = None) -> dict:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", default="config/workflow_lightgbm_alpha158_sp500.yaml")
    parser.add_argument("--out", default="reports/research")
    parser.add_argument("--quantiles", type=int, default=5)
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    config = load_config(args.config)
    init_qlib(config)
    _, _, pred, label = train_and_predict(config)

    ic = daily_ic(pred, label, "pearson")
    rank_ic = daily_ic(pred, label, "spearman")
    quantiles = quantile_returns(pred, label, args.quantiles)
    report = run_backtest(pred, config)

    results = {
        "ic": summarize_ic(ic),
        "rank_ic": summarize_ic(rank_ic),
        "quantile_mean_daily_return": quantiles.mean().to_dict(),
        "backtest": performance_summary(report),
    }

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    pred.to_frame().to_pickle(out / "pred.pkl")
    (out / "results.json").write_text(json.dumps(results, indent=2))

    from qlib_bot.report import render_report

    html_path = render_report(results, ic, rank_ic, quantiles, report, out / "report.html")
    log.info("Results: %s", json.dumps(results, indent=2))
    log.info("Report written to %s", html_path)
    return results


if __name__ == "__main__":
    main()
