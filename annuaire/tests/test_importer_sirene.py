"""Tests du script d'import SIRENE (fonctions pures, sans réseau)."""

import importlib.util
import json
import sys
from pathlib import Path

import pytest

CHEMIN = Path(__file__).resolve().parent.parent / "scripts" / "importer_sirene.py"
spec = importlib.util.spec_from_file_location("importer_sirene", CHEMIN)
imp = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = imp  # requis par @dataclass
spec.loader.exec_module(imp)


def resultat(**surcharges):
    base = {
        "nom_raison_sociale": "PLOMBERIE DU NORD SARL",
        "statut_diffusion": "O",
        "opposition_diffusion_commerciale": False,
        "dirigeants": [
            {"siren": "1", "denomination": "HOLDING X", "type_dirigeant": "personne morale"},
            {"nom": "COMTESSE (RODA)", "prenoms": "MARIE CHRISTINE", "type_dirigeant": "personne physique",
             "date_de_naissance": "1963-12"},
        ],
        "matching_etablissements": [
            {"siret": "11111111100011", "commune": "92004", "etat_administratif": "A", "adresse": "AILLEURS"},
            {"siret": "12345678900012", "commune": "67482", "etat_administratif": "A",
             "statut_diffusion_etablissement": "O", "adresse": "7 RUE THOMANN 67000 STRASBOURG",
             "liste_enseignes": ["ENSEIGNE"]},
        ],
    }
    return {**base, **surcharges}


def test_casse_titre():
    assert imp.casse_titre("PLOMBERIE DU NORD SARL") == "Plomberie du Nord SARL"
    assert imp.casse_titre("JEAN-MARIE D'ARTAGNAN") == "Jean-Marie D'Artagnan"
    assert imp.casse_titre("DE LA FONTAINE") == "De la Fontaine"
    assert imp.casse_titre("") is None
    assert imp.casse_titre(None) is None


def test_nom_et_prenom_du_dirigeant():
    assert imp.nom_dirigeant("COMTESSE (RODA)") == "Comtesse"
    assert imp.nom_dirigeant(None) is None
    assert imp.premier_prenom("MARIE CHRISTINE") == "Marie"
    assert imp.premier_prenom("  ") is None


def test_fiche_depuis_resultat_retient_l_etablissement_de_la_ville():
    fiche = imp.fiche_depuis_resultat(resultat(), "67482", {"67482"}, "plombier")
    assert fiche == imp.Fiche(
        siret="12345678900012", code_insee="67482", metier="plombier",
        raison_sociale="Plomberie du Nord SARL", nom="Comtesse", prenom="Marie",
        adresse="7 Rue Thomann 67000 Strasbourg",
    )


@pytest.mark.parametrize("surcharges", [
    {"statut_diffusion": "P"},
    {"opposition_diffusion_commerciale": True},
    {"matching_etablissements": [{"siret": "12345678900012", "commune": "67482", "etat_administratif": "F"}]},
    {"matching_etablissements": [{"siret": "123", "commune": "67482", "etat_administratif": "A"}]},
    {"matching_etablissements": [{"siret": "12345678900012", "commune": "67482", "etat_administratif": "A",
                                  "statut_diffusion_etablissement": "P"}]},
    {"nom_raison_sociale": None, "dirigeants": [],
     "matching_etablissements": [{"siret": "12345678900012", "commune": "67482", "etat_administratif": "A"}]},
])
def test_fiche_exclue(surcharges):
    assert imp.fiche_depuis_resultat(resultat(**surcharges), "67482", {"67482"}, "plombier") is None


def test_entrepreneur_individuel_utilise_l_enseigne():
    fiche = imp.fiche_depuis_resultat(resultat(nom_raison_sociale=None), "67482", {"67482"}, "coiffeur")
    assert fiche.raison_sociale == "Enseigne"
    assert (fiche.prenom, fiche.nom) == ("Marie", "Comtesse")


