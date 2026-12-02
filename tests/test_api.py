from fastapi.testclient import TestClient

from data_service import __version__
from data_service.api import create_app


def test_health_is_public_and_returns_envelope(anon_client):
    response = anon_client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "success": True,
        "data": {"status": "ok", "version": __version__, "env": "test"},
        "error": None,
        "meta": None,
    }


def test_unknown_route_returns_404_in_envelope(client):
    response = client.get("/does-not-exist")

    assert response.status_code == 404
    assert response.json() == {
        "success": False,
        "data": None,
        "error": "Not Found",
        "meta": None,
    }


def test_wrong_method_returns_405_in_envelope(client):
    response = client.post("/health")

    assert response.status_code == 405
    assert response.json()["error"] == "Method Not Allowed"


def test_create_app_loads_settings_from_environment(monkeypatch, tmp_path):
    monkeypatch.setenv("API_KEY", "e" * 32)
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "nested" / "stock.db"))

    response = TestClient(create_app()).get("/health")

    assert response.json()["data"]["env"] == "production"
    assert (tmp_path / "nested" / "stock.db").exists()
