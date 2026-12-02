from trading_desk.models import Side
from pathlib import Path

from tests.conftest import FakeLLM, T0, bullish_answers, make_bars
from trading_desk.cli import format_decision, run_once
from trading_desk.desk import RiskLimits
from trading_desk.broker import PaperBroker, SafetyLimits
from trading_desk.paper_broker import load_portfolio


def paper(tmp_path: Path) -> PaperBroker:
    return PaperBroker(tmp_path / "portfolio.json", 10_000, SafetyLimits(kill_switch=tmp_path / "STOP"))


class StaticProvider:
    def __init__(self, bars_by_ticker):
        self.bars_by_ticker = bars_by_ticker

    def get_bars(self, ticker):
        if ticker not in self.bars_by_ticker:
            raise FileNotFoundError(ticker)
        return self.bars_by_ticker[ticker]


def spike_bars():
    return make_bars([12.0] * 20 + [12.40], volumes=[1000.0] * 20 + [4000.0])


def test_run_once_opens_position_and_persists(tmp_path: Path):
    provider = StaticProvider({"ABC": spike_bars()})

    report = run_once(["ABC"], provider, FakeLLM(bullish_answers()), paper(tmp_path), tmp_path, RiskLimits(), 10_000, now=T0)

    portfolio = load_portfolio(tmp_path / "portfolio.json", initial_cash=0)
    assert [p.ticker for p in portfolio.positions] == ["ABC"]
    assert "ACHETER" in report


def test_run_once_reports_data_errors_and_continues(tmp_path: Path):
    provider = StaticProvider({"ABC": spike_bars()})

    report = run_once(["ZZZ", "ABC"], provider, FakeLLM(bullish_answers()), paper(tmp_path), tmp_path, RiskLimits(), 10_000, now=T0)

    assert "ZZZ" in report and "erreur" in report.lower()
    assert "ABC" in report


def test_format_decision_shows_transcript_and_override(snapshot):
    from trading_desk.desk import run_desk
    from trading_desk.models import TraderPlan

    plan = TraderPlan(message="x", wants_trade=True, side=Side.ACHAT, entry=12.40, target=12.45, stop=12.05)
    decision = run_desk(snapshot, FakeLLM(bullish_answers(plan)), RiskLimits())

    text = format_decision(decision)

    assert "[Scanner]" in text and "[Chef]" in text
    assert "ATTENDRE" in text and "garde-fou" in text


def test_run_once_writes_journal_next_to_portfolio(tmp_path: Path):
    from trading_desk.journal import load_journal

    provider = StaticProvider({"ABC": spike_bars()})

    run_once(["ABC", "ZZZ"], provider, FakeLLM(bullish_answers()), paper(tmp_path), tmp_path, RiskLimits(), 10_000, now=T0)

    journal = load_journal(tmp_path / "journal.json", initial_cash=0)
    assert journal.initial_cash == 10_000
    assert [e.ticker for e in journal.entries] == ["ABC", "ZZZ"]
    assert journal.entries[0].decision.verdict.value == "ACHETER"
    assert journal.entries[0].snapshot.ticker == "ABC"
    assert journal.entries[1].error
    assert len(journal.equity_curve) == 1


def test_kill_switch_prevents_new_positions(tmp_path: Path):
    (tmp_path / "STOP").write_text("")
    provider = StaticProvider({"ABC": spike_bars()})

    report = run_once(["ABC"], provider, FakeLLM(bullish_answers()), paper(tmp_path), tmp_path, RiskLimits(), 10_000, now=T0)

    assert load_portfolio(tmp_path / "portfolio.json", initial_cash=0).positions == ()
    assert "Arrêt d'urgence" in report


def test_run_once_uses_intel_database(tmp_path: Path):
    from datetime import timedelta

    from trading_desk.intel import EconomicEvent, IntelRepository, Observation
    from trading_desk.journal import load_journal

    repo = IntelRepository(":memory:")
    repo.upsert_observations([Observation(series_id="LNS14000000", period="2026-10", value=4.1, label="Chômage", source="BLS")], T0)
    repo.upsert_events([EconomicEvent(time=T0 + timedelta(minutes=10), name="Non-Farm Payrolls", country="US", importance="haute")], T0)
    provider = StaticProvider({"ABC": spike_bars()})

    report = run_once(["ABC"], provider, FakeLLM(bullish_answers(), research_answer="Dollar en hausse."),
                      paper(tmp_path), tmp_path, RiskLimits(), 10_000, intel=repo, now=T0)

    decision = load_journal(tmp_path / "journal.json", 0).entries[0].decision
    assert decision.verdict.value == "ATTENDRE" and "Non-Farm Payrolls" in report
    assert repo.recent_news(1)[0]["text"] == "Dollar en hausse."
    repo.close()
