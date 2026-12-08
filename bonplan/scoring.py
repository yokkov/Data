"""Turn a listing into a scored evaluation: margin, /10 note and colour."""

from __future__ import annotations

import re
from dataclasses import dataclass

from bonplan.catalog import Catalog
from bonplan.models import Evaluation, Grade, Listing

# Words that usually mean the phone is locked, broken or not a phone at all.
_BLOCKING_PATTERNS = {
    "iCloud verrouillé": (
        r"icloud\s*(verrouill|bloqu|lock)"
        r"|(?<!non\s)(?<!pas\s)\b(verrouill|bloqu)\w*\s*(sur\s*|par\s*)?icloud"
    ),
    "blacklisté opérateur": r"blacklist|black\s*list|imei\s*bloqu",
    "pour pièces / HS": (
        r"pour\s*pi[eè]ces|(t[ée]l[ée]phone|iphone|portable)\s*(est\s*)?hs\b"
        r"|hors\s*service|ne\s*s'?allume\s*pas|for\s*parts"
    ),
}
# Checked against the title only: "vendu avec coque" is still a phone.
_NOT_A_PHONE = re.compile(
    r"^\W*(coque|[ée]tui|housse|protection|verre)\b|bo[iî]te\s*vide|factice|dummy",
    re.IGNORECASE,
)
_WARNING_PATTERNS = {
    "écran à changer": r"[ée]cran\s*(cass|fissur|f[eê]l)",
    "Face ID HS": r"face\s*id\s*(hs|ne\s*fonctionne|d[ée]fectueu)",
    "batterie à changer": r"batterie\s*(hs|[àa]\s*changer|faible|service)",
}
_BATTERY_RE = re.compile(r"batterie\s*(?:[àa]|:)?\s*(\d{2,3})\s*%", re.IGNORECASE)


@dataclass(frozen=True)
class ScoringRules:
    """Thresholds, in euros, used to colour an alert."""

    excellent_margin: float = 100.0
    good_margin: float = 60.0
    min_margin: float = 30.0
    battery_replacement_cost: float = 75.0
    low_battery_threshold: int = 85


def _matches(patterns: dict[str, str], text: str) -> tuple[str, ...]:
    return tuple(
        label for label, pattern in patterns.items()
        if re.search(pattern, text, re.IGNORECASE)
    )


def battery_health(text: str) -> int | None:
    match = _BATTERY_RE.search(text)
    if match is None:
        return None
    value = int(match.group(1))
    return value if 0 < value <= 100 else None


def grade_for(margin: float, blocked: bool, rules: ScoringRules) -> Grade | None:
    """Colour for a margin, or None when the deal is not worth an alert."""
    if blocked:
        return Grade.BLOQUE
    if margin >= rules.excellent_margin:
        return Grade.EXCELLENT
    if margin >= rules.good_margin:
        return Grade.BON
    if margin >= rules.min_margin:
        return Grade.CORRECT
    return None


def score_for(margin: float, reference: float, listing: Listing, flags: int) -> int:
    """A /10 note: margin as a share of resale price, minus risk penalties."""
    ratio = margin / reference if reference > 0 else 0.0
    raw = ratio * 25
    if listing.seller_rating_count == 0:
        raw -= 1
    if listing.is_auction:
        raw -= 1
    raw -= flags
    return int(max(0, min(10, round(raw))))


def evaluate(
    listing: Listing, catalog: Catalog, rules: ScoringRules = ScoringRules()
) -> Evaluation | None:
    """Score a listing; None if the model is unknown or the margin is too thin."""
    model = catalog.identify(listing.title)
    if model is None:
        return None
    text = f"{listing.title}\n{listing.description}"
    if _NOT_A_PHONE.search(listing.title):
        return None
    blockers = _matches(_BLOCKING_PATTERNS, text)
    warnings = _matches(_WARNING_PATTERNS, text)
    margin = round(model.reference_price - listing.total_cost, 2)

    health = battery_health(text)
    needs_battery = "batterie à changer" in warnings or (
        health is not None and health < rules.low_battery_threshold
    )
    battery_margin = (
        round(margin - rules.battery_replacement_cost, 2)
        if needs_battery or health is None
        else None
    )

    grade = grade_for(margin, bool(blockers), rules)
    # A locked phone is only interesting when it costs less than an unlocked one.
    if grade is None or (blockers and margin <= 0):
        return None
    flags = blockers + warnings
    return Evaluation(
        listing=listing,
        model=model,
        margin=margin,
        score=0 if blockers else score_for(margin, model.reference_price, listing, len(warnings)),
        grade=grade,
        red_flags=flags,
        battery_margin=battery_margin,
    )
