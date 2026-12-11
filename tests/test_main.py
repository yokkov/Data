from dataclasses import replace

import pytest

from bonplan import main as app
import json

from bonplan.config import ConfigError, Settings
from bonplan.journal import DealJournal
from bonplan.models import Listing
from bonplan.sources import SourceError
from bonplan.state import SeenStore
from bonplan.telegram import TelegramError

BASE_ENV = {"TELEGRAM_BOT_TOKEN": "t", "TELEGRAM_CHAT_ID": "c"}


class FakeSource:
    def __init__(self, name, listings=(), error=None):
        self.name = name
        self._listings = list(listings)
        self._error = error
        self.calls = 0

    def search(self, query):
        self.calls += 1
        if self._error:
            raise self._error
        return self._listings


class FakeSender:
    def __init__(self, fail_after=None):
        self.messages = []
        self.images = []
        self._fail_after = fail_after

    def send(self, html, image_url=None):
        if self._fail_after is not None and len(self.messages) >= self._fail_after:
            raise TelegramError("boom")
        self.messages.append(html)
        self.images.append(image_url)


@pytest.fixture
def settings(tmp_path):
    env = {**BASE_ENV, "STATE_PATH": str(tmp_path / "seen.json")}
    return Settings.from_env(env)


def run(settings, sources, sender, catalog, store=None):
    store = store or SeenStore(settings.state_path)
    return app.run(settings, sources, sender, store, catalog, sleep=lambda _: None), store


def test_run_sends_new_deals_once(settings, catalog, listing):
    source = FakeSource("Vinted", [listing])
    sender = FakeSender()

    first, _ = run(settings, [source], sender, catalog)
    second, _ = run(settings, [source], sender, catalog)

    assert (first.fetched, first.new, first.candidates, first.sent) == (1, 1, 1, 1)
    assert (second.new, second.sent) == (0, 0)
    assert len(sender.messages) == 1
    assert source.calls == 2 * len(catalog.model_names)


def test_run_sends_best_first_and_caps_count(settings, catalog, make_listing):
    capped = replace(settings, max_alerts_per_run=1)
    listings = [make_listing(item_id="a", price=400), make_listing(item_id="b", price=250)]
    sender = FakeSender()

    report, store = run(capped, [FakeSource("Vinted", listings)], sender, catalog)

    assert report.sent == 1
    assert "250 €" in sender.messages[0]
    assert "Vinted:a" not in store


def test_run_sends_blocked_by_default_and_can_skip_them(settings, catalog, make_listing):
    blocked = make_listing(description="bloqué iCloud")
    sender = FakeSender()
    report, _ = run(settings, [FakeSource("Vinted", [blocked])], sender, catalog)
    assert report.sent == 1
    assert "iCLOUD / BLACKLIST" in sender.messages[0]

    skipped = replace(settings, send_blocked=False)
    other_store = SeenStore(settings.state_path.with_name("b.json"))
    report, _ = run(skipped, [FakeSource("Vinted", [blocked])], FakeSender(), catalog, other_store)
    assert report.sent == 0


def test_run_sends_listing_photo(settings, catalog, make_listing):
    sender = FakeSender()
    run(settings, [FakeSource("Vinted", [make_listing(image_url="https://img/1.jpg")])], sender, catalog)
    assert sender.images == ["https://img/1.jpg"]


def test_run_keeps_going_when_a_source_fails(settings, catalog, listing):
    broken = FakeSource("eBay", error=SourceError("HTTP 500"))
    report, _ = run(settings, [broken, FakeSource("Vinted", [listing])], FakeSender(), catalog)
    assert broken.calls == 1
    assert report.sent == 1
    assert report.errors == ("eBay: HTTP 500",)


def test_run_leaves_unsent_alert_for_next_time_on_telegram_error(settings, catalog, listing):
    report, store = run(settings, [FakeSource("Vinted", [listing])], FakeSender(fail_after=0), catalog)
    assert report.sent == 0
    assert listing.key not in store
    assert report.errors == ("Telegram: boom",)


def test_run_records_deals_in_journal(settings, catalog, make_listing):
    capped = replace(settings, max_alerts_per_run=1)
    listings = [make_listing(item_id="a", price=400), make_listing(item_id="b", price=250)]
    path = settings.state_path.with_name("annonces.json")
    journal = DealJournal(path)

    app.run(
        capped, [FakeSource("Vinted", listings)], FakeSender(), SeenStore(settings.state_path),
        catalog, sleep=lambda _: None, journal=journal,
    )

    rows = json.loads(path.read_text(encoding="utf-8"))["annonces"]
    assert {r["cle"]: r["alerte_envoyee"] for r in rows} == {"Vinted:a": False, "Vinted:b": True}


def test_run_marks_uninteresting_listings_as_seen(settings, catalog, make_listing):
    expensive = make_listing(item_id="x", price=460)
    _, store = run(settings, [FakeSource("Vinted", [expensive])], FakeSender(), catalog)
    assert "Vinted:x" in store


def test_settings_requires_telegram_unless_dry_run():
    with pytest.raises(ConfigError, match="TELEGRAM"):
        Settings.from_env({})
    assert Settings.from_env({"DRY_RUN": "1"}).dry_run


def test_settings_requires_a_source():
    with pytest.raises(ConfigError, match="source"):
        Settings.from_env({**BASE_ENV, "ENABLE_VINTED": "0"})


