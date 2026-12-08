"""eBay France listings through the official Browse API."""

from __future__ import annotations

import time
from typing import Any

import requests

from bonplan.models import Listing
from bonplan.sources.base import DEFAULT_TIMEOUT, SourceError, get_json, to_float

TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token"
SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search"
SCOPE = "https://api.ebay.com/oauth/api_scope"
CELL_PHONES_CATEGORY = "9355"
TOKEN_SAFETY_SECONDS = 60


class EbaySource:
    name = "eBay"

    def __init__(
        self,
        client_id: str,
        client_secret: str,
        session: requests.Session | None = None,
        marketplace: str = "EBAY_FR",
        max_price: int = 1500,
        limit: int = 50,
    ):
        self._client_id = client_id
        self._client_secret = client_secret
        self._session = session or requests.Session()
        self._marketplace = marketplace
        self._max_price = max_price
        self._limit = limit
        self._token: str | None = None
        self._token_expiry = 0.0

    def _access_token(self) -> str:
        if self._token and time.time() < self._token_expiry:
            return self._token
        try:
            response = self._session.post(
                TOKEN_URL,
                auth=(self._client_id, self._client_secret),
                data={"grant_type": "client_credentials", "scope": SCOPE},
                timeout=DEFAULT_TIMEOUT,
            )
        except requests.RequestException as exc:
            raise SourceError(f"token eBay: {exc.__class__.__name__}") from exc
        if response.status_code != 200:
            raise SourceError(f"token eBay refusé (HTTP {response.status_code})")
        payload = response.json()
        self._token = payload["access_token"]
        self._token_expiry = time.time() + int(payload.get("expires_in", 0)) - TOKEN_SAFETY_SECONDS
        return self._token

    def search(self, query: str) -> list[Listing]:
        params = {
            "q": query,
            "category_ids": CELL_PHONES_CATEGORY,
            "sort": "newlyListed",
            "limit": str(self._limit),
            "filter": (
                f"price:[50..{self._max_price}],priceCurrency:EUR,"
                "buyingOptions:{FIXED_PRICE|AUCTION|BEST_OFFER},itemLocationCountry:FR"
            ),
        }
        headers = {
            "Authorization": f"Bearer {self._access_token()}",
            "X-EBAY-C-MARKETPLACE-ID": self._marketplace,
            "Accept-Language": "fr-FR",
        }
        data = get_json(self._session, SEARCH_URL, params=params, headers=headers)
        return [parse_item(item) for item in data.get("itemSummaries", []) or []]


def _shipping_cost(item: dict[str, Any]) -> float:
    options = item.get("shippingOptions") or []
    costs = [to_float((o.get("shippingCost") or {}).get("value")) for o in options]
    return min(costs) if costs else 0.0


def parse_item(item: dict[str, Any]) -> Listing:
    is_auction = "AUCTION" in (item.get("buyingOptions") or [])
    price_block = item.get("currentBidPrice") if is_auction and item.get("currentBidPrice") else item.get("price")
    seller = item.get("seller") or {}
    return Listing(
        source="eBay",
        item_id=str(item.get("itemId", "")),
        title=str(item.get("title", "")),
        price=to_float((price_block or {}).get("value")),
        url=str(item.get("itemWebUrl", "")),
        description=str(item.get("shortDescription", "")),
        shipping=_shipping_cost(item),
        is_auction=is_auction,
        condition=str(item.get("condition", "")),
        seller_name=str(seller.get("username", "")),
        seller_rating_count=int(to_float(seller.get("feedbackScore"))),
        seller_rating_score=to_float(seller.get("feedbackPercentage"), default=0.0) or None,
        image_url=str((item.get("image") or {}).get("imageUrl", "")),
    )
