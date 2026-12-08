from unittest.mock import MagicMock

import pytest
import requests

from bonplan.telegram import TelegramClient, TelegramError


def response(status=200, payload=None):
    resp = MagicMock()
    resp.status_code = status
    resp.json.return_value = payload or {}
    return resp


def make_client(*responses):
    session = MagicMock()
    session.post.side_effect = list(responses)
    sleeps = []
    return TelegramClient("123:ABC", "42", session=session, sleep=sleeps.append), session, sleeps


def test_send_posts_html_message_to_chat():
    client, session, _ = make_client(response())
    client.send("<b>hello</b>")
    url = session.post.call_args.args[0]
    payload = session.post.call_args.kwargs["json"]
    assert url == "https://api.telegram.org/bot123:ABC/sendMessage"
    assert payload["chat_id"] == "42"
    assert payload["parse_mode"] == "HTML"
    assert payload["text"] == "<b>hello</b>"


def test_send_shows_listing_photo_above_text():
    client, session, _ = make_client(response())
    client.send("hi", image_url="https://img/1.jpg")
    preview = session.post.call_args.kwargs["json"]["link_preview_options"]
    assert preview == {
        "url": "https://img/1.jpg",
        "prefer_large_media": True,
        "show_above_text": True,
    }


def test_send_truncates_long_messages():
    client, session, _ = make_client(response())
    client.send("x" * 5000)
    assert len(session.post.call_args.kwargs["json"]["text"]) == 4096


def test_send_waits_and_retries_when_rate_limited():
    client, session, sleeps = make_client(
        response(429, {"parameters": {"retry_after": 7}}), response()
    )
    client.send("hi")
    assert session.post.call_count == 2
    assert sleeps == [7]


def test_send_retries_network_errors_then_fails_without_leaking_token():
    client, _, sleeps = make_client(*[requests.ConnectionError("https://api.telegram.org/bot123:ABC")] * 3)
    with pytest.raises(TelegramError) as info:
        client.send("hi")
    assert "123:ABC" not in str(info.value)
    assert info.value.__cause__ is None
    assert sleeps == [2, 4]


def test_send_raises_on_refusal_with_description():
    client, _, _ = make_client(response(400, {"description": "Bad Request: chat not found"}))
    with pytest.raises(TelegramError, match="chat not found"):
        client.send("hi")


def test_client_requires_token_and_chat():
    with pytest.raises(ValueError):
        TelegramClient("", "42")
