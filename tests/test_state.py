import json

from bonplan.state import RETENTION_SECONDS, SeenStore


def test_store_round_trip(tmp_path):
    path = tmp_path / "sub" / "seen.json"
    store = SeenStore(path, now=1000)
    assert store.is_empty
    store.add("Vinted:1")
    store.save()

    reloaded = SeenStore(path, now=1001)
    assert "Vinted:1" in reloaded
    assert not reloaded.is_empty


def test_store_forgets_old_entries(tmp_path):
    path = tmp_path / "seen.json"
    path.write_text(json.dumps({"old": 0, "recent": RETENTION_SECONDS}), encoding="utf-8")
    store = SeenStore(path, now=RETENTION_SECONDS + 10)
    assert "old" not in store
    assert "recent" in store


def test_store_ignores_corrupt_file(tmp_path):
    path = tmp_path / "seen.json"
    path.write_text("{not json", encoding="utf-8")
    assert SeenStore(path).is_empty
    path.write_text("[1, 2]", encoding="utf-8")
    assert SeenStore(path).is_empty
