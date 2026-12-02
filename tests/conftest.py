import pytest
from fastapi.testclient import TestClient

from data_service.api import create_app
from data_service.config import Settings

API_KEY = "test-key-0123456789abcdef"


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        api_key=API_KEY,
        app_env="test",
        database_path=str(tmp_path / "stock.db"),
        rate_limit_per_minute=1000,
    )


@pytest.fixture
def client(settings) -> TestClient:
    return TestClient(create_app(settings), headers={"X-API-Key": API_KEY})


@pytest.fixture
def anon_client(settings) -> TestClient:
    return TestClient(create_app(settings))
