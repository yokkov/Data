"""Daily trading bot: fresh data -> retrain -> score today -> rebalance.

    python -m qlib_bot.live build-data            # download S&P 500 from Yahoo
    python -m qlib_bot.live train                 # (re)train LightGBM, e.g. weekly
    python -m qlib_bot.live trade                 # dry run: print the orders
    python -m qlib_bot.live trade --execute       # send them to Alpaca PAPER account
"""

from __future__ import annotations

import argparse
import copy
import json
import logging
import pickle
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from qlib_bot.broker import AlpacaBroker, Broker, DryRunBroker
from qlib_bot.portfolio import compute_orders, topk_dropout
from qlib_bot.research import load_config

log = logging.getLogger(__name__)

DEFAULT_DATA_DIR = "data/us_live"
DEFAULT_MODEL = "models/lgb_alpha158.pkl"
DEFAULT_CONFIG = "config/workflow_lightgbm_alpha158_sp500.yaml"
DEFAULT_LABEL_HORIZON = 1   # days predicted; config key `label_horizon_days`
FEATURE_LOOKBACK_DAYS = 120  # calendar days; covers Alpha158's 60-trading-day windows
UNIVERSE = "sp500"


def label_lookahead(config: dict) -> int:
    """Trading days after t needed to know t's label: close(t+1+h)/close(t+1)."""
    horizon = int(config.get("label_horizon_days", DEFAULT_LABEL_HORIZON))
    if horizon < 1:
        raise ValueError("label_horizon_days must be >= 1")
    return horizon + 1


def rolling_segments(calendar: pd.DatetimeIndex, train_start: str, valid_days: int,
                     lookahead: int = DEFAULT_LABEL_HORIZON + 1) -> dict:
    """Train on [train_start, valid_start), validate on the last ``valid_days``.

    The last ``lookahead`` dates have no label yet and are excluded.
    """
    last_labelled = calendar[-1 - lookahead]
    valid_start = last_labelled - pd.Timedelta(days=valid_days)
    train_end = calendar[calendar < valid_start][-1]
    if pd.Timestamp(train_start) >= train_end:
        raise ValueError("Not enough history: train_start is after the validation window")
    return {
        "train": (pd.Timestamp(train_start), train_end),
        "valid": (calendar[calendar >= valid_start][0], last_labelled),
    }


def dataset_config(base: dict, start, end, segments: dict, fit_end=None) -> dict:
    """Copy of the YAML dataset config with dates/segments overridden."""
    cfg = copy.deepcopy(base)
    handler = cfg["kwargs"]["handler"]["kwargs"]
    handler.update({
        "start_time": pd.Timestamp(start),
        "end_time": pd.Timestamp(end),
        "fit_start_time": pd.Timestamp(start),
        "fit_end_time": pd.Timestamp(fit_end or end),
        "instruments": UNIVERSE,
    })
    cfg["kwargs"]["segments"] = {k: tuple(pd.Timestamp(d) for d in v) for k, v in segments.items()}
    return cfg


def _init(data_dir: str) -> pd.DatetimeIndex:
    import qlib
    from qlib.data import D

    qlib.init(provider_uri=str(Path(data_dir).expanduser()), region="us")
    return pd.DatetimeIndex(D.calendar(freq="day"))


def cmd_build_data(args) -> None:
    from qlib_bot.data_builder import write_qlib_dataset
    from qlib_bot.fetch import BENCHMARK, download_history, get_sp500_symbols

    symbols = get_sp500_symbols()
    frames = download_history(symbols + [BENCHMARK], start=args.start)
    write_qlib_dataset(frames, args.data_dir, universe=UNIVERSE)
    log.info("Wrote %d symbols to %s", len(frames), args.data_dir)


def cmd_train(args) -> None:
    from qlib.utils import init_instance_by_config
    from qlib.workflow import R

    calendar = _init(args.data_dir)
    config = load_config(args.config)
    segments = rolling_segments(calendar, args.train_start, args.valid_days, label_lookahead(config))
    ds_cfg = dataset_config(config["task"]["dataset"], args.train_start, segments["valid"][1],
                            segments, fit_end=segments["train"][1])
    log.info("Segments: %s", segments)

    model = init_instance_by_config(config["task"]["model"])
    with R.start(experiment_name="live_train"):
        model.fit(init_instance_by_config(ds_cfg))

    path = Path(args.model)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as fh:
        pickle.dump(model, fh)
    meta = {"trained_at": datetime.now(timezone.utc).isoformat(),
            "segments": {k: [str(d.date()) for d in v] for k, v in segments.items()}}
    path.with_suffix(".json").write_text(json.dumps(meta, indent=2))
    log.info("Model saved to %s", path)