def test_construire_villes(tmp_path):
    (tmp_path / "departements.json").write_text(json.dumps([{"code": "69", "nom": "Rhône"}, {"code": "988", "nom": "NC"}]))
    (tmp_path / "communes.json").write_text(json.dumps([
        {"code": "69123", "nom": "Lyon", "type": "commune-actuelle", "zone": "metro", "departement": "69",
         "population": 519127, "codesPostaux": ["69009", "69001"]},
        {"code": "69381", "nom": "Lyon 1er", "type": "arrondissement-municipal", "commune": "69123"},
        {"code": "69382", "nom": "Lyon 2e", "type": "arrondissement-municipal", "commune": "69123"},
        {"code": "69266", "nom": "Villeurbanne", "type": "commune-actuelle", "zone": "metro", "departement": "69",
         "population": 49999, "codesPostaux": ["69100"]},
        {"code": "98818", "nom": "Nouméa", "type": "commune-actuelle", "zone": "com", "departement": "988",
         "population": 94285, "codesPostaux": ["98800"]},
    ]))
    villes = imp.construire_villes(tmp_path)
    assert villes == [{
        "code_insee": "69123", "nom": "Lyon", "code_postal": "69001", "departement": "Rhône",
        "population": 519127, "codes_commune": ["69381", "69382"],
    }]


def test_generer_seed_echappe_et_regroupe():
    villes = [{"code_insee": "21231", "nom": "Côte-d'Or", "code_postal": "21000", "departement": "Côte-d'Or",
               "population": 60000, "codes_commune": ["21231"]}]
    fiches = [imp.Fiche("12345678900012", "21231", "plombier", "L'Atelier", None, None, None)] * 3
    sql = imp.generer_seed(villes, fiches, taille_lot=2)
    assert "'Côte-d''Or'" in sql
    assert "'L''Atelier'" in sql
    assert sql.count("insert into public.professionnels") == 2
    assert "on conflict (siret) do update" in sql
    assert "array['43.22A']::text[]" in sql


def test_sql_texte():
    assert imp.sql_texte(None) == "null"
    assert imp.sql_texte(12) == "12"
    assert imp.sql_texte("a'b") == "'a''b'"


class FausseReponse:
    def __init__(self, statut, donnees=None):
        self.status_code, self._donnees = statut, donnees

    def raise_for_status(self):
        if self.status_code >= 400:
            raise imp.requests.HTTPError(str(self.status_code))

    def json(self):
        return self._donnees


def test_client_reessaie_et_met_en_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(imp.time, "sleep", lambda _s: None)
    reponses = [imp.requests.ConnectionError("coupure"), FausseReponse(429), FausseReponse(200, {"results": [{"siren": "1"}]})]
    appels = []

    def faux_get(url, params, timeout):
        appels.append(params)
        r = reponses.pop(0)
        if isinstance(r, Exception):
            raise r
        return r

    client = imp.ClientEntreprises(cache=tmp_path)
    monkeypatch.setattr(client.session, "get", faux_get)
    assert client.rechercher(("43.22A",), ["67482"], 10) == [{"siren": "1"}]
    assert client.rechercher(("43.22A",), ["67482"], 10) == [{"siren": "1"}]  # depuis le cache
    assert len(appels) == 3
    assert appels[0]["code_commune"] == "67482" and appels[0]["etat_administratif"] == "A"


def test_client_abandonne_apres_trop_d_echecs(tmp_path, monkeypatch):
    monkeypatch.setattr(imp.time, "sleep", lambda _s: None)
    client = imp.ClientEntreprises(cache=tmp_path)
    monkeypatch.setattr(client.session, "get", lambda *a, **k: FausseReponse(500))
    with pytest.raises(RuntimeError, match="indisponible"):
        client.rechercher(("43.22A",), ["67482"], 10)


def test_collecter_limite_par_metier_et_dedoublonne(monkeypatch):
    class FauxClient:
        def rechercher(self, naf, codes, par_page, page=1):
            return [resultat(matching_etablissements=[{"siret": f"1234567890{i:04d}", "commune": "67482",
                                                       "etat_administratif": "A"}]) for i in range(6)]
    monkeypatch.setattr(imp, "METIERS", imp.METIERS[:2])
    villes = [{"code_insee": "67482", "codes_commune": ["67482"]}]
    fiches = imp.collecter(villes, 2, FauxClient())
    # 2 fiches par métier ; un SIRET déjà retenu n'est ni dupliqué ni recompté.
    assert [(f.siret[-2:], f.metier) for f in fiches] == [
        ("00", "plombier"), ("01", "plombier"), ("02", "chauffagiste"), ("03", "chauffagiste")]


