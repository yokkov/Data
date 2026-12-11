"""Recent scored listings, saved as JSON for the web dashboard (GitHub Pages)."""

from __future__ import annotations

import json
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Iterable

from bonplan.models import Evaluation

RETENTION_SECONDS = 48 * 3600
MAX_ENTRIES = 300


def _iso(timestamp: float) -> str:
    return datetime.fromtimestamp(timestamp, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _timestamp(value: object) -> float | None:
    if not isinstance(value, str):
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC).timestamp()
    except ValueError:
        return None


def _entry(evaluation: Evaluation, seen_at: str, sent: bool) -> dict:
    listing, model = evaluation.listing, evaluation.model
    return {
        "cle": listing.key,
        "source": listing.source,
        "titre": listing.title,
        "modele": model.name,
        "stockage": model.storage_gb,
        "prix": listing.price,
        "frais": round(listing.shipping + listing.buyer_fee, 2),
        "cout": listing.total_cost,
        "cote": model.reference_price,
        "marge": evaluation.margin,
        "note": evaluation.score,
        "verdict": evaluation.grade.label,
        "alertes": list(evaluation.red_flags),
        "url": listing.url,
        "image": listing.image_url,
        "vu_le": seen_at,
        "alerte_envoyee": sent,
    }


class DealJournal:
    """Keeps the deals of the last 48 hours, newest first."""

    def __init__(self, path: Path, now: float | None = None):
        self._path = path
        self._now = now if now is not None else time.time()
        self._entries = self._load()

    def _load(self) -> dict[str, dict]:
        try:
            data = json.loads(self._path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {}
        rows = data.get("annonces") if isinstance(data, dict) else None
        if not isinstance(rows, list):
            return {}
        cutoff = self._now - RETENTION_SECONDS
        kept: dict[str, dict] = {}
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get("cle"), str):
                continue
            seen = _timestamp(row.get("vu_le"))
            if seen is not None and seen >= cutoff:
                kept[row["cle"]] = row
        return kept

    def record(self, evaluations: Iterable[Evaluation], sent_keys: set[str]) -> None:
        updated = dict(self._entries)
        for evaluation in evaluations:
            key = evaluation.listing.key
            previous = updated.get(key, {})
            updated[key] = _entry(
                evaluation,
                seen_at=previous.get("vu_le", _iso(self._now)),
                sent=bool(previous.get("alerte_envoyee")) or key in sent_keys,
            )
        self._entries = updated

    def save(self) -> None:
        rows = sorted(self._entries.values(), key=lambda r: r["vu_le"], reverse=True)
        payload = {"genere_le": _iso(self._now), "annonces": rows[:MAX_ENTRIES]}
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.replace(self._path)