def latest_scores_and_prices(data_dir: str, config_path: str, model_path: str):
    """Score every S&P 500 stock on the latest date in the dataset."""
    from qlib.data import D
    from qlib.utils import init_instance_by_config

    calendar = _init(data_dir)
    today = calendar[-1]
    config = load_config(config_path)
    start = today - pd.Timedelta(days=FEATURE_LOOKBACK_DAYS)
    ds_cfg = dataset_config(config["task"]["dataset"], start, today, {"test": (today, today)})

    with open(model_path, "rb") as fh:
        model = pickle.load(fh)  # only load model files you produced yourself
    pred = model.predict(init_instance_by_config(ds_cfg), segment="test")
    scores = pred.xs(today, level="datetime")

    raw_close = D.features(D.instruments(UNIVERSE), ["$close/$factor"], start_time=today, end_time=today)
    prices = raw_close.iloc[:, 0].droplevel("datetime").dropna().to_dict()
    return today, scores, prices


def rebalance(broker: Broker, scores: pd.Series, prices: dict, topk: int, n_drop: int,
              execute: bool) -> list:
    positions = broker.positions()
    target = topk_dropout(scores, current=positions.keys(), k=topk, n_drop=n_drop)
    orders = compute_orders(target, positions, prices, equity=broker.account_equity())
    for order in orders:
        log.info("%s %4d %-6s (~%.0f $)", order.side.upper(), order.qty, order.symbol,
                 order.qty * prices.get(order.symbol, 0))
    if execute:
        for order in orders:
            broker.submit(order)
    return orders


def cmd_trade(args) -> None:
    today, scores, prices = latest_scores_and_prices(args.data_dir, args.config, args.model)
    log.info("Scores for %s: %d stocks. Top 10:\n%s", today.date(), len(scores),
             scores.sort_values(ascending=False).head(10).round(4).to_string())

    use_alpaca = args.execute or args.alpaca_positions
    broker: Broker = AlpacaBroker.from_env(allow_live=args.live_money) if use_alpaca else DryRunBroker()
    orders = rebalance(broker, scores, prices, args.topk, args.n_drop, execute=args.execute)

    state = Path(args.state_dir)
    state.mkdir(parents=True, exist_ok=True)
    (state / f"orders_{today.date()}.json").write_text(json.dumps(
        {"date": str(today.date()), "executed": args.execute,
         "orders": [o.__dict__ for o in orders]}, indent=2))
    log.info("%d orders %s", len(orders), "sent" if args.execute else "(dry run, nothing sent)")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data-dir", default=DEFAULT_DATA_DIR)
    parser.add_argument("--config", default=DEFAULT_CONFIG)
    parser.add_argument("--model", default=DEFAULT_MODEL)
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("build-data", help="download S&P 500 history from Yahoo Finance")
    p.add_argument("--start", default="2010-01-01")
    p.set_defaults(func=cmd_build_data)

    p = sub.add_parser("train", help="train LightGBM on the latest data")
    p.add_argument("--train-start", default="2010-06-01")
    p.add_argument("--valid-days", type=int, default=365)
    p.set_defaults(func=cmd_train)

    p = sub.add_parser("trade", help="score today and rebalance")
    p.add_argument("--topk", type=int, default=20)
    p.add_argument("--n-drop", type=int, default=2)
    p.add_argument("--execute", action="store_true", help="send orders to Alpaca (paper by default)")
    p.add_argument("--alpaca-positions", action="store_true",
                   help="read positions from Alpaca but do not send orders")
    p.add_argument("--live-money", action="store_true", help="allow a non-paper ALPACA_BASE_URL")
    p.add_argument("--state-dir", default="state")
    p.set_defaults(func=cmd_trade)
    return parser


def main(argv: list[str] | None = None) -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    args = build_parser().parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
