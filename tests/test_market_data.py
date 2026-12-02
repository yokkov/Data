from pathlib import Path

import pytest

from tests.conftest import make_bars
from trading_desk.market_data import CsvProvider, compute_snapshot


def test_snapshot_flags_volume_spike_against_average():
    bars = make_bars([10.0] * 20 + [10.5], volumes=[1000.0] * 20 + [4000.0])

    snap = compute_snapshot("ABC", bars)

    assert snap.volume_ratio == pytest.approx(4.0)
    assert snap.change_pct == pytest.approx(5.0)
    assert snap.last_price == 10.5


def test_snapshot_uses_only_available_bars_when_history_is_short():
    bars = make_bars([10.0, 11.0], volumes=[100.0, 300.0])

    snap = compute_snapshot("abc", bars)

    assert snap.ticker == "ABC"
    assert snap.volume_ratio == pytest.approx(3.0)
    assert snap.high_20 == pytest.approx(11.0 * 1.01)


def test_snapshot_rejects_too_little_data():
    with pytest.raises(ValueError, match="au moins 2"):
        compute_snapshot("ABC", make_bars([10.0]))


def test_snapshot_handles_zero_average_volume():
    snap = compute_snapshot("ABC", make_bars([10.0, 10.0], volumes=[0.0, 0.0]))

    assert snap.volume_ratio == 0.0


def test_csv_provider_reads_bars(tmp_path: Path):
    (tmp_path / "ABC.csv").write_text(
        "time,open,high,low,close,volume\n"
        "2026-12-01T14:30:00+00:00,10,11,9,10.5,1000\n"
        "2026-12-01T14:45:00+00:00,10.5,11,10,10.8,2500\n"
    )

    bars = CsvProvider(tmp_path).get_bars("abc")

    assert [b.close for b in bars] == [10.5, 10.8]
    assert bars[1].volume == 2500


def test_csv_provider_reports_missing_file(tmp_path: Path):
    with pytest.raises(FileNotFoundError, match="ZZZ"):
        CsvProvider(tmp_path).get_bars("ZZZ")


def test_csv_provider_rejects_bad_ticker(tmp_path: Path):
    with pytest.raises(ValueError):
        CsvProvider(tmp_path).get_bars("../secret")


def test_snapshot_measures_range_expansion_without_volume():
    from tests.conftest import T0
    from trading_desk.models import Bar
    from datetime import timedelta

    quiet = [Bar(time=T0 + timedelta(minutes=i), open=2000, high=2001, low=1999, close=2000, volume=0) for i in range(20)]
    burst = Bar(time=T0 + timedelta(minutes=20), open=2000, high=2012, low=1998, close=2010, volume=0)

    snap = compute_snapshot("XAUUSD", [*quiet, burst])

    assert snap.volume_ratio == 0.0
    assert snap.range_ratio == pytest.approx(7.0)
    assert snap.has_volume is False


def test_snapshot_has_volume_when_bars_report_it():
    snap = compute_snapshot("ABC", make_bars([10.0, 10.5], volumes=[100.0, 200.0]))

    assert snap.has_volume is True


def test_yahoo_symbol_maps_gold_aliases():
    from trading_desk.market_data import yahoo_symbol

    assert yahoo_symbol("xauusd") == "GC=F"
    assert yahoo_symbol("GOLD") == "GC=F"
    assert yahoo_symbol("AAPL") == "AAPL"
