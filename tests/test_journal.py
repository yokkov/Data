import json

from bonplan.journal import MAX_ENTRIES, RETENTION_SECONDS, DealJournal
from bonplan.scoring import evaluate

NOW = 1_800_000_000.0


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_save_writes_scored_listing_fields(tmp_path, catalog, listing):
    path = tmp_path / "annonces.json"
    evaluation = evaluate(listing, catalog)
    journal = DealJournal(path, now=NOW)

    journal.record([evaluation], sent_keys={listing.key})
    journal.save()

    data = read(path)
    assert data["genere_le"] == "2027-01-15T08:00:00Z"
    [entry] = data["annonces"]
    assert entry == {
        "cle": "Vinted:111",
        "source": "Vinted",
        "titre": "iPhone 14 Pro 128 Go noir",
        "modele": "iPhone 14 Pro",
        "stockage": 128,
        "prix": 310.0,
        "frais": 16.2,
        "cout": 326.2,
        "cote": 465,
        "marge": evaluation.margin,
        "note": evaluation.score,
        "verdict": evaluation.grade.label,
        "alertes": [],
        "url": "https://www.vinted.fr/items/111",
        "image": "",
        "vu_le": "2027-01-15T08:00:00Z",
        "alerte_envoyee": True,
    }


def test_record_keeps_first_seen_time_and_sent_flag(tmp_path, catalog, listing):
    path = tmp_path / "annonces.json"
    evaluation = evaluate(listing, catalog)
    first = DealJournal(path, now=NOW)
    first.record([evaluation], sent_keys={listing.key})
    first.save()

    later = DealJournal(path, now=NOW + 900)
    later.record([evaluation], sent_keys=set())
    later.save()

    [entry] = read(path)["annonces"]
    assert entry["vu_le"] == "2027-01-15T08:00:00Z"
    assert entry["alerte_envoyee"] is True


def test_old_entries_are_dropped_and_newest_come_first(tmp_path, catalog, make_listing):
    path = tmp_path / "annonces.json"
    old = evaluate(make_listing(item_id="old"), catalog)
    new = evaluate(make_listing(item_id="new"), catalog)
    first = DealJournal(path, now=NOW)
    first.record([old], sent_keys=set())
    first.save()

    later = DealJournal(path, now=NOW + RETENTION_SECONDS + 1)
    later.record([new], sent_keys=set())
    later.save()

    assert [e["cle"] for e in read(path)["annonces"]] == ["Vinted:new"]


def test_journal_is_capped(tmp_path, catalog, make_listing):
    path = tmp_path / "annonces.json"
    evaluations = [
        evaluate(make_listing(item_id=str(i)), catalog) for i in range(MAX_ENTRIES + 5)
    ]
    journal = DealJournal(path, now=NOW)

    journal.record(evaluations, sent_keys=set())
    journal.save()

    assert len(read(path)["annonces"]) == MAX_ENTRIES


def test_unreadable_file_starts_empty(tmp_path):
    path = tmp_path / "annonces.json"
    path.write_text("pas du json", encoding="utf-8")

    DealJournal(path, now=NOW).save()

    assert read(path)["annonces"] == []


def test_entries_with_bad_fields_are_ignored(tmp_path):
    path = tmp_path / "annonces.json"
    path.write_text(
        json.dumps({"annonces": [{"cle": "x", "vu_le": "pas une date"}, "texte", {"cle": 3}]}),
        encoding="utf-8",
    )

    DealJournal(path, now=NOW).save()

    assert read(path)["annonces"] == []