def test_client_met_en_cache_chaque_page_separement(tmp_path, monkeypatch):
    monkeypatch.setattr(imp.time, "sleep", lambda _s: None)
    appels = []

    def faux_get(url, params, timeout):
        appels.append(params["page"])
        return FausseReponse(200, {"results": [{"siren": str(params["page"])}]})

    client = imp.ClientEntreprises(cache=tmp_path)
    monkeypatch.setattr(client.session, "get", faux_get)
    assert client.rechercher(("43.22A",), ["67482"], 25, page=1) == [{"siren": "1"}]
    assert client.rechercher(("43.22A",), ["67482"], 25, page=2) == [{"siren": "2"}]
    assert client.rechercher(("43.22A",), ["67482"], 25, page=2) == [{"siren": "2"}]  # cache
    assert appels == [1, 2]


def _page_de_resultats(debut, nombre, diffusable=True):
    return [resultat(statut_diffusion="O" if diffusable else "P",
                     matching_etablissements=[{"siret": f"9876543210{debut + i:04d}", "commune": "67482",
                                               "etat_administratif": "A"}]) for i in range(nombre)]


def test_collecter_parcourt_les_pages_suivantes_quand_il_manque_des_fiches(monkeypatch):
    pages_demandees = []

    class FauxClient:
        def rechercher(self, naf, codes, par_page, page=1):
            pages_demandees.append(page)
            # Page 1 : uniquement des entreprises non diffusables ; page 2 : complète.
            if page == 1:
                return _page_de_resultats(0, par_page, diffusable=False)
            return _page_de_resultats(100, par_page)

    monkeypatch.setattr(imp, "METIERS", imp.METIERS[:1])
    fiches = imp.collecter([{"code_insee": "67482", "codes_commune": ["67482"]}], 3, FauxClient())
    assert len(fiches) == 3
    assert pages_demandees == [1, 2]


def test_collecter_s_arrete_a_la_derniere_page_incomplete(monkeypatch):
    pages_demandees = []

    class FauxClient:
        def rechercher(self, naf, codes, par_page, page=1):
            pages_demandees.append(page)
            return _page_de_resultats(0, 1)  # page incomplète : plus rien après

    monkeypatch.setattr(imp, "METIERS", imp.METIERS[:1])
    fiches = imp.collecter([{"code_insee": "67482", "codes_commune": ["67482"]}], 5, FauxClient())
    assert len(fiches) == 1
    assert pages_demandees == [1]


def test_collecter_borne_le_nombre_de_pages(monkeypatch):
    pages_demandees = []

    class FauxClient:
        def rechercher(self, naf, codes, par_page, page=1):
            pages_demandees.append(page)
            return _page_de_resultats(0, par_page, diffusable=False)

    monkeypatch.setattr(imp, "METIERS", imp.METIERS[:1])
    assert imp.collecter([{"code_insee": "67482", "codes_commune": ["67482"]}], 5, FauxClient()) == []
    assert pages_demandees == list(range(1, imp.PAGES_MAX + 1))


def test_generer_seed_retire_les_fiches_sirene_qui_ne_sont_plus_retenues():
    villes = [{"code_insee": "21231", "nom": "Dijon", "code_postal": "21000", "departement": "21",
               "population": 160000, "codes_commune": ["21231"]}]
    fiches = [imp.Fiche("12345678900012", "21231", "plombier", "A", None, None, None),
              imp.Fiche("98765432100034", "21231", "plombier", "B", None, None, None)]
    sql = imp.generer_seed(villes, fiches)
    nettoyage = ("delete from public.professionnels where source = 'sirene'"
                 " and siret <> all('{12345678900012,98765432100034}'::text[]);")
    assert nettoyage in sql
    # Après les insertions : un import interrompu ne supprime rien.
    assert sql.index(nettoyage) > sql.rindex("insert into public.professionnels")


def test_generer_seed_refuse_un_siret_invalide():
    villes = [{"code_insee": "21231", "nom": "Dijon", "code_postal": "21000", "departement": "21",
               "population": 160000, "codes_commune": ["21231"]}]
    with pytest.raises(ValueError, match="SIRET"):
        imp.generer_seed(villes, [imp.Fiche("1234'; drop", "21231", "plombier", "A", None, None, None)])


def test_generer_seed_ne_vide_pas_l_annuaire_si_la_collecte_est_vide():
    villes = [{"code_insee": "21231", "nom": "Dijon", "code_postal": "21000", "departement": "21",
               "population": 160000, "codes_commune": ["21231"]}]
    assert "source = 'sirene'" not in imp.generer_seed(villes, [])
