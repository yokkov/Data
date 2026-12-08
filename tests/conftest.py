from __future__ import annotations

from dataclasses import replace
from pathlib import Path

import pytest

from bonplan.catalog import Catalog
from bonplan.models import Listing

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture
def catalog() -> Catalog:
    return Catalog(
        {
            "iPhone 14 Pro": {128: 465, 256: 510},
            "iPhone 15 Pro Max": {256: 696},
            "iPhone 13": {128: 280},
        }
    )


@pytest.fixture
def listing() -> Listing:
    return Listing(
        source="Vinted",
        item_id="111",
        title="iPhone 14 Pro 128 Go noir",
        price=310.0,
        url="https://www.vinted.fr/items/111",
        description="Très bon état, réparé par Apple en 2023, facture fournie.",
        buyer_fee=16.2,
        seller_name="marie",
        seller_rating_count=44,
        seller_rating_score=5.0,
    )


@pytest.fixture
def make_listing(listing):
    def _make(**changes) -> Listing:
        return replace(listing, **changes)

    return _make
