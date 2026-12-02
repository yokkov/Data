"""Accès à Claude. Le desk ne dépend que du protocole `LLM` (facile à simuler en test)."""

from __future__ import annotations

import logging
from typing import Protocol, TypeVar

import anthropic
from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "claude-opus-5-5"
FALLBACK_BETA = "server-side-fallback-2026-07-01"
WEB_SEARCH_TOOL = {"type": "web_search_20260209", "name": "web_search", "max_uses": 5}
MAX_TOKENS = 16000
MAX_PAUSE_RESUMES = 3


class LLMError(RuntimeError):
    """Échec d'un appel modèle (refus, réponse tronquée, erreur API)."""


class LLM(Protocol):
    def structured(self, system: str, prompt: str, schema: type[T]) -> T: ...

    def research(self, system: str, prompt: str) -> str: ...


class ClaudeLLM:
    """Implémentation réelle. Clé lue dans ANTHROPIC_API_KEY (jamais en dur)."""

    def __init__(
        self,
        client: anthropic.Anthropic | None = None,
        model: str = DEFAULT_MODEL,
        effort: str = "medium",
    ):
        self.client = client or anthropic.Anthropic()
        self.model = model
        self.effort = effort

    def _common(self, system: str) -> dict:
        return {
            "model": self.model,
            "max_tokens": MAX_TOKENS,
            "system": system,
            "output_config": {"effort": self.effort},
            # Si un classifieur refuse, l'API rejoue la requête sur un autre modèle.
            "betas": [FALLBACK_BETA],
            "fallbacks": "default",
        }

    def structured(self, system: str, prompt: str, schema: type[T]) -> T:
        params = self._common(system)
        try:
            response = self.client.beta.messages.parse(
                **params,
                messages=[{"role": "user", "content": prompt}],
                output_format=schema,
            )
        except anthropic.APIStatusError as exc:
            raise LLMError(f"API {exc.status_code} : {exc.message}") from exc
        except anthropic.APIConnectionError as exc:
            raise LLMError("Connexion à l'API impossible") from exc
        _check_stop(response)
        if response.parsed_output is None:
            raise LLMError("Réponse structurée vide")
        return response.parsed_output

    def research(self, system: str, prompt: str) -> str:
        """Appel avec recherche web côté serveur (aucune requête réseau locale)."""
        messages: list[dict] = [{"role": "user", "content": prompt}]
        try:
            for _ in range(MAX_PAUSE_RESUMES + 1):
                response = self.client.beta.messages.create(
                    **self._common(system), messages=messages, tools=[WEB_SEARCH_TOOL]
                )
                if response.stop_reason != "pause_turn":
                    break
                messages = [*messages, {"role": "assistant", "content": response.content}]
        except anthropic.APIStatusError as exc:
            raise LLMError(f"API {exc.status_code} : {exc.message}") from exc
        except anthropic.APIConnectionError as exc:
            raise LLMError("Connexion à l'API impossible") from exc
        _check_stop(response)
        return "".join(b.text for b in response.content if b.type == "text").strip()


def _check_stop(response) -> None:
    if response.stop_reason == "refusal":
        category = getattr(response.stop_details, "category", None)
        raise LLMError(f"Refus du modèle (catégorie : {category})")
    if response.stop_reason in ("max_tokens", "pause_turn"):
        raise LLMError(f"Réponse incomplète ({response.stop_reason})")
