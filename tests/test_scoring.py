import pytest

from bonplan.models import Grade
from bonplan.scoring import ScoringRules, battery_health, evaluate, grade_for


def test_video_example_is_excellent_with_139_margin(catalog, listing):
    # Arrange: 310 € + 16,20 € protection, resale 465 €.
    # Act
    result = evaluate(listing, catalog)
    # Assert
    assert result.margin == pytest.approx(138.8)
    assert result.grade is Grade.EXCELLENT
    assert result.score == 7
    assert result.battery_margin == pytest.approx(63.8)
    assert result.red_flags == ()


@pytest.mark.parametrize(
    ("margin", "expected"),
    [(150, Grade.EXCELLENT), (100, Grade.EXCELLENT), (70, Grade.BON), (30, Grade.CORRECT), (29.9, None), (-50, None)],
)
def test_grade_for_thresholds(margin, expected):
    assert grade_for(margin, blocked=False, rules=ScoringRules()) is expected


def test_grade_for_blocked_wins_over_margin():
    assert grade_for(500, blocked=True, rules=ScoringRules()) is Grade.BLOQUE


def test_thin_margin_is_dropped(catalog, make_listing):
    assert evaluate(make_listing(price=440, buyer_fee=0), catalog) is None


def test_unknown_model_is_dropped(catalog, make_listing):
    assert evaluate(make_listing(title="Samsung S23"), catalog) is None


@pytest.mark.parametrize("title", ["Coque iPhone 14 Pro", "Boîte vide iPhone 14 Pro", "iPhone 14 Pro factice"])
def test_accessories_are_dropped(catalog, make_listing, title):
    assert evaluate(make_listing(title=title), catalog) is None


def test_phone_sold_with_case_is_kept(catalog, make_listing):
    result = evaluate(make_listing(title="iPhone 14 Pro 128 Go vendu avec coque"), catalog)
    assert result is not None


@pytest.mark.parametrize(
    ("description", "flag"),
    [
        ("Téléphone bloqué iCloud, vendu tel quel", "iCloud verrouillé"),
        ("iCloud verrouillé", "iCloud verrouillé"),
        ("IMEI bloqué opérateur, blacklist", "blacklisté opérateur"),
        ("Vendu pour pièces", "pour pièces / HS"),
    ],
)
def test_blocking_words_mark_listing_blocked(catalog, make_listing, description, flag):
    result = evaluate(make_listing(description=description), catalog)
    assert result.grade is Grade.BLOQUE
    assert result.score == 0
    assert flag in result.red_flags


def test_blocked_listing_priced_above_resale_is_dropped(catalog, make_listing):
    assert evaluate(make_listing(description="bloqué iCloud", price=480), catalog) is None


def test_not_locked_mention_is_not_blocking(catalog, make_listing):
    result = evaluate(make_listing(description="Non verrouillé iCloud, débloqué tout opérateur"), catalog)
    assert result.grade is not Grade.BLOQUE


def test_warnings_lower_score_without_blocking(catalog, make_listing):
    clean = evaluate(make_listing(), catalog)
    damaged = evaluate(make_listing(description="Écran fissuré, Face ID HS"), catalog)
    assert damaged.grade is Grade.EXCELLENT
    assert set(damaged.red_flags) == {"écran à changer", "Face ID HS"}
    assert damaged.score == clean.score - 2


def test_unrated_seller_and_auction_lower_score(catalog, make_listing):
    clean = evaluate(make_listing(), catalog)
    risky = evaluate(make_listing(seller_rating_count=0, is_auction=True), catalog)
    assert risky.score == clean.score - 2


def test_good_battery_hides_battery_margin(catalog, make_listing):
    result = evaluate(make_listing(description="Batterie 92 %"), catalog)
    assert result.battery_margin is None


def test_low_battery_shows_battery_margin(catalog, make_listing):
    result = evaluate(make_listing(description="batterie à 79%"), catalog)
    assert result.battery_margin == pytest.approx(result.margin - 75)


@pytest.mark.parametrize(("text", "expected"), [("Batterie : 88%", 88), ("batterie 100 %", 100), ("rien", None), ("batterie 250%", None)])
def test_battery_health(text, expected):
    assert battery_health(text) == expected


def test_custom_rules_change_thresholds(catalog, listing):
    strict = ScoringRules(excellent_margin=200, good_margin=150, min_margin=140)
    assert evaluate(listing, catalog, strict) is None
