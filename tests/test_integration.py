"""End-to-end runs on a small synthetic dataset (no network needed)."""

import json

import numpy as np
import pandas as pd
import pytest
import yaml

from qlib_bot import live, research
from qlib_bot.data_builder import normalize_ohlcv, write_qlib_dataset

N_STOCKS = 30
DATES = pd.bdate_range("2017-01-02", "2019-12-31")
SMALL_LGB = {"loss": "mse", "num_leaves": 15, "learning_rate": 0.1, "num_boost_round": 20,
             "early_stopping_rounds": 5, "num_threads": 2, "verbosity": -1}


def _synthetic_frames(seed=0):
    rng = np.random.default_rng(seed)
    frames = {}
    for i, sym in enumerate([f"S{i:02d}" for i in range(N_STOCKS)] + ["^GSPC"]):
        rets = rng.normal(0.0003, 0.015, len(DATES))
        close = 50 * np.exp(np.cumsum(rets)) * (1 + i / 10)
        raw = pd.DataFrame({"Open": close * (1 + rng.normal(0, 0.003, len(DATES))),
                            "High": close * 1.01, "Low": close * 0.99, "Close": close,
                            "Adj Close": close, "Volume": rng.integers(1e5, 1e6, len(DATES)).astype(float)},
                           index=DATES)
        frames[sym] = normalize_ohlcv(raw)
    return frames


@pytest.fixture(scope="module")
def workspace(tmp_path_factory):
    root = tmp_path_factory.mktemp("qlib")
    data_dir = root / "data"
    write_qlib_dataset(_synthetic_frames(), data_dir, universe="sp500")

    with open("config/workflow_lightgbm_alpha158_sp500.yaml") as fh:
        config = yaml.safe_load(fh)
    config["qlib_init"]["provider_uri"] = str(data_dir)
    config["task"]["model"]["kwargs"] = SMALL_LGB
    handler = config["task"]["dataset"]["kwargs"]["handler"]["kwargs"]
    handler.update(start_time="2017-01-02", end_time="2019-12-31",
                   fit_start_time="2017-01-02", fit_end_time="2018-06-30")
    config["task"]["dataset"]["kwargs"]["segments"] = {
        "train": ["2017-04-01", "2018-06-30"], "valid": ["2018-07-01", "2018-12-31"],
        "test": ["2019-01-01", "2019-12-31"]}
    bt = config["port_analysis_config"]["backtest"]
    bt.update(start_time="2019-01-01", end_time="2019-12-31", benchmark="^GSPC")
    config["port_analysis_config"]["strategy"]["kwargs"].update(topk=10, n_drop=2)
    config_path = root / "config.yaml"
    config_path.write_text(yaml.safe_dump(config))
    return root, data_dir, config_path


def test_research_pipeline_writes_results_and_report(workspace):
    root, _, config_path = workspace
    out = root / "report"

    results = research.main(["--config", str(config_path), "--out", str(out)])

    assert results["rank_ic"]["n_days"] > 200
    assert set(results["backtest"]) >= {"strategy", "benchmark", "excess"}
    assert json.loads((out / "results.json").read_text())["ic"]["n_days"] > 200
    page = (out / "report.html").read_text()
    assert "Rank IC moyen" in page and "data:image/png;base64," in page


def test_live_train_then_dry_run_trade(workspace, caplog):
    root, data_dir, config_path = workspace
    model = root / "model.pkl"
    state = root / "state"
    common = ["--data-dir", str(data_dir), "--config", str(config_path), "--model", str(model)]

    live.main(common + ["train", "--train-start", "2017-04-01", "--valid-days", "180"])
    assert model.exists() and model.with_suffix(".json").exists()

    live.main(common + ["trade", "--topk", "5", "--n-drop", "1", "--state-dir", str(state)])

    saved = json.loads(next(state.glob("orders_*.json")).read_text())
    assert saved["executed"] is False
    assert len(saved["orders"]) == 5
    assert all(o["side"] == "buy" and o["qty"] > 0 for o in saved["orders"])
