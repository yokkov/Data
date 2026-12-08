"""Vinted France listings through the catalogue endpoint used by vinted.fr.

Vinted has no public API: this endpoint is unofficial, may change without
notice and can answer 403 when its anti-bot protection blocks the caller.
"""

from __future__ import annotations

from typing import Any

import requests

from bonplan.models import Listing
from bonplan.sources.base import DEFAULT_TIMEOUT, USER_AGENT, SourceError, get_json, to_float

BASE_URL = "https://www.vinted.fr"
CATALOG_URL = f"{BASE_URL}/api/v2/catalog/items"
# Buyer protection: fixed part + share of the item price.
PROTECTION_FIXED = 0.70
PROTECTION_RATE = 0.05


def buyer_protection(price: float) -> float:
    return round(PROTECTION_FIXED + price * PROTECTION_RATE, 2)


class VintedSource:
    name = "Vinted"

    def __init__(
        self,
        session: requests.Session | None = None,
        per_page: int = 48,
        proxy_url: str | None = None,
    ):
        self._session = session or requests.Session()
        if proxy_url:
            # Vinted blocks datacenter IPs (GitHub runners): a residential proxy gets through.
            self._session.proxies = {"http": proxy_url, "https": proxy_url}
        self._session.headers.update({"User-Agent": USER_AGENT, "Accept-Language": "fr-FR"})
        self._per_page = per_page
        self._warmed_up = False

    def _warm_up(self) -> None:
        """Visit the home page once to receive the anonymous session cookie."""
        if self._warmed_up:
            return
        try:
            response = self._session.get(BASE_URL, timeout=DEFAULT_TIMEOUT)
        except requests.RequestException as exc:
            raise SourceError(f"Vinted injoignable: {exc.__class__.__name__}") from exc
        if response.status_code != 200:
            raise SourceError(f"Vinted bloque l'accès (HTTP {response.status_code})")
        self._warmed_up = True

    def search(self, query: str) -> list[Listing]:
        self._warm_up()
        params = {
            "search_text": query,
            "order": "newest_first",
            "per_page": str(self._per_page),
            "page": "1",
        }
        data = get_json(self._session, CATALOG_URL, params=params)
        return [parse_item(item) for item in data.get("items", []) or []]


def _price(item: dict[str, Any]) -> float:
    raw = item.get("price")
    if isinstance(raw, dict):
        return to_float(raw.get("amount"))
    return to_float(raw)


def parse_item(item: dict[str, Any]) -> Listing:
    price = _price(item)
    user = item.get("user") or {}
    photo = item.get("photo") or {}
    item_id = str(item.get("id", ""))
    return Listing(
        source="Vinted",
        item_id=item_id,
        title=str(item.get("title", "")),
        price=price,
        url=str(item.get("url") or f"{BASE_URL}/items/{item_id}"),
        description=str(item.get("description", "")),
        buyer_fee=buyer_protection(price),
        condition=str(item.get("status", "")),
        seller_name=str(user.get("login", "")),
        seller_rating_count=int(to_float(user.get("feedback_count"))),
        seller_rating_score=(
            round(to_float(user.get("feedback_reputation")) * 5, 1)
            if user.get("feedback_reputation") is not None
            else None
        ),
        image_url=str(photo.get("url", "")),
    )
