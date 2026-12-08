"""Minimal Telegram Bot API client: send an HTML message to one chat."""

from __future__ import annotations

import time

import requests

API_URL = "https://api.telegram.org/bot{token}/{method}"
TIMEOUT = 20
MAX_MESSAGE_LENGTH = 4096
RETRY_ATTEMPTS = 3


class TelegramError(RuntimeError):
    pass


class TelegramClient:
    def __init__(
        self,
        token: str,
        chat_id: str,
        session: requests.Session | None = None,
        sleep=time.sleep,
    ):
        if not token or not chat_id:
            raise ValueError("TELEGRAM_BOT_TOKEN et TELEGRAM_CHAT_ID sont requis")
        self._token = token
        self._chat_id = chat_id
        self._session = session or requests.Session()
        self._sleep = sleep

    def send(self, html: str, image_url: str | None = None) -> None:
        """Send an HTML message; with image_url, the photo is shown above the text."""
        preview = (
            {"url": image_url, "prefer_large_media": True, "show_above_text": True}
            if image_url
            else {"is_disabled": False}
        )
        payload = {
            "chat_id": self._chat_id,
            "text": html[:MAX_MESSAGE_LENGTH],
            "parse_mode": "HTML",
            "link_preview_options": preview,
        }
        url = API_URL.format(token=self._token, method="sendMessage")
        for attempt in range(1, RETRY_ATTEMPTS + 1):
            try:
                response = self._session.post(url, json=payload, timeout=TIMEOUT)
            except requests.RequestException as exc:
                # Never echo the URL: it contains the bot token.
                if attempt == RETRY_ATTEMPTS:
                    raise TelegramError(f"envoi échoué: {exc.__class__.__name__}") from None
                self._sleep(2 * attempt)
                continue
            if response.status_code == 200:
                return
            if response.status_code == 429 and attempt < RETRY_ATTEMPTS:
                retry_after = _retry_after(response)
                self._sleep(retry_after)
                continue
            raise TelegramError(f"Telegram a refusé le message (HTTP {response.status_code}): {_description(response)}")


def _retry_after(response: requests.Response) -> int:
    try:
        return int(response.json().get("parameters", {}).get("retry_after", 5))
    except (ValueError, AttributeError):
        return 5


def _description(response: requests.Response) -> str:
    try:
        return str(response.json().get("description", ""))
    except ValueError:
        return ""
