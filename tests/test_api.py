from fastapi.testclient import TestClient

from data_service import __version__
from data_service.api import create_app
from data_service.config import Settings


def make_client() -> TestClient:
    settings = Settings(app_env="test", log_level="INFO")
    return TestClient(create_app(settings))


def test_health_returns_ok_in_envelope():
    response = make_client().get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "success": True,
        "data": {"status": "ok", "version": __version__, "env": "test"},
        "error": None,
    }


def test_unknown_route_returns_404_in_envelope():
    response = make_client().get("/does-not-exist")

    assert response.status_code == 404
    assert response.json() == {"success": False, "data": None, "error": "Not Found"}


def test_wrong_method_returns_405_in_envelope():
    response = make_client().post("/health")

    assert response.status_code == 405
    assert response.json()["success"] is False
    assert response.json()["error"] == "Method Not Allowed"


def test_create_app_loads_settings_from_environment(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")

    response = TestClient(create_app()).get("/health")

    assert response.json()["data"]["env"] == "production"
