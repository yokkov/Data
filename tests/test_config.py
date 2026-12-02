import pytest

from data_service.config import Settings, load_settings


def test_uses_defaults_when_environment_is_empty():
    settings = load_settings({})

    assert settings == Settings(app_env="development", log_level="INFO")


def test_reads_values_from_environment():
    settings = load_settings({"APP_ENV": "production", "LOG_LEVEL": "warning"})

    assert settings.app_env == "production"
    assert settings.log_level == "WARNING"


def test_rejects_unknown_app_env():
    with pytest.raises(ValueError, match="APP_ENV"):
        load_settings({"APP_ENV": "staging-ish"})


def test_rejects_unknown_log_level():
    with pytest.raises(ValueError, match="LOG_LEVEL"):
        load_settings({"LOG_LEVEL": "LOUD"})


def test_settings_are_immutable():
    settings = load_settings({})

    with pytest.raises(AttributeError):
        settings.app_env = "production"  # type: ignore[misc]
