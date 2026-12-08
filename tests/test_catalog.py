import pytest

from bonplan.catalog import Catalog, parse_model, parse_storage
from tests.conftest import ROOT


@pytest.mark.parametrize(
    ("title", "expected"),
    [
        ("iPhone 14 Pro 128 Go noir", ("iPhone 14 Pro", 128)),
        ("Apple iPhone 15 Pro Max 256GB Bleu", ("iPhone 15 Pro Max", 256)),
        ("IPHONE 13 mini 128go", ("iPhone 13 Mini", 128)),
        ("iphone13 64 Go", ("iPhone 13", 64)),
        ("iPhone 16 Plus 1 To", ("iPhone 16 Plus", 1024)),
        ("iPhone 17 Pro", ("iPhone 17 Pro", None)),
    ],
)
def test_parse_model_reads_name_and_storage(title, expected):
    assert parse_model(title) == expected


def test_parse_model_returns_none_without_supported_iphone():
    assert parse_model("Samsung Galaxy S23") is None
    assert parse_model("iPhone 11 64 Go") is None


def test_parse_storage_ignores_unknown_sizes():
    assert parse_storage("batterie 300 mAh, 100 Go") is None


def test_identify_returns_reference_price(catalog):
    model = catalog.identify("iPhone 14 Pro 256 Go")
    assert (model.name, model.storage_gb, model.reference_price) == ("iPhone 14 Pro", 256, 510.0)
    assert model.label == "iPhone 14 Pro 256 Go"


def test_identify_assumes_smallest_storage_when_missing(catalog):
    assert catalog.identify("iPhone 14 Pro comme neuf").storage_gb == 128


def test_identify_returns_none_for_unknown_model_or_storage(catalog):
    assert catalog.identify("iPhone 16 128 Go") is None
    assert catalog.identify("iPhone 14 Pro 1 To") is None
    assert catalog.identify("Galaxy S24") is None


def test_from_yaml_loads_shipped_config():
    catalog = Catalog.from_yaml(ROOT / "config" / "cotes.yaml")
    assert "iPhone 17 Pro Max" in catalog.model_names
    assert catalog.identify("iPhone 14 Pro 128 Go").reference_price == 466
    assert catalog.identify("iPhone 15 Pro 1 To").reference_price == 719


def test_from_yaml_rejects_missing_cotes(tmp_path):
    path = tmp_path / "cotes.yaml"
    path.write_text("autre: 1\n", encoding="utf-8")
    with pytest.raises(ValueError, match="cotes"):
        Catalog.from_yaml(path)
