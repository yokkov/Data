from fastapi.testclient import TestClient

from data_service.api import create_app
from data_service.rate_limit import RateLimiter


class FakeClock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def test_allows_requests_up_to_the_limit_then_blocks():
    limiter = RateLimiter(limit=2, window_seconds=60, clock=FakeClock())

    assert [limiter.allow("a") for _ in range(3)] == [True, True, False]


def test_limits_each_client_separately():
    limiter = RateLimiter(limit=1, window_seconds=60, clock=FakeClock())

    assert limiter.allow("a") is True
    assert limiter.allow("b") is True
    assert limiter.allow("a") is False


def test_allows_again_once_the_window_has_passed():
    clock = FakeClock()
    limiter = RateLimiter(limit=1, window_seconds=60, clock=clock)
    limiter.allow("a")

    clock.now = 60.0

    assert limiter.allow("a") is True


def test_api_returns_429_in_envelope_when_limit_exceeded(settings):
    from dataclasses import replace

    client = TestClient(create_app(replace(settings, rate_limit_per_minute=2)))

    statuses = [client.get("/health").status_code for _ in range(3)]

    assert statuses == [200, 200, 429]
    assert client.get("/health").json()["error"] == "Too many requests"