def test_settings_rejects_bad_numbers():
    with pytest.raises(ConfigError, match="MARGE_MIN"):
        Settings.from_env({**BASE_ENV, "MARGE_MIN": "abc"})
    with pytest.raises(ConfigError, match="MAX_ALERTS"):
        Settings.from_env({**BASE_ENV, "MAX_ALERTS_PER_RUN": "0"})


def test_settings_reads_overrides():
    settings = Settings.from_env(
        {**BASE_ENV, "EBAY_CLIENT_ID": "i", "EBAY_CLIENT_SECRET": "s", "MARGE_MIN": "50", "SEND_BLOCKED": "non",
         "VINTED_PROXY_URL": "http://user:pass@proxy:8000"}
    )
    assert settings.ebay_enabled
    assert settings.rules.min_margin == 50
    assert not settings.send_blocked
    assert settings.vinted_proxy_url == "http://user:pass@proxy:8000"
    assert [s.name for s in app.build_sources(settings)] == ["eBay", "Vinted"]


def test_main_dry_run_prints_alerts(monkeypatch, tmp_path, capsys, listing):
    monkeypatch.setenv("DRY_RUN", "1")
    monkeypatch.setenv("STATE_PATH", str(tmp_path / "seen.json"))
    monkeypatch.setattr(app, "build_sources", lambda s: [FakeSource("Vinted", [listing])])
    monkeypatch.setattr(app.time, "sleep", lambda _: None)

    assert app.main() == 0
    assert "ALERTE ARBITRAGE" in capsys.readouterr().out
    assert (tmp_path / "annonces.json").exists()


def test_main_fails_when_every_source_fails(monkeypatch, tmp_path):
    monkeypatch.setenv("DRY_RUN", "1")
    monkeypatch.setenv("STATE_PATH", str(tmp_path / "seen.json"))
    monkeypatch.setattr(app, "build_sources", lambda s: [FakeSource("Vinted", error=SourceError("HTTP 403"))])
    assert app.main() == 1


def test_main_reports_bad_config(monkeypatch):
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    monkeypatch.delenv("DRY_RUN", raising=False)
    assert app.main() == 2


def test_listing_key_and_total_cost():
    listing = Listing("eBay", "1", "t", 100, "u", shipping=5.5, buyer_fee=1)
    assert (listing.key, listing.total_cost) == ("eBay:1", 106.5)


class FakeAnalyzer:
    def __init__(self, verdict=None, error=None):
        self.verdict, self.error, self.calls = verdict, error, 0

    def analyze(self, evaluation):
        from bonplan.ia import AiAnalysis
        self.calls += 1
        if self.error:
            raise self.error
        return AiAnalysis(self.verdict, "Conseil IA.")


def run_with_ai(settings, catalog, listing, analyzer):
    sender = FakeSender()
    store = SeenStore(settings.state_path)
    report = app.run(settings, [FakeSource("Vinted", [listing])], sender, store, catalog,
                     sleep=lambda _: None, analyzer=analyzer)
    return report, sender, store


def test_run_adds_ai_opinion_to_alert(settings, catalog, listing):
    from bonplan.ia import Verdict
    report, sender, _ = run_with_ai(settings, catalog, listing, FakeAnalyzer(Verdict.PRUDENCE))
    assert report.sent == 1 and "Conseil IA." in sender.messages[0]


def test_run_skips_off_topic_listing_and_marks_it_seen(settings, catalog, listing):
    from bonplan.ia import Verdict
    report, sender, store = run_with_ai(settings, catalog, listing, FakeAnalyzer(Verdict.HORS_SUJET))
    assert report.sent == 0 and sender.messages == [] and listing.key in store


def test_run_leaves_off_topic_listing_out_of_journal(settings, catalog, listing):
    from bonplan.ia import Verdict
    path = settings.state_path.with_name("annonces.json")

    app.run(
        settings, [FakeSource("Vinted", [listing])], FakeSender(), SeenStore(settings.state_path),
        catalog, sleep=lambda _: None, analyzer=FakeAnalyzer(Verdict.HORS_SUJET),
        journal=DealJournal(path),
    )

    assert json.loads(path.read_text(encoding="utf-8"))["annonces"] == []


def test_run_sends_alert_without_ai_when_analysis_fails(settings, catalog, listing):
    from bonplan.ia import AiError
    report, sender, _ = run_with_ai(settings, catalog, listing, FakeAnalyzer(error=AiError("down")))
    assert report.sent == 1 and "Avis IA" not in sender.messages[0]
    assert report.errors == ("IA: down",)


def test_settings_reads_ai_options():
    from bonplan.ia import DEFAULT_BASE_URL, DEFAULT_MODEL
    default = Settings.from_env({**BASE_ENV, "ANTHROPIC_BASE_URL": " "})
    assert not default.ia_enabled and app.build_analyzer(default) is None
    assert (default.ia_base_url, default.ia_model) == (DEFAULT_BASE_URL, DEFAULT_MODEL)
    custom = Settings.from_env({**BASE_ENV, "ANTHROPIC_API_KEY": "k",
                                "ANTHROPIC_BASE_URL": "https://apinex.example", "IA_MODEL": "x"})
    assert custom.ia_enabled and custom.ia_model == "x"
    assert app.build_analyzer(custom) is not None
