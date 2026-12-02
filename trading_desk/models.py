"""Types partagés du desk. Tous immuables (frozen)."""

from __future__ import annotations

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class Frozen(BaseModel):
    model_config = ConfigDict(frozen=True)


class Bar(Frozen):
    """Une bougie OHLCV."""

    time: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float


class MarketSnapshot(Frozen):
    """Ce que le scanner calcule de façon déterministe, avant toute IA."""

    ticker: str
    last_price: float
    change_pct: float = Field(description="Variation vs clôture précédente, en %")
    volume_ratio: float = Field(description="Volume récent / volume moyen")
    range_ratio: float = Field(default=0.0, description="Amplitude de la dernière bougie / amplitude moyenne")
    has_volume: bool = Field(default=True, description="Faux pour le forex/or au comptant (pas de volume)")
    high_20: float
    low_20: float
    recent_closes: tuple[float, ...]


class Side(str, Enum):
    ACHAT = "ACHAT"
    VENTE = "VENTE"


class Verdict(str, Enum):
    ACHETER = "ACHETER"
    VENDRE = "VENDRE"
    ATTENDRE = "ATTENDRE"
    PASSER = "PASSER"


# --- Sorties structurées des agents (schémas envoyés à Claude) ---


class ScannerView(BaseModel):
    message: str = Field(description="Message court au groupe, 1-2 phrases")
    unusual: bool = Field(description="Le mouvement/volume sort-il de l'ordinaire ?")


class NewsView(BaseModel):
    message: str = Field(description="Pourquoi le prix bouge, 1-3 phrases, sources citées")
    catalyst_found: bool


class TraderPlan(BaseModel):
    message: str
    wants_trade: bool
    side: Side = Field(description="ACHAT (on parie sur la hausse) ou VENTE (sur la baisse)")
    entry: float
    target: float
    stop: float


class SkepticView(BaseModel):
    message: str = Field(description="La meilleure objection contre le trade")
    objection_strength: int = Field(description="1 (faible) à 5 (rédhibitoire)")


class RiskView(BaseModel):
    message: str
    position_pct: float = Field(description="Part du capital à engager, 0 à 5 (%)")


class ChiefDecision(BaseModel):
    message: str = Field(description="Synthèse de la décision en 1-2 phrases")
    verdict: Verdict


class DeskMessage(Frozen):
    """Une ligne du fil de discussion du groupe."""

    bot: str
    text: str


class Check(Frozen):
    """Un garde-fou évalué sur le plan du trader."""

    label: str
    ok: bool
    detail: str = ""


class Decision(Frozen):
    ticker: str
    verdict: Verdict
    side: Side | None = None
    entry: float | None = None
    target: float | None = None
    stop: float | None = None
    position_pct: float = 0.0
    transcript: tuple[DeskMessage, ...] = ()
    override_reason: str | None = None
    checks: tuple[Check, ...] = ()


def signed_pnl(side: Side, entry: float, price: float, quantity: float) -> float:
    direction = 1 if side is Side.ACHAT else -1
    return (price - entry) * quantity * direction


class ExecutionResult(Frozen):
    """Résultat d'un passage d'ordre chez le courtier."""

    status: str  # "exécuté", "ignoré" ou "refusé"
    detail: str
    order_id: str | None = None
    units: float = 0.0
    price: float | None = None


class Position(Frozen):
    ticker: str
    side: Side = Side.ACHAT
    quantity: float
    entry: float
    target: float
    stop: float
    opened_at: datetime


class ClosedTrade(Frozen):
    ticker: str
    side: Side = Side.ACHAT
    quantity: float
    entry: float
    exit: float
    reason: str
    closed_at: datetime

    @property
    def pnl(self) -> float:
        return signed_pnl(self.side, self.entry, self.exit, self.quantity)


class Portfolio(Frozen):
    cash: float
    nav: float | None = Field(default=None, description="Valeur donnée par le courtier réel (sinon calculée)")
    currency: str = "USD"
    positions: tuple[Position, ...] = ()
    history: tuple[ClosedTrade, ...] = ()
