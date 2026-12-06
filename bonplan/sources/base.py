"""Shared pieces for listing sources."""

from __future__ import annotations

from typing import Any, Protocol

import requests

from bonplan.models import Listing

DEFAULT_TIMEOUT = 20
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
)


class SourceError(RuntimeError):
    """A source could not be queried; the run continues with other sources."""


class Source(Protocol):
    name: str

    def search(self, query: str) -> list[Listing]:
        ...


def to_float(value: Any, default: float = 0.0) -> float:
    try:
        return float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        return default


def get_json(session: requests.Session, url: str, **kwargs: Any) -> Any:
    try:
        response = session.get(url, timeout=DEFAULT_TIMEOUT, **kwargs)
    except requests.RequestException as exc:
        raise SourceError(f"requête échouée: {exc.__class__.__name__}") from exc
    if response.status_code != 200:
        raise SourceError(f"HTTP {response.status_code} sur {url.split('?')[0]}")
    try:
        return response.json()
    except ValueError as exc:
        raise SourceError("réponse non JSON") from exc
