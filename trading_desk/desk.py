"""La salle de marché : six bots qui parlent dans un même fil, puis des garde-fous codés en dur."""

from __future__ import annotations

from dataclasses import dataclass

from .llm import LLM
from .models import (
    Check,
    ChiefDecision,
    Decision,
    DeskMessage,
    MarketSnapshot,
    RiskView,
    ScannerView,
    SkepticView,
    TraderPlan,
    Side,
    Verdict,
)

TRADE_VERDICTS = {Verdict.ACHETER: Side.ACHAT, Verdict.VENDRE: Side.VENTE}

COMMON = (
    "Tu fais partie d'une petite salle de marché de six bots qui discutent dans un groupe. "
    "On fait du paper trading (argent fictif), à l'achat comme à la vente, horizon intraday "
    "à quelques jours. Réponds en français, court et concret, comme dans un chat d'équipe. "
    "N'invente aucun chiffre : appuie-toi sur les données fournies et le fil. Pour l'or, surveille le "
    "dollar, les taux réels US, la Fed et les chiffres de l'emploi et de l'inflation US."
)

ROLES = {
    "Scanner": "Ton rôle : Scanner. Tu repères ce qui sort de l'ordinaire (volume, variation, cassure).",
    "News": (
        "Ton rôle : News. Cherche sur le web l'actualité récente (24-48 h) du titre et explique "
        "pourquoi le prix bouge. Cite tes sources. Si rien n'explique le mouvement, dis-le."
    ),
    "Trader": (
        "Ton rôle : Trader. Choisis le sens (ACHAT si tu paries sur la hausse, VENTE sur la baisse) "
        "et propose un plan précis (entrée, objectif, stop), ou dis que tu ne trades pas. "
        "L'entrée doit être proche du dernier prix. ACHAT : stop < entrée < objectif. "
        "VENTE : objectif < entrée < stop."
    ),
    "Sceptique": (
        "Ton rôle : Sceptique. Tu contestes chaque trade. Trouve la meilleure raison de ne PAS "
        "y aller et note sa force de 1 à 5 (5 = on ne doit pas trader)."
    ),
    "Risque": (
        "Ton rôle : Gestion du risque. Décide la taille de position en % du capital (0 à 5). "
        "Réduis-la si le stop est large, si l'objection du sceptique est forte ou si la news est floue."
    ),
    "Chef": (
        "Ton rôle : Chef de desk. Lis tout le fil et tranche : ACHETER, VENDRE, ATTENDRE ou PASSER. "
        "Dans le doute, ne trade pas."
    ),
}


@dataclass(frozen=True)
class DeskContext:
    """Infos externes données aux bots : macro, calendrier, actualités (depuis la base)."""

    macro: str = ""
    imminent_events: tuple[str, ...] = ()


@dataclass(frozen=True)
class RiskLimits:
    max_position_pct: float = 5.0
    min_reward_risk: float = 1.5
    max_entry_gap_pct: float = 2.0
    skeptic_veto: int = 5
    event_blackout_min: int = 30


def _system(role: str) -> str:
    return f"{COMMON}\n\n{ROLES[role]}"


def _describe(snapshot: MarketSnapshot) -> str:
    closes = ", ".join(f"{c:.2f}" for c in snapshot.recent_closes)
    volume = (
        f"x{snapshot.volume_ratio:.1f}"
        if snapshot.has_volume
        else "non disponible (marché au comptant), fie-toi à l'amplitude"
    )
    return (
        f"Titre : {snapshot.ticker}\n"
        f"Dernier prix : {snapshot.last_price:.2f}\n"
        f"Variation : {snapshot.change_pct:+.2f} %\n"
        f"Volume vs moyenne : {volume}\n"
        f"Amplitude de la bougie vs moyenne : x{snapshot.range_ratio:.1f}\n"
        f"Plus haut / bas récents : {snapshot.high_20:.2f} / {snapshot.low_20:.2f}\n"
        f"Dernières clôtures : {closes}"
    )


def _prompt(snapshot: MarketSnapshot, transcript: tuple[DeskMessage, ...], context: DeskContext) -> str:
    thread = "\n".join(f"[{m.bot}] {m.text}" for m in transcript) or "(vide)"
    macro = f"\n\nContexte macro (base de données du desk) :\n{context.macro}" if context.macro else ""
    return f"Données de marché :\n{_describe(snapshot)}{macro}\n\nFil du groupe :\n{thread}"


