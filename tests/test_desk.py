from tests.conftest import FakeLLM, bullish_answers
from trading_desk.desk import RiskLimits, run_desk
from trading_desk.models import ChiefDecision, ScannerView, SkepticView, TraderPlan, Verdict


def test_full_round_produces_buy_with_plan_and_six_messages(snapshot):
    llm = FakeLLM(bullish_answers(), research_answer="Contrat annoncé à 9 h 42.")

    decision = run_desk(snapshot, llm, RiskLimits())

    assert decision.verdict is Verdict.ACHETER
    assert (decision.entry, decision.target, decision.stop) == (12.40, 13.10, 12.05)
    assert decision.position_pct == 2.0
    assert [m.bot for m in decision.transcript] == [
        "Scanner", "News", "Trader", "Sceptique", "Risque", "Chef",
    ]
    assert decision.override_reason is None


def test_quiet_market_stops_after_scanner_to_save_calls(snapshot):
    llm = FakeLLM(bullish_answers(ScannerView(message="Rien.", unusual=False)))

    decision = run_desk(snapshot, llm, RiskLimits())

    assert decision.verdict is Verdict.PASSER
    assert llm.calls == ["ScannerView"]


def test_later_bots_see_earlier_messages(snapshot):
    seen: list[str] = []

    class SpyLLM(FakeLLM):
        def structured(self, system, prompt, schema):
            seen.append(prompt)
            return super().structured(system, prompt, schema)

    run_desk(snapshot, SpyLLM(bullish_answers(), research_answer="Contrat annoncé."), RiskLimits())

    skeptic_prompt = seen[2]
    assert "Contrat annoncé." in skeptic_prompt
    assert "Entrée 12,40" in skeptic_prompt


def test_guardrail_blocks_buy_with_poor_reward_to_risk(snapshot):
    bad_plan = TraderPlan(message="x", wants_trade=True, entry=12.40, target=12.50, stop=12.05)
    llm = FakeLLM(bullish_answers(bad_plan))

    decision = run_desk(snapshot, llm, RiskLimits(min_reward_risk=1.5))

    assert decision.verdict is Verdict.ATTENDRE
    assert "risque" in decision.override_reason


def test_guardrail_blocks_buy_with_inverted_stop(snapshot):
    bad_plan = TraderPlan(message="x", wants_trade=True, entry=12.40, target=13.10, stop=12.60)
    decision = run_desk(snapshot, FakeLLM(bullish_answers(bad_plan)), RiskLimits())

    assert decision.verdict is Verdict.ATTENDRE
    assert "stop" in decision.override_reason


def test_guardrail_blocks_buy_when_skeptic_vetoes(snapshot):
    veto = SkepticView(message="Fraude comptable probable.", objection_strength=5)
    decision = run_desk(snapshot, FakeLLM(bullish_answers(veto)), RiskLimits())

    assert decision.verdict is Verdict.ATTENDRE
    assert "sceptique" in decision.override_reason.lower()


def test_guardrail_blocks_buy_when_trader_does_not_want_trade(snapshot):
    plan = TraderPlan(message="x", wants_trade=False, entry=12.40, target=13.10, stop=12.05)
    decision = run_desk(snapshot, FakeLLM(bullish_answers(plan)), RiskLimits())

    assert decision.verdict is Verdict.ATTENDRE


def test_guardrail_blocks_entry_far_from_market(snapshot):
    plan = TraderPlan(message="x", wants_trade=True, entry=15.00, target=17.00, stop=14.00)
    decision = run_desk(snapshot, FakeLLM(bullish_answers(plan)), RiskLimits())

    assert decision.verdict is Verdict.ATTENDRE
    assert "marché" in decision.override_reason


def test_position_size_is_capped(snapshot):
    from trading_desk.models import RiskView

    greedy = RiskView(message="Tout !", position_pct=50.0)
    decision = run_desk(snapshot, FakeLLM(bullish_answers(greedy)), RiskLimits(max_position_pct=5.0))

    assert decision.verdict is Verdict.ACHETER
    assert decision.position_pct == 5.0


def test_wait_verdict_keeps_no_position(snapshot):
    wait = ChiefDecision(message="On attend.", verdict=Verdict.ATTENDRE)
    decision = run_desk(snapshot, FakeLLM(bullish_answers(wait)), RiskLimits())

    assert decision.verdict is Verdict.ATTENDRE
    assert decision.position_pct == 0.0
    assert decision.override_reason is None


def test_prompt_explains_missing_volume_and_shows_range(snapshot):
    from trading_desk.desk import _describe

    no_volume = snapshot.model_copy(update={"ticker": "XAUUSD", "volume_ratio": 0.0, "range_ratio": 3.0, "has_volume": False})

    text = _describe(no_volume)

    assert "x3.0" in text
    assert "non disponible" in text
