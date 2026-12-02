from datetime import timedelta

import pytest

from tests.conftest import T0, FakeLLM
from trading_desk.http_client import HttpError
from trading_desk.intel import (
    EconomicEvent,
    EventList,
    IntelRepository,
    Observation,
    dashboard_payload,
    fetch_bls,
    fetch_fred,
    imminent_events,
    is_stale,
    macro_context,
    refresh_intel,
)
from trading_desk.llm import LLMError

BLS_OK = {
    "status": "REQUEST_SUCCEEDED",
    "Results": {"series": [
        {"seriesID": "LNS14000000", "data": [
            {"year": "2026", "period": "M10", "value": "4.1"},
            {"year": "2026", "period": "M09", "value": "4.0"},
            {"year": "2025", "period": "M13", "value": "3.9"},
            {"year": "2026", "period": "M08", "value": "-"},
        ]},
        {"seriesID": "CES0000000001", "data": [{"year": "2026", "period": "M10", "value": "159293"}]},
    ]},
}


class FakeHttp:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []

    def request(self, method, url, headers=None, params=None, json_body=None):
        self.calls.append({"method": method, "url": url, "params": params, "body": json_body, "headers": headers})
        reply = self.responses.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


@pytest.fixture
def repo():
    r = IntelRepository(":memory:")
    yield r
    r.close()


def test_fetch_bls_parses_monthly_values_and_skips_annual_and_missing():
    http = FakeHttp((200, BLS_OK))

    rows = fetch_bls(http, 2025, 2026, key="k")

    assert [(r.series_id, r.period, r.value) for r in rows] == [
        ("LNS14000000", "2026-10", 4.1), ("LNS14000000", "2026-09", 4.0), ("CES0000000001", "2026-10", 159293.0)]
    assert http.calls[0]["body"]["registrationkey"] == "k"
    assert "CUSR0000SA0" in http.calls[0]["body"]["seriesid"]


def test_fetch_bls_raises_on_failure():
    with pytest.raises(HttpError, match="seuil"):
        fetch_bls(FakeHttp((200, {"status": "REQUEST_NOT_PROCESSED", "message": ["seuil atteint"]})), 2025, 2026)


def test_fetch_fred_skips_missing_values():
    obs = {"observations": [{"date": "2026-11-28", "value": "4.21"}, {"date": "2026-11-27", "value": "."}]}
    http = FakeHttp(*[(200, obs)] * 4)

    rows = fetch_fred(http, key="secret")

    assert len(rows) == 4 and rows[0].value == 4.21
    assert http.calls[0]["params"]["api_key"] == "secret"
    with pytest.raises(HttpError):
        fetch_fred(FakeHttp((400, {"error_message": "bad"})), key="x")


def test_repository_keeps_latest_and_previous(repo):
    repo.upsert_observations(fetch_bls(FakeHttp((200, BLS_OK)), 2025, 2026), T0)
    repo.upsert_observations([Observation(series_id="LNS14000000", period="2026-10", value=4.2, label="Chômage", source="BLS")], T0)

    unemployment = next(m for m in repo.latest_macro() if m["series_id"] == "LNS14000000")

    assert (unemployment["period"], unemployment["value"], unemployment["previous"]) == ("2026-10", 4.2, 4.0)


def test_events_window_and_imminent_filter(repo):
    repo.upsert_events([
        EconomicEvent(time=T0 + timedelta(minutes=20), name="Non-Farm Payrolls", country="us", importance="Haute"),
        EconomicEvent(time=T0 + timedelta(minutes=5), name="Discours BCE", country="EU", importance="haute"),
        EconomicEvent(time=T0 + timedelta(hours=5), name="ISM", country="US", importance="haute"),
        EconomicEvent(time=T0 + timedelta(minutes=10), name="Stocks pétrole", country="US", importance="basse"),
    ], T0)

    assert imminent_events(repo, T0, 30) == ["Non-Farm Payrolls (14:50 UTC)"]
    assert len(repo.events_between(T0, T0 + timedelta(days=1))) == 4


def test_macro_context_lists_series_events_and_news(repo):
    assert macro_context(repo, T0) == ""
    repo.upsert_observations(fetch_bls(FakeHttp((200, BLS_OK)), 2025, 2026), T0)
    repo.upsert_events([EconomicEvent(time=T0 + timedelta(days=1), name="CPI", country="US", importance="haute", forecast="0.3%")], T0)
    repo.add_news("or", "L'or recule avec la hausse du dollar.", T0)

    text = macro_context(repo, T0)

    assert "Taux de chômage US (%) [2026-10] : 4.1 ; préc. 4" in text
    assert "CPI (haute) prévu 0.3%" in text
    assert "L'or recule" in text


def test_refresh_intel_isolates_failing_sources(repo):
    event = EconomicEvent(time=T0, name="NFP", country="US", importance="haute")
    llm = FakeLLM({EventList: EventList(events=[event])}, research_answer="Rien.")
    http = FakeHttp(HttpError(0, "réseau coupé"))

    report = refresh_intel(repo, http, llm, T0)

    assert report["bls"].startswith("erreur")
    assert report["fred"].startswith("ignoré")
    assert report["calendrier"] == "1 événements" and report["actualités"] == "ok"
    assert is_stale(repo, T0 + timedelta(hours=7), timedelta(hours=6))
    assert not is_stale(repo, T0 + timedelta(hours=1), timedelta(hours=6))


def test_refresh_intel_with_fred_and_llm_error(repo):
    obs = {"observations": [{"date": "2026-11-28", "value": "4.21"}]}
    http = FakeHttp((200, BLS_OK), *[(200, obs)] * 4)

    class BrokenLLM(FakeLLM):
        def research(self, system, prompt):
            raise LLMError("refus")

    report = refresh_intel(repo, http, BrokenLLM({}), T0, fred_key="k")

    assert report["fred"] == "4 valeurs" and report["calendrier"].startswith("erreur")
    payload = dashboard_payload(repo, T0)
    assert {m["source"] for m in payload["macro"]} == {"BLS", "FRED"}
    assert payload["updated"]["bls"] is not None


def test_is_stale_when_never_updated(repo):
    assert is_stale(repo, T0, timedelta(hours=1))


def test_describe_change_for_payrolls_and_cpi():
    from trading_desk.intel import describe_change

    assert describe_change({"series_id": "CES0000000001", "value": 159293, "previous": 159128}) == " → +165 k emplois sur le mois"
    assert describe_change({"series_id": "CUSR0000SA0", "value": 101.0, "previous": 100.0}) == " → +1.00 % sur le mois"
    assert describe_change({"series_id": "DGS10", "value": 4.2, "previous": 4.1}) == ""
    assert describe_change({"series_id": "CES0000000001", "value": 1, "previous": None}) == ""
