"""Construit supabase/seed.sql à partir des données publiques de l'État.

Sources (Licence Ouverte 2.0, data.gouv.fr) :
- Communes et populations INSEE : paquet npm officiel Etalab
  « @etalab/decoupage-administratif » (mêmes données que geo.api.gouv.fr).
- Entreprises : API Recherche d'entreprises (recherche-entreprises.api.gouv.fr),
  base SIRENE / RNE, établissements actifs uniquement.

Respect des choix de diffusion :
- entreprises en diffusion partielle (statut_diffusion != « O ») exclues ;
- entreprises ayant fait opposition à la réutilisation commerciale
  (opposition_diffusion_commerciale) exclues ;
- aucune date de naissance ni donnée non nécessaire n'est conservée.

Usage :
  # 1. Référentiel des villes (une fois, ou à chaque millésime INSEE)
  npm pack @etalab/decoupage-administratif && tar xzf etalab-*.tgz
  python annuaire/scripts/importer_sirene.py villes package/data
  # 2. seed.sql (requêtes mises en cache : relançable après interruption)
  python annuaire/scripts/importer_sirene.py seed --par-metier 5
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import requests

RACINE = Path(__file__).resolve().parent.parent
FICHIER_VILLES = RACINE / "supabase" / "villes.json"
FICHIER_SEED = RACINE / "supabase" / "seed.sql"
DOSSIER_CACHE = RACINE / ".cache-sirene"

API_ENTREPRISES = "https://recherche-entreprises.api.gouv.fr/search"
POPULATION_MIN = 50_000
ZONES_SIRENE = {"metro", "drom"}  # les COM (Nouvelle-Calédonie…) ne sont pas dans SIRENE
TAILLE_PAGE_API = 25
# Pages lues au plus par couple ville/métier : une partie des entreprises est
# écartée (opposition à la diffusion, établissement dans une autre commune).
PAGES_MAX = 4
PAUSE_ENTRE_REQUETES_S = 0.2  # l'API tolère ~7 requêtes/s
TENTATIVES_MAX = 12

# (slug, nom, catégorie, codes NAF rév. 2)
METIERS: tuple[tuple[str, str, str, tuple[str, ...]], ...] = (
    ("plombier", "Plombier", "Bâtiment", ("43.22A",)),
    ("chauffagiste", "Chauffagiste / climaticien", "Bâtiment", ("43.22B",)),
    ("electricien", "Électricien", "Bâtiment", ("43.21A",)),
    ("menuisier", "Menuisier", "Bâtiment", ("43.32A",)),
    ("serrurier-metallier", "Serrurier / métallier", "Bâtiment", ("43.32B",)),
    ("peintre-en-batiment", "Peintre en bâtiment", "Bâtiment", ("43.34Z",)),
    ("platrier-plaquiste", "Plâtrier / plaquiste", "Bâtiment", ("43.31Z",)),
    ("carreleur", "Carreleur / solier", "Bâtiment", ("43.33Z",)),
    ("macon", "Maçon", "Bâtiment", ("43.99C",)),
    ("couvreur", "Couvreur", "Bâtiment", ("43.91B",)),
    ("medecin-generaliste", "Médecin généraliste", "Santé", ("86.21Z",)),
    ("chirurgien-dentiste", "Chirurgien-dentiste", "Santé", ("86.23Z",)),
    ("infirmier", "Infirmier / sage-femme", "Santé", ("86.90D",)),
    ("kinesitherapeute", "Kinésithérapeute / rééducation", "Santé", ("86.90E",)),
    ("avocat-notaire", "Avocat / notaire", "Conseil & juridique", ("69.10Z",)),
    ("expert-comptable", "Expert-comptable", "Conseil & juridique", ("69.20Z",)),
    ("agent-immobilier", "Agent immobilier", "Conseil & juridique", ("68.31Z",)),
    ("coiffeur", "Coiffeur", "Services à la personne", ("96.02A",)),
    ("estheticienne", "Esthéticienne", "Services à la personne", ("96.02B",)),
    ("paysagiste", "Paysagiste", "Services à la personne", ("81.30Z",)),
    ("demenageur", "Déménageur", "Services à la personne", ("49.42Z",)),
    ("garagiste", "Garagiste", "Services à la personne", ("45.20A",)),
    ("photographe", "Photographe", "Création & numérique", ("74.20Z",)),
    ("designer-graphiste", "Designer / graphiste", "Création & numérique", ("74.10Z",)),
    ("developpeur", "Développeur informatique", "Création & numérique", ("62.01Z",)),
)

MOTS_MINUSCULES = {"de", "du", "des", "la", "le", "les", "et", "en", "au", "aux", "sur", "sous", "a", "à"}
SIGLES = {"SARL", "SAS", "SASU", "EURL", "SA", "SCI", "SCP", "SELARL", "SELAS", "SELAFA", "SCM",
          "SNC", "EI", "EIRL", "SEL", "GIE", "BTP", "SCOP", "II", "III", "IV", "TP", "RH", "IT"}


# --- Mise en forme -------------------------------------------------------------------

def casse_titre(texte: str | None) -> str | None:
    """« PLOMBERIE DU NORD SARL » → « Plomberie du Nord SARL »."""
    if not texte:
        return None
    mots = []
    for i, mot in enumerate(texte.strip().split()):
        if mot.upper() in SIGLES:
            mots.append(mot.upper())
        elif i > 0 and mot.lower() in MOTS_MINUSCULES:
            mots.append(mot.lower())
        else:
            mots.append(re.sub(r"[^\W\d_]+", lambda m: m.group(0).capitalize(), mot.lower()))
    return " ".join(mots)


def nom_dirigeant(brut: str | None) -> str | None:
    """« COMTESSE (RODA) » → « Comtesse » (le nom d'usage entre parenthèses est retiré)."""
    if not brut:
        return None
    return casse_titre(re.sub(r"\s*\(.*?\)\s*", " ", brut).strip()) or None


def premier_prenom(prenoms: str | None) -> str | None:
    if not prenoms or not prenoms.strip():
        return None
    return casse_titre(prenoms.split()[0])


# --- Transformation d'un résultat d'API ----------------------------------------------

@dataclass(frozen=True)
class Fiche:
    siret: str
    code_insee: str
    metier: str
    raison_sociale: str | None
    nom: str | None
    prenom: str | None
    adresse: str | None


def est_diffusable(resultat: dict) -> bool:
    return resultat.get("statut_diffusion") == "O" and not resultat.get("opposition_diffusion_commerciale")


def etablissement_dans_ville(resultat: dict, codes_commune: set[str]) -> dict | None:
    for etab in resultat.get("matching_etablissements") or []:
        if (etab.get("commune") in codes_commune and etab.get("etat_administratif") == "A"
                and etab.get("statut_diffusion_etablissement", "O") == "O"
                and re.fullmatch(r"\d{14}", etab.get("siret") or "")):
            return etab
    return None


def fiche_depuis_resultat(resultat: dict, code_insee: str, codes_commune: set[str], metier: str) -> Fiche | None:
    if not est_diffusable(resultat):
        return None
    etab = etablissement_dans_ville(resultat, codes_commune)
    if etab is None:
        return None
    dirigeant = next((d for d in resultat.get("dirigeants") or [] if d.get("type_dirigeant") == "personne physique"), {})
    enseignes = etab.get("liste_enseignes") or []
    raison = resultat.get("nom_raison_sociale") or etab.get("nom_commercial") or (enseignes[0] if enseignes else None)
    nom, prenom = nom_dirigeant(dirigeant.get("nom")), premier_prenom(dirigeant.get("prenoms"))
    if not (raison or (nom and prenom)):
        return None
    return Fiche(
        siret=etab["siret"],
        code_insee=code_insee,
        metier=metier,
        raison_sociale=casse_titre(raison),
        nom=nom,
        prenom=prenom,
        adresse=casse_titre(etab.get("adresse")),
    )


# --- Référentiel des villes ------------------------------------------------------------

def construire_villes(dossier_etalab: Path) -> list[dict]:
    communes = json.loads((dossier_etalab / "communes.json").read_text(encoding="utf-8"))
    departements = {d["code"]: d["nom"] for d in json.loads((dossier_etalab / "departements.json").read_text(encoding="utf-8"))}
    arrondissements: dict[str, list[str]] = {}
    for c in communes:
        if c.get("type") == "arrondissement-municipal" and c.get("commune"):
            arrondissements.setdefault(c["commune"], []).append(c["code"])
    villes = [
        {
            "code_insee": c["code"],
            "nom": c["nom"],
            "code_postal": sorted(c["codesPostaux"])[0],
            "departement": departements.get(c["departement"], c["departement"]),
            "population": c["population"],
            # Paris, Lyon, Marseille : SIRENE localise par arrondissement.
            "codes_commune": sorted(arrondissements.get(c["code"], [c["code"]])),
        }
        for c in communes
        if c.get("type") == "commune-actuelle"
        and (c.get("population") or 0) >= POPULATION_MIN
        and c.get("zone") in ZONES_SIRENE
        and c.get("codesPostaux")
    ]
    return sorted(villes, key=lambda v: -v["population"])


# --- Appels API (cache disque + reprises) ---------------------------------------------------

class ClientEntreprises:
    def __init__(self, cache: Path = DOSSIER_CACHE) -> None:
        self.session = requests.Session()
        self.session.headers["User-Agent"] = "annuaire-pro-import/1.0"
        self.cache = cache
        self.cache.mkdir(parents=True, exist_ok=True)

    def rechercher(self, codes_naf: tuple[str, ...], codes_commune: list[str], par_page: int,
                   page: int = 1) -> list[dict]:
        cle = f"{'_'.join(codes_naf)}-{codes_commune[0]}-{len(codes_commune)}-{par_page}-p{page}.json"
        fichier = self.cache / cle
        if fichier.exists():
            return json.loads(fichier.read_text(encoding="utf-8"))
        params = {
            "activite_principale": ",".join(codes_naf),
            "code_commune": ",".join(codes_commune),
            "etat_administratif": "A",
            "per_page": par_page,
            "page": page,
        }
        resultats = self._get(params)["results"]
        fichier.write_text(json.dumps(resultats, ensure_ascii=False), encoding="utf-8")
        time.sleep(PAUSE_ENTRE_REQUETES_S)
        return resultats

    def _get(self, params: dict) -> dict:
        derniere_erreur: Exception | None = None
        for tentative in range(TENTATIVES_MAX):
            try:
                reponse = self.session.get(API_ENTREPRISES, params=params, timeout=30)
                if reponse.status_code == 429:
                    time.sleep(2 + tentative)
                    continue
                reponse.raise_for_status()
                return reponse.json()
            except requests.RequestException as erreur:
                derniere_erreur = erreur
                time.sleep(min(30, 2 * (tentative + 1)))
        raise RuntimeError(f"API Recherche d'entreprises indisponible : {derniere_erreur}")


def collecter(villes: list[dict], par_metier: int, client: ClientEntreprises) -> list[Fiche]:
    fiches: dict[str, Fiche] = {}
    total = len(villes) * len(METIERS)
    for i, ville in enumerate(villes):
        for j, (slug, _nom, _cat, naf) in enumerate(METIERS):
            _collecter_metier(ville, slug, naf, par_metier, client, fiches)
            n = i * len(METIERS) + j + 1
            if n % 50 == 0 or n == total:
                print(f"{n}/{total} couples ville/métier — {len(fiches)} fiches", file=sys.stderr, flush=True)
    return list(fiches.values())


def _collecter_metier(ville: dict, slug: str, naf: tuple[str, ...], par_metier: int,
                      client: ClientEntreprises, fiches: dict[str, Fiche]) -> None:
    """Ajoute à `fiches` jusqu'à `par_metier` fiches, en lisant les pages suivantes si besoin."""
    codes = set(ville["codes_commune"])
    retenues = 0
    for page in range(1, PAGES_MAX + 1):
        resultats = client.rechercher(naf, ville["codes_commune"], TAILLE_PAGE_API, page)
        for r in resultats:
            fiche = fiche_depuis_resultat(r, ville["code_insee"], codes, slug)
            if fiche and fiche.siret not in fiches:
                fiches[fiche.siret] = fiche
                retenues += 1
            if retenues >= par_metier:
                return
        if len(resultats) < TAILLE_PAGE_API:
            return  # dernière page atteinte


# --- Génération SQL ------------------------------------------------------------------------

def sql_texte(valeur: str | int | None) -> str:
    if valeur is None:
        return "null"
    if isinstance(valeur, int):
        return str(valeur)
    return "'" + str(valeur).replace("'", "''") + "'"


def sql_tableau(valeurs: tuple[str, ...]) -> str:
    return "array[" + ", ".join(sql_texte(v) for v in valeurs) + "]::text[]"


MOTIF_SIRET = re.compile(r"^[0-9]{14}$")


def generer_seed(villes: list[dict], fiches: list[Fiche], taille_lot: int = 500) -> str:
    invalides = [f.siret for f in fiches if not MOTIF_SIRET.match(f.siret)]
    if invalides:
        raise ValueError(f"SIRET invalide(s) : {invalides[:3]}")
    lignes = [
        "-- =============================================================================",
        "--  Annuaire professionnel — données réelles (généré par scripts/importer_sirene.py)",
        f"--  Généré le {date.today().isoformat()}. Ne pas éditer à la main.",
        "--  Sources (Licence Ouverte 2.0) : INSEE via Etalab (communes, populations),",
        "--  SIRENE / RNE via l'API Recherche d'entreprises (établissements actifs).",
        "--  Entreprises en diffusion partielle ou opposées à la réutilisation",
        "--  commerciale exclues. Téléphone et e-mail ne sont pas publics : vides.",
        "--  Ré-exécutable : met à jour villes, métiers et fiches existantes.",
        "-- =============================================================================",
        "",
        "-- Base installée avec l'ancien jeu de démonstration : on retire les fiches",
        "-- fictives (domaines réservés example.*) et on complète les codes INSEE.",
        "delete from public.professionnels where source = 'manuel' and email ~ '@example\\.(com|org|net)$';",
        "update public.villes v set code_insee = t.code_insee from (values",
        ",\n".join(f"  ({sql_texte(v['code_insee'])}, {sql_texte(v['nom'])}, {sql_texte(v['departement'])})" for v in villes),
        ") as t(code_insee, nom, departement)",
        "where v.code_insee is null and v.nom = t.nom and v.departement = t.departement;",
        "",
        "insert into public.villes (code_insee, nom, code_postal, departement, population) values",
        ",\n".join(
            f"  ({sql_texte(v['code_insee'])}, {sql_texte(v['nom'])}, {sql_texte(v['code_postal'])}, "
            f"{sql_texte(v['departement'])}, {v['population']})"
            for v in villes
        ),
        "on conflict (code_insee) do update set nom = excluded.nom, code_postal = excluded.code_postal,",
        "  departement = excluded.departement, population = excluded.population;",
        "",
        "insert into public.metiers (slug, nom, categorie, codes_naf) values",
        ",\n".join(
            f"  ({sql_texte(slug)}, {sql_texte(nom)}, {sql_texte(cat)}, {sql_tableau(naf)})"
            for slug, nom, cat, naf in METIERS
        ),
        "on conflict (slug) do update set nom = excluded.nom, categorie = excluded.categorie,",
        "  codes_naf = excluded.codes_naf;",
        "delete from public.metiers m",
        " where m.slug not in (" + ", ".join(sql_texte(slug) for slug, *_ in METIERS) + ")",
        "   and not exists (select 1 from public.professionnels p where p.metier_id = m.id);",
    ]
    for debut in range(0, len(fiches), taille_lot):
        lot = fiches[debut:debut + taille_lot]
        lignes += [
            "",
            "insert into public.professionnels",
            "  (ville_id, metier_id, siret, raison_sociale, nom, prenom, adresse, source)",
            "select v.id, m.id, t.siret, t.raison_sociale, t.nom, t.prenom, t.adresse, 'sirene'",
            "from (values",
            ",\n".join(
                "  (" + ", ".join(sql_texte(x) for x in (f.code_insee, f.metier, f.siret, f.raison_sociale, f.nom, f.prenom, f.adresse)) + ")"
                for f in lot
            ),
            ") as t(code_insee, slug, siret, raison_sociale, nom, prenom, adresse)",
            "join public.villes v on v.code_insee = t.code_insee",
            "join public.metiers m on m.slug = t.slug",
            "on conflict (siret) do update set ville_id = excluded.ville_id, metier_id = excluded.metier_id,",
            "  raison_sociale = excluded.raison_sociale, nom = excluded.nom, prenom = excluded.prenom,",
            "  adresse = excluded.adresse;",
        ]
    # Fiches SIRENE d'une collecte précédente qui ne sont plus retenues. Placé après
    # les insertions (un import interrompu ne supprime rien) ; les fiches « manuel »
    # ne sont jamais touchées.
    sirets = ",".join(sorted({f.siret for f in fiches}))
    if sirets:  # une collecte vide ne doit pas vider l'annuaire
        lignes += [
            "",
            "delete from public.professionnels where source = 'sirene'"
            f" and siret <> all('{{{sirets}}}'::text[]);",
        ]
    return "\n".join(lignes) + "\n"


# --- CLI ---------------------------------------------------------------------------------------

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sous = parser.add_subparsers(dest="commande", required=True)
    p_villes = sous.add_parser("villes", help="génère supabase/villes.json depuis les données Etalab")
    p_villes.add_argument("dossier_etalab", type=Path, help="dossier data/ du paquet @etalab/decoupage-administratif")
    p_seed = sous.add_parser("seed", help="interroge SIRENE et génère supabase/seed.sql")
    p_seed.add_argument("--par-metier", type=int, default=5, help="fiches max par ville et par métier (défaut 5)")
    p_seed.add_argument("--villes", type=int, default=None, help="limiter aux N villes les plus peuplées")
    args = parser.parse_args(argv)

    if args.commande == "villes":
        villes = construire_villes(args.dossier_etalab)
        FICHIER_VILLES.write_text(json.dumps(villes, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"{len(villes)} villes ≥ {POPULATION_MIN} hab. → {FICHIER_VILLES}")
        return 0

    if not 1 <= args.par_metier <= TAILLE_PAGE_API // 2:
        parser.error(f"--par-metier doit être entre 1 et {TAILLE_PAGE_API // 2}")
    villes = json.loads(FICHIER_VILLES.read_text(encoding="utf-8"))[: args.villes]
    fiches = collecter(villes, args.par_metier, ClientEntreprises())
    FICHIER_SEED.write_text(generer_seed(villes, fiches), encoding="utf-8")
    print(f"{len(villes)} villes, {len(METIERS)} métiers, {len(fiches)} fiches → {FICHIER_SEED}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
