import pytest

from data_service.config import Settings, load_settings

KEY = "k" * 32


def test_uses_defaults_when_only_api_key_is_set():
    settings = load_settings({"API_KEY": KEY})

    assert settings == Settings(
        api_key=KEY,
        app_env="development",
        log_level="INFO",
        database_path="data/stock.db",
        rate_limit_per_minute=120,
    )


def test_reads_values_from_environment():
    settings = load_settings(
        {
            "API_KEY": KEY,
            "APP_ENV": "production",
            "LOG_LEVEL": "warning",
            "DATABASE_PATH": "/var/lib/stock.db",
            "RATE_LIMIT_PER_MINUTE": "30",
        }
    )

    assert settings.app_env == "production"
    assert settings.log_level == "WARNING"
    assert settings.database_path == "/var/lib/stock.db"
    assert settings.rate_limit_per_minute == 30


@pytest.mark.parametrize("env", [{}, {"API_KEY": "short"}, {"API_KEY": "   "}])
def test_rejects_missing_or_short_api_key(env):
    with pytest.raises(ValueError, match="API_KEY"):
        load_settings(env)


def test_rejects_unknown_app_env():
    with pytest.raises(ValueError, match="APP_ENV"):
        load_settings({"API_KEY": KEY, "APP_ENV": "staging-ish"})


def test_rejects_unknown_log_level():
    with pytest.raises(ValueError, match="LOG_LEVEL"):
        load_settings({"API_KEY": KEY, "LOG_LEVEL": "LOUD"})


@pytest.mark.parametrize("value", ["abc", "0", "-5"])
def test_rejects_invalid_rate_limit(value):
    with pytest.raises(ValueError, match="RATE_LIMIT_PER_MINUTE"):
        load_settings({"API_KEY": KEY, "RATE_LIMIT_PER_MINUTE": value})


def test_api_key_is_hidden_from_repr():
    assert KEY not in repr(load_settings({"API_KEY": KEY}))


def test_settings_are_immutable():
    settings = load_settings({"API_KEY": KEY})

    with pytest.raises(AttributeError):
        settings.app_env = "production"  # type: ignore[misc]
