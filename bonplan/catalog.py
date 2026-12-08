"""Recognise the iPhone model in a listing title and look up its resale price."""

from __future__ import annotations

import re
from pathlib import Path

import yaml

from bonplan.models import PhoneModel

_MODEL_RE = re.compile(
    r"iphone\s*(1[3-9])\s*(pro\s*max|pro|plus|mini)?", re.IGNORECASE
)
_STORAGE_RE = re.compile(r"(\d{2,4}|1)\s*(go|gb|to|tb)\b", re.IGNORECASE)
_VALID_STORAGE = (64, 128, 256, 512, 1024)


def _normalise_variant(raw: str | None) -> str:
    if not raw:
        return ""
    return re.sub(r"\s+", " ", raw.strip().lower())


def model_name(generation: str, variant: str) -> str:
    parts = ["iPhone", generation]
    if variant:
        parts.append(variant.title())
    return " ".join(parts)


def parse_model(title: str) -> tuple[str, int | None] | None:
    """Return (model name, storage in GB or None) found in a title."""
    match = _MODEL_RE.search(title)
    if match is None:
        return None
    name = model_name(match.group(1), _normalise_variant(match.group(2)))
    return name, parse_storage(title)


def parse_storage(text: str) -> int | None:
    for amount, unit in _STORAGE_RE.findall(text):
        gigabytes = int(amount) * (1024 if unit.lower() in ("to", "tb") else 1)
        if gigabytes in _VALID_STORAGE:
            return gigabytes
    return None


class Catalog:
    """Reference resale prices, keyed by model name then storage."""

    def __init__(self, prices: dict[str, dict[int, float]]):
        self._prices = {
            name: {int(gb): float(price) for gb, price in by_storage.items()}
            for name, by_storage in prices.items()
        }

    @classmethod
    def from_yaml(cls, path: Path) -> "Catalog":
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        prices = data.get("cotes")
        if not isinstance(prices, dict) or not prices:
            raise ValueError(f"{path}: clé 'cotes' manquante ou vide")
        return cls(prices)

    @property
    def model_names(self) -> tuple[str, ...]:
        return tuple(self._prices)

    def identify(self, title: str) -> PhoneModel | None:
        """Match a title to a known model; the smallest storage is assumed if absent."""
        parsed = parse_model(title)
        if parsed is None:
            return None
        name, storage = parsed
        by_storage = self._prices.get(name)
        if not by_storage:
            return None
        if storage is None:
            storage = min(by_storage)
        price = by_storage.get(storage)
        if price is None:
            return None
        return PhoneModel(name=name, storage_gb=storage, reference_price=price)
