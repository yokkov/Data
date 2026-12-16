"""Préfiltre des domaines expirés : rejets, RAS, prix, fichiers déjà vus."""

from __future__ import annotations

import json
from decimal import Decimal
from email.message import EmailMessage
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError

import pytest

from domaines.lecture import analyser, parser_prix, telecharger
from domaines.lexique import NICHES, contient_spam
from domaines.prefiltre import TAUX_USD_EUR, formater, main, selectionner


def sortie_de(texte: str, **kwargs) -> str:
    return formater(selectionner(analyser(texte).domaines, **kwargs))


def test_rejects_hyphen():
    sortie = sortie_de("credit-immo.fr\nimmo.fr\n")
    assert "credit-immo.fr" not in sortie
    assert sortie == "immo.fr | inconnu"


def test_rejects_digit():
    sortie = sortie_de("immo2.fr\nimmo.fr\n")
    assert "immo2.fr" not in sortie
    assert sortie == "immo.fr | inconnu"


@pytest.mark.parametrize("tld", ["net", "org", "xyz", "info"])
def test_rejects_wrong_extension(tld: str):
    sortie = sortie_de(f"sante.{tld}\nsante.fr\n")
    assert f"sante.{tld}" not in sortie
    assert sortie == "sante.fr | inconnu"


def test_rejects_overlong_name():
    # creditimmobilier = 16 lettres, deux mots de niche : seul le plafond de 14 doit l'écarter.
    # financesolaire = 14 lettres, tout juste retenu.
    assert len("creditimmobilier") == 16
    assert len("financesolaire") == 14
    sortie = sortie_de("creditimmobilier.fr\nfinancesolaire.fr\n")
    assert "creditimmobilier.fr" not in sortie
    assert sortie == "financesolaire.fr | inconnu"


