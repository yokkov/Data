"""Render an evaluation as a Telegram HTML message."""

from __future__ import annotations

from html import escape

from bonplan.models import Evaluation, Grade


def euros(value: float) -> str:
    text = f"{value:,.2f}".replace(",", " ").replace(".", ",")
    return text.removesuffix(",00") + " €"


def signed_euros(value: float) -> str:
    return ("+" if value >= 0 else "−") + euros(abs(value))


def _price_line(evaluation: Evaluation) -> str:
    listing = evaluation.listing
    extras = []
    if listing.buyer_fee:
        extras.append(f"{euros(listing.price + listing.buyer_fee)} avec protection")
    if listing.shipping:
        extras.append(f"+ {euros(listing.shipping)} de port")
    if listing.is_auction:
        extras.append("enchère, peut monter")
    suffix = f" ({'; '.join(extras)})" if extras else ""
    return f"💰 <b>Prix affiché :</b> {euros(listing.price)}{escape(suffix)}"


def _seller_line(evaluation: Evaluation) -> str:
    listing = evaluation.listing
    if listing.seller_rating_count == 0:
        return "⭐ <b>Fiabilité :</b> vendeur sans évaluation, prudence"
    score = ""
    if listing.seller_rating_score is not None:
        unit = "%" if listing.source == "eBay" else "★"
        score = f", {listing.seller_rating_score:g}{unit}"
    return f"⭐ <b>Fiabilité :</b> {listing.seller_rating_count} avis{escape(score)}"


def _ai_lines(evaluation: Evaluation) -> list[str]:
    ai = evaluation.ai
    if ai is None:
        return []
    lines = [f"🤖 <b>Avis IA :</b> {ai.verdict.emoji} {ai.verdict.label} — {escape(ai.advice)}"]
    if ai.risks:
        lines.append(f"🤖 <b>À vérifier :</b> {escape(' ; '.join(ai.risks))}")
    return lines


def approach_message(evaluation: Evaluation) -> str:
    listing = evaluation.listing
    offer = int(listing.price * 0.9 // 5 * 5)
    return (
        f"Bonjour, votre {evaluation.model.name} est-il toujours disponible ? "
        f"Je peux le récupérer/payer dès aujourd'hui à {offer} €."
    )


def format_alert(evaluation: Evaluation) -> str:
    listing = evaluation.listing
    grade = evaluation.grade
    blocked = grade is Grade.BLOQUE
    header = "🔒 ALERTE iCLOUD / BLACKLIST" if blocked else "ALERTE ARBITRAGE"
    lines = [
        f"{grade.emoji} <b>{header} | {escape(evaluation.model.label)} — {evaluation.score}/10</b>",
        f"<i>{escape(listing.title)}</i>",
        "",
        f"🏷️ <b>Source :</b> {listing.source}",
        _price_line(evaluation),
        f"📈 <b>Cote revente :</b> {euros(evaluation.model.reference_price)}",
        f"💶 <b>Marge nette estimée :</b> {signed_euros(evaluation.margin)} ({grade.label})",
    ]
    if evaluation.battery_margin is not None:
        lines.append(f"🔋 Si batterie à changer : {signed_euros(evaluation.battery_margin)}")
    if listing.condition:
        lines.append(f"🛠️ <b>État :</b> {escape(listing.condition)}")
    lines.append(_seller_line(evaluation))
    if evaluation.red_flags:
        lines.append(f"⚠️ <b>Points d'attention :</b> {escape(', '.join(evaluation.red_flags))}")
    lines += _ai_lines(evaluation)
    if blocked:
        lines.append("🔒 Cote d'un iPhone débloqué : revente en pièces ou après déblocage, marge non garantie")
    lines += [
        "",
        "💬 <b>Message d'approche (copier-coller) :</b>",
        f"<code>{escape(approach_message(evaluation))}</code>",
        "",
        f"🔗 <a href=\"{escape(listing.url, quote=True)}\">Voir l'annonce</a>",
    ]
    return "\n".join(lines)
