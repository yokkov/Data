import json
from dataclasses import replace
from types import SimpleNamespace

import anthropic
import httpx2 as httpx
import pytest

from bonplan.formatter import format_alert
from bonplan.ia import (
    OUTPUT_SCHEMA, AiAnalysis, AiError, ClaudeAnalyzer, Verdict, build_prompt, parse_analysis,
)
from bonplan.scoring import evaluate


def answer(verdict="prudence", conseil="Demande une photo de l'état batterie.", risques=()):
    return json.dumps({"verdict": verdict, "conseil": conseil, "risques": list(risques)})


class FakeMessages:
    def __init__(self, text="", stop_reason="end_turn", error=None):
        self.text, self.stop_reason, self.error = text, stop_reason, error
        self.kwargs = None

    def create(self, **kwargs):
        self.kwargs = kwargs
        if self.error:
            raise self.error
        blocks = [SimpleNamespace(type="thinking"), SimpleNamespace(type="text", text=self.text)]
        return SimpleNamespace(stop_reason=self.stop_reason, content=blocks)


def analyzer_with(messages):
    return ClaudeAnalyzer("key", model="m", client=SimpleNamespace(messages=messages))


def api_error(cls, status):
    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    return cls("boom", response=httpx.Response(status, request=request), body=None)


def test_parse_analysis_reads_valid_answer():
    result = parse_analysis(answer("bon_plan", " RAS ", [" écran d'origine ? ", "", 3]))
    assert result == AiAnalysis(Verdict.BON_PLAN, "RAS", ("écran d'origine ?",))


def test_parse_analysis_keeps_at_most_three_risks():
    assert len(parse_analysis(answer(risques=["a", "b", "c", "d"])).risks) == 3


@pytest.mark.parametrize("wrapped", [
    "```json\n{answer}\n```",
    "Voici mon analyse :\n{answer}\nBonne chance !",
    "```\n{answer}\n```",
])
def test_parse_analysis_extracts_json_wrapped_by_free_models(wrapped):
    # Arrange: modèles derrière FreeLLMAPI, qui n'appliquent pas le schéma JSON forcé.
    text = wrapped.replace("{answer}", answer("arnaque", "Fuis.", ["paiement hors plateforme"]))

    # Act
    result = parse_analysis(text)

    # Assert
    assert result == AiAnalysis(Verdict.ARNAQUE, "Fuis.", ("paiement hors plateforme",))


def test_system_prompt_spells_out_json_keys_for_models_without_schema_support():
    from bonplan.ia import SYSTEM_PROMPT
    assert all(key in SYSTEM_PROMPT for key in ('"verdict"', '"conseil"', '"risques"', "JSON"))


@pytest.mark.parametrize("text", ["pas du json", "[]", '{"verdict": "bon_plan"}',
                                  answer(verdict="génial"), "texte { pas fermé",
                                  "```json\n{cassé\n```"])
def test_parse_analysis_rejects_bad_answers(text):
    with pytest.raises(AiError):
        parse_analysis(text)


def test_prompt_contains_figures_and_fences_seller_text(catalog, listing):
    prompt = build_prompt(evaluate(listing, catalog))
    assert "iPhone 14 Pro 128 Go" in prompt
    assert "Marge estimée : 138.8 €" in prompt
    assert "44 avis, note 5" in prompt
    assert prompt.index("<annonce>") < prompt.index("Très bon état") < prompt.index("</annonce>")


def test_prompt_for_unrated_seller(catalog, make_listing):
    prompt = build_prompt(evaluate(make_listing(seller_rating_count=0, description=""), catalog))
    assert "aucun avis" in prompt and "(vide)" in prompt


def test_analyzer_sends_schema_and_returns_analysis(catalog, listing):
    messages = FakeMessages(answer("arnaque", "Paiement hors Vinted demandé.", ["WhatsApp"]))
    result = analyzer_with(messages).analyze(evaluate(listing, catalog))
    assert result.verdict is Verdict.ARNAQUE and result.risks == ("WhatsApp",)
    assert messages.kwargs["model"] == "m"
    assert messages.kwargs["output_config"]["format"]["schema"] == OUTPUT_SCHEMA


def test_analyzer_reports_refusal(catalog, listing):
    with pytest.raises(AiError, match="refusée"):
        analyzer_with(FakeMessages(stop_reason="refusal")).analyze(evaluate(listing, catalog))


@pytest.mark.parametrize("error, message", [
    (api_error(anthropic.AuthenticationError, 401), "clé"),
    (api_error(anthropic.RateLimitError, 429), "limite"),
    (api_error(anthropic.InternalServerError, 500), "500"),
    (anthropic.APIConnectionError(request=httpx.Request("POST", "https://x")), "injoignable"),
])
def test_analyzer_wraps_api_errors(catalog, listing, error, message):
    with pytest.raises(AiError, match=message):
        analyzer_with(FakeMessages(error=error)).analyze(evaluate(listing, catalog))


def test_analyzer_builds_real_client():
    analyzer = ClaudeAnalyzer("key", base_url="https://apinex.example")
    assert str(analyzer._client.base_url).startswith("https://apinex.example")


def test_alert_shows_ai_opinion(catalog, listing):
    ai = AiAnalysis(Verdict.PRUDENCE, "Vérifie <Face ID>.", ("batterie", "écran"))
    text = format_alert(replace(evaluate(listing, catalog), ai=ai))
    assert "🤖 <b>Avis IA :</b> ⚠️ Prudence — Vérifie &lt;Face ID&gt;." in text
    assert "🤖 <b>À vérifier :</b> batterie ; écran" in text


def test_alert_without_risks_has_single_ai_line(catalog, listing):
    ai = AiAnalysis(Verdict.BON_PLAN, "RAS.")
    text = format_alert(replace(evaluate(listing, catalog), ai=ai))
    assert "Avis IA" in text and "À vérifier" not in text
