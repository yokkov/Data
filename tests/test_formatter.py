from bonplan.formatter import approach_message, euros, format_alert, signed_euros
from bonplan.scoring import evaluate


def test_euros_uses_french_format():
    assert euros(326.2) == "326,20 €"
    assert euros(465) == "465 €"
    assert euros(1080) == "1 080 €"
    assert signed_euros(-12.5) == "−12,50 €"
    assert signed_euros(139) == "+139 €"


def test_alert_contains_key_figures(catalog, listing):
    text = format_alert(evaluate(listing, catalog))
    assert "🟢 <b>ALERTE ARBITRAGE | iPhone 14 Pro 128 Go — 7/10</b>" in text
    assert "<b>Source :</b> Vinted" in text
    assert "310 € (326,20 € avec protection)" in text
    assert "<b>Cote revente :</b> 465 €" in text
    assert "+138,80 €" in text
    assert "44 avis, 5★" in text
    assert '<a href="https://www.vinted.fr/items/111">' in text


def test_alert_escapes_html_from_listing(catalog, make_listing):
    text = format_alert(evaluate(make_listing(title="iPhone 14 Pro <b>promo</b> & co"), catalog))
    assert "&lt;b&gt;promo&lt;/b&gt; &amp; co" in text


def test_alert_for_ebay_auction_with_shipping(catalog, make_listing):
    ebay = make_listing(
        source="eBay", buyer_fee=0, shipping=12.9, is_auction=True,
        seller_rating_count=0, seller_rating_score=None, condition="Occasion",
    )
    text = format_alert(evaluate(ebay, catalog))
    assert "+ 12,90 € de port; enchère, peut monter" in text
    assert "vendeur sans évaluation" in text
    assert "<b>État :</b> Occasion" in text


def test_blocked_alert_is_labelled(catalog, make_listing):
    text = format_alert(evaluate(make_listing(description="bloqué iCloud"), catalog))
    assert text.startswith("🟣 <b>🔒 ALERTE iCLOUD / BLACKLIST")
    assert "Points d'attention" in text
    assert "revente en pièces ou après déblocage" in text


def test_approach_message_offers_ten_percent_below(catalog, listing):
    message = approach_message(evaluate(listing, catalog))
    assert "iPhone 14 Pro" in message
    assert "275 €" in message
