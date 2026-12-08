from unittest.mock import MagicMock

import pytest
import requests

from bonplan.sources import EbaySource, SourceError, VintedSource
from bonplan.sources import ebay, vinted
from bonplan.sources.base import to_float


def response(status=200, payload=None):
    resp = MagicMock()
    resp.status_code = status
    resp.json.return_value = payload if payload is not None else {}
    return resp


EBAY_ITEM = {
    "itemId": "v1|123|0",
    "title": "Apple iPhone 15 Pro Max 256 Go Bleu",
    "price": {"value": "567.70", "currency": "EUR"},
    "currentBidPrice": {"value": "500.00", "currency": "EUR"},
    "buyingOptions": ["AUCTION"],
    "itemWebUrl": "https://www.ebay.fr/itm/123",
    "condition": "Occasion",
    "seller": {"username": "bob", "feedbackScore": 0, "feedbackPercentage": "0.0"},
    "shippingOptions": [{"shippingCost": {"value": "12.90"}}, {"shippingCost": {"value": "15.00"}}],
    "image": {"imageUrl": "https://i.ebayimg.com/1.jpg"},
}


def test_ebay_parse_item_uses_current_bid_for_auctions():
    listing = ebay.parse_item(EBAY_ITEM)
    assert listing.price == 500.0
    assert listing.shipping == 12.9
    assert listing.is_auction
    assert listing.seller_rating_count == 0
    assert listing.seller_rating_score is None
    assert listing.key == "eBay:v1|123|0"


def test_ebay_parse_fixed_price_item():
    item = {**EBAY_ITEM, "buyingOptions": ["FIXED_PRICE"], "shippingOptions": []}
    listing = ebay.parse_item(item)
    assert (listing.price, listing.shipping, listing.is_auction) == (567.7, 0.0, False)


def test_ebay_search_gets_token_once_then_searches():
    session = MagicMock()
    session.post.return_value = response(payload={"access_token": "tok", "expires_in": 7200})
    session.get.return_value = response(payload={"itemSummaries": [EBAY_ITEM]})
    source = EbaySource("id", "secret", session=session)

    source.search("iphone 15 pro max")
    results = source.search("iphone 14")

    assert len(results) == 1
    assert session.post.call_count == 1
    headers = session.get.call_args.kwargs["headers"]
    assert headers["Authorization"] == "Bearer tok"
    assert headers["X-EBAY-C-MARKETPLACE-ID"] == "EBAY_FR"


def test_ebay_token_refusal_raises_source_error():
    session = MagicMock()
    session.post.return_value = response(status=401)
    with pytest.raises(SourceError, match="401"):
        EbaySource("id", "bad", session=session).search("iphone")


def test_ebay_token_network_error_raises_source_error():
    session = MagicMock()
    session.post.side_effect = requests.ConnectionError("down")
    with pytest.raises(SourceError, match="ConnectionError"):
        EbaySource("id", "secret", session=session).search("iphone")


VINTED_ITEM = {
    "id": 11104878997,
    "title": "iPhone 14 Pro",
    "price": {"amount": "310.0", "currency_code": "EUR"},
    "url": "https://www.vinted.fr/items/11104878997",
    "status": "Très bon état",
    "user": {"login": "marie", "feedback_count": 44, "feedback_reputation": 1.0},
    "photo": {"url": "https://images.vinted.net/1.jpg"},
}


def test_vinted_buyer_protection_matches_video_example():
    assert vinted.buyer_protection(310) == 16.2


def test_vinted_parse_item():
    listing = vinted.parse_item(VINTED_ITEM)
    assert listing.price == 310.0
    assert listing.total_cost == 326.2
    assert listing.seller_rating_count == 44
    assert listing.seller_rating_score == 5.0
    assert listing.condition == "Très bon état"


def test_vinted_parse_item_with_plain_price_and_no_url():
    listing = vinted.parse_item({"id": 5, "title": "iPhone 13", "price": "150,5"})
    assert listing.price == 150.5
    assert listing.url == "https://www.vinted.fr/items/5"
    assert listing.seller_rating_score is None


def test_vinted_search_warms_up_once():
    session = MagicMock()
    session.headers = {}
    session.get.side_effect = [
        response(),
        response(payload={"items": [VINTED_ITEM]}),
        response(payload={"items": []}),
    ]
    source = VintedSource(session=session)

    assert len(source.search("iphone 14 pro")) == 1
    assert source.search("iphone 13") == []
    assert session.get.call_count == 3
    assert "User-Agent" in session.headers


def test_vinted_uses_proxy_when_given():
    session = MagicMock()
    session.headers = {}
    session.proxies = {}
    VintedSource(session=session, proxy_url="http://p:1")
    assert session.proxies == {"http": "http://p:1", "https": "http://p:1"}


@pytest.mark.parametrize("status", [403, 429])
def test_vinted_block_raises_source_error(status):
    session = MagicMock()
    session.headers = {}
    session.get.return_value = response(status=status)
    with pytest.raises(SourceError, match=str(status)):
        VintedSource(session=session).search("iphone")


def test_vinted_network_error_raises_source_error():
    session = MagicMock()
    session.headers = {}
    session.get.side_effect = requests.Timeout()
    with pytest.raises(SourceError, match="Timeout"):
        VintedSource(session=session).search("iphone")


def test_get_json_rejects_non_json_and_http_errors():
    session = MagicMock()
    session.headers = {}
    bad = response()
    bad.json.side_effect = ValueError()
    session.get.side_effect = [response(), bad]
    with pytest.raises(SourceError, match="JSON"):
        VintedSource(session=session).search("iphone")


def test_to_float_handles_bad_input():
    assert to_float("12,5") == 12.5
    assert to_float(None, default=3.0) == 3.0
