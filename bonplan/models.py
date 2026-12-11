"""Immutable data types shared by every module."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from bonplan.ia import AiAnalysis


class Grade(Enum):
    """Colour-coded verdict shown at the top of an alert."""

    EXCELLENT = ("🟢", "Excellent")
    BON = ("🟡", "Bon")
    CORRECT = ("🟠", "Correct")
    BLOQUE = ("⚫", "iCloud / Blacklist")

    @property
    def emoji(self) -> str:
        return self.value[0]

    @property
    def label(self) -> str:
        return self.value[1]


@dataclass(frozen=True)
class Listing:
    """A second-hand phone listing, normalised across sources."""

    source: str
    item_id: str
    title: str
    price: float
    url: str
    description: str = ""
    shipping: float = 0.0
    buyer_fee: float = 0.0
    is_auction: bool = False
    condition: str = ""
    seller_name: str = ""
    seller_rating_count: int = 0
    seller_rating_score: float | None = None
    image_url: str = ""

    @property
    def key(self) -> str:
        return f"{self.source}:{self.item_id}"

    @property
    def total_cost(self) -> float:
        return round(self.price + self.shipping + self.buyer_fee, 2)


@dataclass(frozen=True)
class PhoneModel:
    """An iPhone model and storage pair with its resale reference price."""

    name: str
    storage_gb: int
    reference_price: float

    @property
    def label(self) -> str:
        return f"{self.name} {self.storage_gb} Go"


@dataclass(frozen=True)
class Evaluation:
    """Scoring result for one listing."""

    listing: Listing
    model: PhoneModel
    margin: float
    score: int
    grade: Grade
    red_flags: tuple[str, ...] = field(default_factory=tuple)
    battery_margin: float | None = None
    ai: AiAnalysis | None = None
