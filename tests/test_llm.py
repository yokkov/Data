from types import SimpleNamespace

import anthropic
import httpx2 as httpx
import pytest

from trading_desk.llm import ClaudeLLM, LLMError
from trading_desk.models import ScannerView


def text(t):
    return SimpleNamespace(type="text", text=t)


def response(stop="end_turn", content=(), parsed=None, details=None):
    return SimpleNamespace(stop_reason=stop, content=list(content), parsed_output=parsed, stop_details=details)


class FakeMessages:
    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []

    def _next(self, kwargs):
        self.calls.append(kwargs)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply

    def parse(self, **kwargs):
        return self._next(kwargs)

    def create(self, **kwargs):
        return self._next(kwargs)


def make_llm(*replies):
    messages = FakeMessages(replies)
    client = SimpleNamespace(beta=SimpleNamespace(messages=messages))
    return ClaudeLLM(client=client), messages


def test_structured_returns_parsed_and_enables_fallbacks():
    view = ScannerView(message="ok", unusual=True)
    llm, messages = make_llm(response(parsed=view))

    assert llm.structured("sys", "prompt", ScannerView) is view
    call = messages.calls[0]
    assert call["model"] == "claude-opus-5-5"
    assert call["fallbacks"] == "default"
    assert call["output_format"] is ScannerView
    assert "thinking" not in call


def test_structured_raises_on_refusal():
    details = SimpleNamespace(category="cyber")
    llm, _ = make_llm(response(stop="refusal", details=details))

    with pytest.raises(LLMError, match="cyber"):
        llm.structured("sys", "p", ScannerView)


def test_structured_raises_on_truncation_and_empty_output():
    llm, _ = make_llm(response(stop="max_tokens"), response(parsed=None))

    with pytest.raises(LLMError, match="incomplète"):
        llm.structured("sys", "p", ScannerView)
    with pytest.raises(LLMError, match="vide"):
        llm.structured("sys", "p", ScannerView)


def test_api_errors_are_wrapped():
    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    status = anthropic.RateLimitError("trop vite", response=httpx.Response(429, request=request), body=None)
    conn = anthropic.APIConnectionError(request=request)
    llm, _ = make_llm(status, conn, status, conn)

    with pytest.raises(LLMError, match="429"):
        llm.structured("s", "p", ScannerView)
    with pytest.raises(LLMError, match="Connexion"):
        llm.structured("s", "p", ScannerView)
    with pytest.raises(LLMError, match="429"):
        llm.research("s", "p")
    with pytest.raises(LLMError, match="Connexion"):
        llm.research("s", "p")


def test_research_resumes_paused_turn_and_joins_text():
    paused = response(stop="pause_turn", content=[text("…")])
    done = response(content=[SimpleNamespace(type="web_search_tool_result"), text("Contrat "), text("annoncé.")])
    llm, messages = make_llm(paused, done)

    assert llm.research("sys", "ABC ?") == "Contrat annoncé."
    assert messages.calls[0]["tools"][0]["type"] == "web_search_20260209"
    assert messages.calls[1]["messages"][-1]["role"] == "assistant"
    assert len(messages.calls[0]["messages"]) == 1


def test_research_gives_up_after_too_many_pauses():
    llm, _ = make_llm(*[response(stop="pause_turn")] * 4)

    with pytest.raises(LLMError, match="pause_turn"):
        llm.research("sys", "p")