def run_desk(
    snapshot: MarketSnapshot, llm: LLM, limits: RiskLimits, context: DeskContext | None = None
) -> Decision:
    """Fait tourner une ronde de discussion sur un titre et renvoie la décision finale."""
    context = context or DeskContext()
    transcript: tuple[DeskMessage, ...] = ()

    def ask(role: str, schema):
        return llm.structured(_system(role), _prompt(snapshot, transcript, context), schema)

    def say(bot: str, text: str) -> None:
        nonlocal transcript
        transcript = (*transcript, DeskMessage(bot=bot, text=text))

    scan = ask("Scanner", ScannerView)
    say("Scanner", scan.message)
    if not scan.unusual:
        return Decision(ticker=snapshot.ticker, verdict=Verdict.PASSER, transcript=transcript)

    say("News", llm.research(_system("News"), _prompt(snapshot, transcript, context)))
    plan = ask("Trader", TraderPlan)
    say("Trader", plan.message)
    skeptic = ask("Sceptique", SkepticView)
    say("Sceptique", skeptic.message)
    risk = ask("Risque", RiskView)
    say("Risque", risk.message)
    chief = ask("Chef", ChiefDecision)
    say("Chef", chief.message)

    return apply_guardrails(snapshot, plan, skeptic, risk, chief, transcript, limits, context.imminent_events)


def apply_guardrails(
    snapshot: MarketSnapshot,
    plan: TraderPlan,
    skeptic: SkepticView,
    risk: RiskView,
    chief: ChiefDecision,
    transcript: tuple[DeskMessage, ...],
    limits: RiskLimits,
    imminent_events: tuple[str, ...] = (),
) -> Decision:
    """Règles en code : l'IA peut proposer, mais ne peut pas contourner ces limites."""
    base = Decision(ticker=snapshot.ticker, verdict=chief.verdict, transcript=transcript)
    wanted_side = TRADE_VERDICTS.get(chief.verdict)
    if wanted_side is None:
        return base

    checks = evaluate_checks(snapshot, plan, skeptic, limits, wanted_side, imminent_events)
    base = base.model_copy(update={"checks": checks})
    failed = next((c for c in checks if not c.ok), None)
    if failed:
        return base.model_copy(update={"verdict": Verdict.ATTENDRE, "override_reason": failed.detail})

    size = max(0.0, min(risk.position_pct, limits.max_position_pct))
    return base.model_copy(
        update={"side": plan.side, "entry": plan.entry, "target": plan.target, "stop": plan.stop, "position_pct": size}
    )


def evaluate_checks(
    snapshot: MarketSnapshot,
    plan: TraderPlan,
    skeptic: SkepticView,
    limits: RiskLimits,
    wanted_side: Side,
    imminent_events: tuple[str, ...] = (),
) -> tuple[Check, ...]:
    """Évalue chaque garde-fou. Tous doivent passer pour qu'un trade soit pris."""
    if plan.side is Side.ACHAT:
        levels_ok = plan.stop < plan.entry < plan.target
        levels_rule = "à l'achat il faut stop < entrée < objectif"
    else:
        levels_ok = plan.target < plan.entry < plan.stop
        levels_rule = "à la vente il faut objectif < entrée < stop"
    gap = abs(plan.entry / snapshot.last_price - 1) * 100
    risk = abs(plan.entry - plan.stop)
    reward_risk = abs(plan.target - plan.entry) / risk if risk else 0.0
    veto = skeptic.objection_strength >= limits.skeptic_veto

    return (
        Check(label="Plan du trader", ok=plan.wants_trade,
              detail="Trade proposé." if plan.wants_trade else "Le trader ne propose pas de trade."),
        Check(label="Sens cohérent", ok=plan.side is wanted_side,
              detail=f"Chef et trader : {plan.side.value}." if plan.side is wanted_side
              else f"Le chef veut {wanted_side.value} mais le plan est dans l'autre sens."),
        Check(label="Stop et objectif", ok=levels_ok,
              detail="Niveaux cohérents." if levels_ok else f"Plan incohérent : {levels_rule}."),
        Check(label="Entrée proche du marché", ok=gap <= limits.max_entry_gap_pct,
              detail=f"Écart {gap:.1f} %." if gap <= limits.max_entry_gap_pct
              else f"Entrée trop loin du prix du marché ({gap:.1f} %)."),
        Check(label="Gain/risque", ok=reward_risk >= limits.min_reward_risk,
              detail=f"{reward_risk:.2f} (min {limits.min_reward_risk})." if reward_risk >= limits.min_reward_risk
              else f"Rapport gain/risque trop faible ({reward_risk:.2f} < {limits.min_reward_risk})."),
        Check(label="Avis du sceptique", ok=not veto,
              detail=f"Objection {skeptic.objection_strength}/5." if not veto else "Veto du sceptique."),
        Check(label="Calendrier économique", ok=not imminent_events,
              detail="Aucune annonce majeure US imminente." if not imminent_events
              else "Annonce majeure imminente : " + ", ".join(imminent_events) + "."),
    )
