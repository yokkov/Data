"""Préfiltre les listes de domaines expirés pour le bot.

Le bot lance, depuis la racine du dépôt :

    python -m domaines --taux 0.92 export.bin page.html dropcatch.txt

Sortie standard, et rien d'autre :
- exactement RAS si aucun nom ne passe ;
- sinon au plus 5 lignes, meilleurs d'abord :
  domaine | coût | source/statut
  Le coût est en euros. « inconnu » : aucun prix dans la source.
  Exemple de statut : dropcatch/Pre-Release ou webexpire/enchère.

Le taux par défaut est 0,92 (1 USD = 0,92 EUR), indicatif, pas un cours
en direct. Le plafond est 50 € sur le prix affiché. Les frais ne sont
ajoutés que s'ils sont écrits dans la source. Pas de navigateur, pas de
connexion, pas d'achat. ExpiredDomains.net demande un compte : passer
le fichier enregistré, pas l'URL.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.parse
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from pathlib import Path

from domaines import lexique
from domaines.lecture import Analyse, Brut, LectureError, charger, est_url

TAUX_USD_EUR = Decimal("0.92")
PLAFOND_EUR = Decimal("50")
MAX_CANDIDATS = 5
LONGUEUR_MAX = 14
FICHIER_VUS = Path(".state") / "domaines-vus.json"
EXTENSIONS = frozenset({"com", "fr"})
_CAMEL = re.compile(r"[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+")
_LABEL = re.compile(r"[A-Za-z0-9-]+")
_TLD = re.compile(r"[A-Za-z]{2,24}")


@dataclass(frozen=True)
class Candidat:
    domaine: str
    prix_eur: Decimal | None
    statut: str
    niches: int
    longueur: int


def selectionner(
    bruts: list[Brut] | tuple[Brut, ...],
    *,
    taux: Decimal = TAUX_USD_EUR,
    vus: set[str] | frozenset[str] | tuple[str, ...] = (),
    limite: int = MAX_CANDIDATS,
) -> list[Candidat]:
    """Retient les noms lisibles des niches, sous le plafond, hors déjà vus."""
    deja = {item.strip().lower() for item in vus}
    groupes: dict[str, list[Brut]] = {}
    for brut in bruts:
        cle = brut.domaine.strip().lower()
        if not cle or cle in deja:
            continue
        groupes.setdefault(cle, []).append(brut)
    candidats = [candidat for candidat in (evaluer(groupe, taux) for groupe in groupes.values()) if candidat]
    candidats.sort(key=_cle_tri)
    return candidats[:limite]


def formater(candidats: list[Candidat]) -> str:
    if not candidats:
        return "RAS"
    return "\n".join(_ligne(candidat) for candidat in candidats)


def main(argv: list[str] | None = None) -> int:
    args = _parseur().parse_args(argv)
    bruts: list[Brut] = []
    erreurs: list[str] = []
    notes: list[str] = []
    lus = 0
    for source in args.sources:
        try:
            analyse = charger(source)
        except LectureError as exc:
            erreurs.append(str(exc))
            continue
        lus += 1
        bruts.extend(analyse.domaines)
        notes.extend(_notes(source, analyse))
    for message in notes + erreurs:
        print(message, file=sys.stderr)
    if lus == 0:
        return 1
    deja_vus: set[str] = set() if args.sans_vus else charger_vus(args.vus)
    candidats = selectionner(bruts, taux=args.taux, vus=deja_vus)
    print(formater(candidats))
    if not args.sans_vus and candidats:
        try:
            sauver_vus(args.vus, deja_vus | {candidat.domaine for candidat in candidats})
        except OSError as exc:
            print(f"Domaines déjà vus non enregistrés ({exc}).", file=sys.stderr)
    return 0


def evaluer(observations: list[Brut], taux: Decimal) -> Candidat | None:
    graphie = max(observations, key=lambda obs: sum(car.isupper() for car in obs.domaine))
    parties = scinder(graphie.domaine)
    if parties is None:
        return None
    label, tld = parties
    if tld not in EXTENSIONS:
        return None
    if not 2 <= len(label) <= LONGUEUR_MAX:
        return None
    if "-" in label or any(car.isdigit() for car in label):
        return None
    if lexique.contient_spam(label):
        return None
    mots = segmenter(label)
    if mots is None:
        return None
    prix_connus = _prix_connus(observations, taux)
    if any(prix > PLAFOND_EUR for prix, _statut in prix_connus):
        return None
    if prix_connus:
        prix_eur, statut = min(prix_connus, key=lambda item: (item[0], item[1]))
    else:
        prix_eur = None
        statut = next((obs.statut for obs in observations if obs.statut), "")
    return Candidat(
        domaine=f"{label.lower()}.{tld}",
        prix_eur=prix_eur,
        statut=statut,
        niches=sum(mot in lexique.NICHES for mot in mots),
        longueur=len(label),
    )


def scinder(domaine: str) -> tuple[str, str] | None:
    jeton = domaine.strip()
    if jeton.endswith("."):
        jeton = jeton[:-1]
    if jeton.count(".") != 1:
        return None
    label, tld = jeton.rsplit(".", 1)
    if not _LABEL.fullmatch(label) or not _TLD.fullmatch(tld):
        return None
    return label, tld.lower()


def segmenter(label: str) -> tuple[str, ...] | None:
    """1 ou 2 mots du lexique, dont au moins une niche. None sinon.

    CamelCase (NotaryMill) impose la coupe. Un seul bloc
    (creditimmo, toptoit) est couvert par le lexique.
    """
    morceaux = tuple(_CAMEL.findall(label))
    if not morceaux or "".join(morceaux) != label or len(morceaux) > 2:
        return None
    if len(morceaux) == 2:
        mots = tuple(lexique.plier(morceau) for morceau in morceaux)
        if any(len(mot) < 2 for mot in mots):
            return None
        if not all(lexique.connu(mot) for mot in mots):
            return None
        if not any(mot in lexique.NICHES for mot in mots):
            return None
        return mots
    return _couvrir(lexique.plier(label))


def charger_vus(chemin: Path) -> set[str]:
    if not chemin.exists():
        return set()
    try:
        donnees = json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return set()
    if isinstance(donnees, list):
        return {str(item).strip().lower() for item in donnees if str(item).strip()}
    if isinstance(donnees, dict):
        return {str(cle).strip().lower() for cle in donnees if str(cle).strip()}
    return set()


def sauver_vus(chemin: Path, vus: set[str]) -> None:
    chemin.parent.mkdir(parents=True, exist_ok=True)
    temporaire = chemin.with_suffix(chemin.suffix + ".tmp")
    temporaire.write_text(json.dumps(sorted(vus), indent=2) + "\n", encoding="utf-8")
    temporaire.replace(chemin)


def _couvrir(mot: str) -> tuple[str, ...] | None:
    if len(mot) < 2:
        return None
    candidats: list[tuple[str, ...]] = []
    if mot in lexique.NICHES:
        candidats.append((mot,))
    for indice in range(2, len(mot) - 1):
        gauche, droite = mot[:indice], mot[indice:]
        if lexique.connu(gauche) and lexique.connu(droite) and (gauche in lexique.NICHES or droite in lexique.NICHES):
            candidats.append((gauche, droite))
    if not candidats:
        return None
    return max(
        candidats,
        key=lambda parties: (sum(partie in lexique.NICHES for partie in parties), min(len(partie) for partie in parties)),
    )


def _prix_connus(observations: list[Brut], taux: Decimal) -> list[tuple[Decimal, str]]:
    prix: list[tuple[Decimal, str]] = []
    for obs in observations:
        if obs.prix is None or not obs.devise:
            continue
        prix.append((_vers_euros(obs.prix, obs.devise, taux), obs.statut))
    return prix


def _vers_euros(montant: Decimal, devise: str, taux: Decimal) -> Decimal:
    valeur = montant * taux if devise == "USD" else montant
    return valeur.quantize(Decimal("0.01"), rounding="ROUND_HALF_UP")


def _cle_tri(candidat: Candidat) -> tuple:
    prix = candidat.prix_eur if candidat.prix_eur is not None else Decimal("1000000")
    return (-candidat.niches, prix, candidat.longueur, candidat.domaine)


def _ligne(candidat: Candidat) -> str:
    prix = _formater_prix(candidat.prix_eur)
    if candidat.statut:
        return f"{candidat.domaine} | {prix} | {candidat.statut}"
    return f"{candidat.domaine} | {prix}"


def _formater_prix(prix: Decimal | None) -> str:
    if prix is None:
        return "inconnu"
    quantifie = prix.quantize(Decimal("0.01"), rounding="ROUND_HALF_UP")
    if quantifie == quantifie.to_integral_value():
        return f"{int(quantifie)}€"
    return f"{quantifie:.2f}€".replace(".", ",")


def _notes(source: str, analyse: Analyse) -> list[str]:
    libelle = _libelle(source)
    messages = [f"{libelle} : {texte}" for texte in analyse.avertissements]
    for ligne in analyse.ignores[:8]:
        messages.append(f"{libelle} : ligne ignorée : {ligne}")
    reste = len(analyse.ignores) - 8
    if reste > 0:
        messages.append(f"{libelle} : {reste} autres lignes ignorées.")
    return messages


def _libelle(source: str) -> str:
    if est_url(source):
        return urllib.parse.urlsplit(source).hostname or "url"
    return source


def _parseur() -> argparse.ArgumentParser:
    parseur = argparse.ArgumentParser(
        prog="python -m domaines",
        description=(
            "Préfiltre des listes de domaines expirés (.com et .fr) "
            "et imprime au plus 5 candidats, ou RAS."
        ),
        epilog=(
            "Le coût « inconnu » signifie qu'aucun prix n'était écrit. "
            "ExpiredDomains.net : enregistrer la page, ne pas passer l'URL."
        ),
    )
    parseur.add_argument("sources", nargs="+", help="Fichiers locaux ou URL http(s) publiques")
    parseur.add_argument(
        "--taux",
        type=_taux,
        default=TAUX_USD_EUR,
        help="USD vers EUR, indicatif, pas un cours en direct (défaut : 0.92)",
    )
    parseur.add_argument(
        "--vus",
        type=Path,
        default=FICHIER_VUS,
        help="Domaines déjà imprimés, exclus au prochain passage (défaut : .state/domaines-vus.json)",
    )
    parseur.add_argument(
        "--sans-vus",
        action="store_true",
        help="Ne pas lire ni écrire le fichier des domaines déjà vus",
    )
    return parseur


def _taux(valeur: str) -> Decimal:
    try:
        taux = Decimal(valeur.replace(",", "."))
    except InvalidOperation as exc:
        raise argparse.ArgumentTypeError("taux invalide") from exc
    if taux <= 0:
        raise argparse.ArgumentTypeError("le taux doit être supérieur à 0")
    return taux
