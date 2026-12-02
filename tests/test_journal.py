from datetime import timedelta
from pathlib import Path

from tests.conftest import T0
from trading_desk.journal import EquityPoint, Journal, JournalEntry, load_journal, record_round, save_journal
from trading_desk.models import Decision, Verdict


def entry(i: int) -> JournalEntry:
    return JournalEntry(time=T0 + timedelta(minutes=i), ticker="XAUUSD", price=2650.0 + i,
                        decision=Decision(ticker="XAUUSD", verdict=Verdict.PASSER))


def test_record_round_appends_without_mutating():
    start = Journal(initial_cash=10_000)

    after = record_round(start, [entry(0)], EquityPoint(time=T0, equity=10_050))

    assert start.entries == () and start.equity_curve == ()
    assert after.entries[0].price == 2650.0
    assert after.equity_curve[0].equity == 10_050


def test_record_round_keeps_only_recent_history():
    journal = Journal(initial_cash=1)
    for i in range(30):
        journal = record_round(journal, [entry(i)], EquityPoint(time=T0, equity=i), max_entries=10, max_points=5)

    assert len(journal.entries) == 10 and journal.entries[-1].price == 2679.0
    assert [p.equity for p in journal.equity_curve] == [25, 26, 27, 28, 29]


def test_journal_roundtrip_and_default(tmp_path: Path):
    path = tmp_path / "j" / "journal.json"
    journal = record_round(Journal(initial_cash=5), [entry(1)], EquityPoint(time=T0, equity=5))

    save_journal(journal, path)

    assert load_journal(path, initial_cash=999) == journal
    assert load_journal(tmp_path / "none.json", initial_cash=7) == Journal(initial_cash=7)