def test_prints_ras_when_nothing_passes(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    chemin = tmp_path / "vide.txt"
    chemin.write_text(
        "\n".join(
            [
                "foo-bar.fr",
                "immo2.com",
                "sante.net",
                "sante.org",
                "sante.xyz",
                "sante.info",
                "creditimmobilier.fr",
                "zzzzqq.fr",
            ]
        ),
        encoding="utf-8",
    )
    assert main([str(chemin), "--sans-vus"]) == 0
    assert capsys.readouterr().out == "RAS\n"


def test_unknown_price_is_not_invented():
    assert sortie_de("    sante.fr\n") == "sante.fr | inconnu"


def test_price_cap_and_usd_conversion():
    assert TAUX_USD_EUR == Decimal("0.92")
    cher = "SeniorHouse.com | 1d 9h | Dropped | $110 | 3\n"
    assert sortie_de(cher) == "RAS"
    pas_cher = "SeniorHouse.com | 1d 9h | Dropped | $10 | 3\n"
    assert sortie_de(pas_cher) == "seniorhouse.com | 9,20€ | dropcatch/Dropped"
    assert sortie_de("Sante.com | 1h | Dropped | $55 | 0\n") == "RAS"
    assert sortie_de("Sante.com | 1h | Dropped | $54 | 0\n") == "sante.com | 49,68€ | dropcatch/Dropped"
    assert sortie_de("immo.fr 50 €\ntoit.fr 60 €\nsante.fr\n") == "immo.fr | 50€\nsante.fr | inconnu"


def test_dropcatch_thousands_separator_is_a_real_price():
    texte = "SurfersParadise.com|1d 9h 30m|Dropped|$5,743|80\n"
    analyse = analyser(texte)
    assert analyse.ignores == ()
    assert analyse.domaines[0].prix == Decimal("5743")
    assert analyse.domaines[0].devise == "USD"
    assert formater(selectionner(analyse.domaines)) == "RAS"


def test_dropcatch_spaced_row_keeps_status_and_converted_cost():
    texte = "WageYou.com | 9h 26m | Pre-Release | $13 | 0\nQureBank.com | 1h | Dropped | $13 | 0\n"
    assert sortie_de(texte) == "wageyou.com | 11,96€ | dropcatch/Pre-Release"


def test_three_camel_words_and_unknown_half_are_rejected():
    texte = "\n".join(
        [
            "GetHealthRich.com | 1h | Dropped | $10 | 0",
            "QureBank.com | 1h | Dropped | $10 | 0",
            "Bank.com | 1h | Dropped | $10 | 0",
        ]
    )
    assert sortie_de(texte) == "bank.com | 9,20€ | dropcatch/Dropped"


@pytest.mark.parametrize("nom", ["casino", "porn", "adult", "cbd", "pharma", "escort"])
def test_spam_tokens_are_recognized(nom: str):
    assert contient_spam(nom)
    assert contient_spam(f"sante{nom}")
    assert not contient_spam("sante")


def test_spam_rejects_even_a_niche_word(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr("domaines.lexique.NICHES", {**NICHES, "pharmacy": "sante"})
    sortie = sortie_de("pharmacy.fr\nsante.fr\n")
    assert "pharmacy.fr" not in sortie
    assert sortie == "sante.fr | inconnu"


def test_at_most_five_best_first():
    noms = ["solaire.fr", "energie.fr", "banque.fr", "avocat.fr", "sante.fr", "toit.fr"]
    lignes = sortie_de("\n".join(noms)).splitlines()
    assert len(lignes) == 5
    assert lignes[0] == "toit.fr | inconnu"
    assert all(not ligne.startswith("solaire.fr") for ligne in lignes)
    assert all("|" in ligne for ligne in lignes)


def test_seen_file_is_optional_and_skips_previous(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    source = tmp_path / "liste.txt"
    source.write_text("toit.fr\nsante.fr\nfoo-bar.fr\n", encoding="utf-8")
    vus = tmp_path / "vus.json"
    assert main([str(source), "--vus", str(vus)]) == 0
    assert capsys.readouterr().out == "toit.fr | inconnu\nsante.fr | inconnu\n"
    assert json.loads(vus.read_text(encoding="utf-8")) == ["sante.fr", "toit.fr"]

    assert main([str(source), "--vus", str(vus)]) == 0
    assert capsys.readouterr().out == "RAS\n"

    assert main([str(source), "--vus", str(vus), "--sans-vus"]) == 0
    assert capsys.readouterr().out == "toit.fr | inconnu\nsante.fr | inconnu\n"
    assert not (tmp_path / "absent.json").exists()
    assert main([str(source), "--sans-vus", "--vus", str(tmp_path / "absent.json")]) == 0
    assert not (tmp_path / "absent.json").exists()


def test_corrupt_seen_file_is_ignored(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    source = tmp_path / "liste.txt"
    source.write_text("toit.fr\n", encoding="utf-8")
    vus = tmp_path / "vus.json"
    vus.write_text("{pas du json", encoding="utf-8")
    assert main([str(source), "--vus", str(vus)]) == 0
    assert capsys.readouterr().out == "toit.fr | inconnu\n"


def test_webexpire_row_ignores_metrics_and_tool_links():
    page = """<!DOCTYPE html><html><body>
<table>
<tr class="auctions-table-row" id="pastadelices-fr">
  <td><a href="https://web.archive.org/web/*/pastadelices.fr">archive.org</a>
      <a class="vv" href="/encheres/pastadelices-fr">pastadelices.fr</a></td>
  <td>5286</td><td>60.00  €</td>
</tr>
<tr class="auctions-table-row" id="toit-fr">
  <td><a href="https://web.archive.org/web/*/toit.fr">archive.org</a>
      <a class="vv" href="/encheres/toit-fr">toit.fr</a></td>
  <td>163</td><td>40.00  €</td>
</tr>
<tr class="auctions-table-row" id="escort-love-fr">
  <td><a class="vv" href="/encheres/escort-love-fr">escort-love.fr</a></td>
  <td>30.00  €</td>
</tr>
</table>
webexpire
</body></html>
"""
    sortie = sortie_de(page)
    assert sortie == "toit.fr | 40€ | webexpire/enchère"
    assert "5286" not in sortie
    assert "163" not in sortie
    assert "archive.org" not in sortie
    assert "pastadelices" not in sortie
    assert "escort" not in sortie


def test_plain_html_list_without_auction_table():
    page = "<!DOCTYPE html><html><body><ul><li>sante.fr</li><li>foo-bar.com</li></ul></body></html>"
    assert sortie_de(page) == "sante.fr | inconnu"


def test_price_parsers_do_not_treat_metrics_as_money():
    assert parser_prix("5286") is None
    assert parser_prix("163") is None
    assert parser_prix("$5,743") == (Decimal("5743"), "USD")
    assert parser_prix("$13") == (Decimal("13"), "USD")
    assert parser_prix("60.00  €") == (Decimal("60.00"), "EUR")
    assert parser_prix("163 5286 60.00  €") == (Decimal("60.00"), "EUR")
    assert parser_prix("12,50 €") == (Decimal("12.50"), "EUR")
    assert parser_prix("1 500,00 €") == (Decimal("1500.00"), "EUR")


def test_does_not_invent_a_domain():
    assert sortie_de("toit.fr\n") == "toit.fr | inconnu"


def test_missing_file_does_not_print_ras(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    code = main([str(tmp_path / "absent.txt"), "--sans-vus"])
    capture = capsys.readouterr()
    assert code == 1
    assert capture.out == ""
    assert "introuvable" in capture.err


def test_ignored_line_goes_to_stderr_not_stdout(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    chemin = tmp_path / "liste.txt"
    chemin.write_text("sante.fr\nceci n'est pas un domaine\n", encoding="utf-8")
    assert main([str(chemin), "--sans-vus"]) == 0
    capture = capsys.readouterr()
    assert capture.out == "sante.fr | inconnu\n"
    assert "ceci n'est pas un domaine" in capture.err
    assert "ceci" not in capture.out


def test_public_url_is_a_get_without_credentials(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]):
    vu: dict[str, object] = {}

    class Reponse:
        def __init__(self) -> None:
            self.headers = EmailMessage()
            self.headers["Content-Type"] = "text/plain; charset=utf-8"
            self._reste = b"sante.fr\n"

        def read(self, n: int = -1) -> bytes:
            if n < 0 or n >= len(self._reste):
                bloc, self._reste = self._reste, b""
                return bloc
            bloc, self._reste = self._reste[:n], self._reste[n:]
            return bloc

        def __enter__(self) -> Reponse:
            return self

        def __exit__(self, *exc: object) -> bool:
            return False

    def urlopen(req, timeout=0):  # noqa: ANN001
        vu["method"] = req.get_method()
        vu["data"] = req.data
        vu["timeout"] = timeout
        return Reponse()

    monkeypatch.setattr("domaines.lecture.urllib.request.urlopen", urlopen)
    assert main(["https://exemple.test/liste", "--sans-vus"]) == 0
    assert vu["method"] == "GET"
    assert vu["data"] is None
    assert capsys.readouterr().out == "sante.fr | inconnu\n"


def test_url_with_password_is_refused_without_network(monkeypatch: pytest.MonkeyPatch):
    def urlopen(*args, **kwargs):  # noqa: ANN002, ANN003
        raise AssertionError("le réseau ne doit pas être contacté")

    monkeypatch.setattr("domaines.lecture.urllib.request.urlopen", urlopen)
    with pytest.raises(Exception) as exc:
        telecharger("https://alice:secret@expireddomains.net/liste")
    assert "secret" not in str(exc.value)
    assert "identifiant" in str(exc.value)


def test_http_401_does_not_print_ras(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]):
    appels = {"n": 0}

    def urlopen(req, timeout=0):  # noqa: ANN001
        appels["n"] += 1
        raise HTTPError(req.full_url, 401, "Unauthorized", EmailMessage(), BytesIO(b""))

    monkeypatch.setattr("domaines.lecture.urllib.request.urlopen", urlopen)
    code = main(["https://www.expireddomains.net/domain-list/", "--sans-vus"])
    capture = capsys.readouterr()
    assert code == 1
    assert appels["n"] == 1
    assert capture.out == ""
    assert "401" in capture.err
    assert "fichier" in capture.err


def test_login_page_is_not_submitted(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]):
    class Reponse:
        def __init__(self) -> None:
            self.headers = EmailMessage()
            self.headers["Content-Type"] = "text/html; charset=utf-8"
            self._reste = b"<!DOCTYPE html><html><input type='password' name='password'></html>"

        def read(self, n: int = -1) -> bytes:
            bloc, self._reste = self._reste, b""
            return bloc

        def __enter__(self) -> Reponse:
            return self

        def __exit__(self, *exc: object) -> bool:
            return False

    def urlopen(req, timeout=0):  # noqa: ANN001
        assert req.get_method() == "GET"
        assert req.data is None
        return Reponse()

    monkeypatch.setattr("domaines.lecture.urllib.request.urlopen", urlopen)
    assert main(["https://www.expireddomains.net/domain-list/", "--sans-vus"]) == 0
    capture = capsys.readouterr()
    assert capture.out == "RAS\n"
    assert "connexion" in capture.err.lower()


def test_a_known_price_above_the_cap_drops_the_same_domain():
    cher = analyser("SeniorHouse.com | 1d | Dropped | $110 | 1\n").domaines
    sans_prix = analyser("SeniorHouse.com\n").domaines
    assert formater(selectionner([*cher, *sans_prix])) == "RAS"


def test_a_known_price_replaces_an_unknown_one():
    sans_prix = analyser("toit.fr\n").domaines
    avec_prix = analyser("toit.fr 40 €\n").domaines
    assert formater(selectionner([*sans_prix, *avec_prix])) == "toit.fr | 40€"


def test_custom_rate(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    chemin = tmp_path / "liste.txt"
    chemin.write_text("Bank.com | 1h | Dropped | $100 | 1\n", encoding="utf-8")
    assert main([str(chemin), "--taux", "0,40", "--sans-vus"]) == 0
    assert capsys.readouterr().out == "bank.com | 40€ | dropcatch/Dropped\n"


def test_next_run_shows_the_sixth_candidate(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    source = tmp_path / "liste.txt"
    source.write_text(
        "toit.fr\nsante.fr\navocat.fr\nbanque.fr\nenergie.fr\nsolaire.fr\n",
        encoding="utf-8",
    )
    vus = tmp_path / "vus.json"
    assert main([str(source), "--vus", str(vus)]) == 0
    premier = capsys.readouterr().out
    assert premier.count("\n") == 5
    assert "solaire.fr" not in premier
    assert main([str(source), "--vus", str(vus)]) == 0
    assert capsys.readouterr().out == "solaire.fr | inconnu\n"
