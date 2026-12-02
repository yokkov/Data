from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from trading_desk.models import (
    Bar,
    ChiefDecision,
    MarketSnapshot,
    NewsView,
    RiskView,
    ScannerView,
    Side,
    SkepticView,
    TraderPlan,
    Verdict,
)

T0 = datetime(2026, 12, 1, 14, 30, tzinfo=timezone.utc)


def make_bars(closes: list[float], volumes: list[float] | None = None) -> list[Bar]:
    volumes = volumes or [1000.0] * len(closes)
    return [
        Bar(
            time=T0 + timedelta(minutes=15 * i),
            open=c,
            high=c * 1.01,
            low=c * 0.99,
            close=c,
            volume=v,
        )
        for i, (c, v) in enumerate(zip(closes, volumes))
    ]


class FakeLLM:
    """LLM factice : renvoie une réponse prédéfinie par schéma et note les appels."""

    def __init__(self, answers: dict[type, object], research_answer: str = "Rien de notable."):
        self.answers = answers
        self.research_answer = research_answer
        self.calls: list[str] = []

    def structured(self, system: str, prompt: str, schema: type):
        self.calls.append(schema.__name__)
        return self.answers[schema]

    def research(self, system: str, prompt: str) -> str:
        self.calls.append("research")
        return self.research_answer


def bullish_answers(*overrides: object) -> dict[type, object]:
    answers: dict[type, object] = {
        ScannerView: ScannerView(message="Volume x4 sur ABC depuis 10 h.", unusual=True),
        TraderPlan: TraderPlan(message="Entrée 12,40", wants_trade=True, side=Side.ACHAT, entry=12.40, target=13.10, stop=12.05),
        SkepticView: SkepticView(message="Hier même volume, tout rendu.", objection_strength=2),
        RiskView: RiskView(message="2 % du capital.", position_pct=2.0),
        ChiefDecision: ChiefDecision(message="On y va prudemment.", verdict=Verdict.ACHETER),
    }
    answers.update({type(o): o for o in overrides})
    return answers


@pytest.fixture
def snapshot() -> MarketSnapshot:
    return MarketSnapshot(
        ticker="ABC",
        last_price=12.40,
        change_pct=3.1,
        volume_ratio=4.0,
        high_20=12.60,
        low_20=11.50,
        recent_closes=(12.0, 12.2, 12.4),
    )


__all__ = ["FakeLLM", "NewsView", "bullish_answers", "make_bars", "T0"]
