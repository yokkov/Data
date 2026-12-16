"""Lecture des listes : fichier local ou URL publique, sans connexion."""

from __future__ import annotations

import html as html_lib
import re
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from pathlib import Path

MAX_OCTETS = 5_000_000
DELAI_SECONDES = 20
AGENT = "domaines-prefiltre/1.0"

# Hôtes des liens d'outils présents dans les pages d'enchères, pas des lots.
HOTES_IGNORES = frozenset(
    {
        "archive.org",
        "web.archive.org",
        "google.com",
        "google.fr",
        "www.google.com",
        "www.google.fr",
        "semrush.com",
        "fr.semrush.com",
        "www.semrush.com",
        "seobserver.com",
        "app.seobserver.com",
        "schema.org",
        "w3.org",
        "www.w3.org",
        "stripe.com",
        "js.stripe.com",
        "googletagmanager.com",
        "www.googletagmanager.com",
        "gstatic.com",
        "webexpire.fr",
        "www.webexpire.fr",
    }
)

_PIPE = re.compile(
    r"^(?P<domaine>[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.[A-Za-z]{2,24})"
    r"\s*\|\s*(?P<temps>[^|]*)\|\s*(?P<genre>[^|]*)\|\s*(?P<prix>[^|]*)\|\s*(?P<nombre>[^|]*)\s*$"
)
_DOMAINE = re.compile(
    r"(?i)(?<![A-Za-z0-9.-])"
    r"([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.[A-Za-z]{2,24})"
    r"(?![A-Za-z0-9.-])"
)
_BLOC_ENCHERE = re.compile(
    r'<tr class="auctions-table-row\b[^"]*".*?</tr>',
    re.IGNORECASE | re.DOTALL,
)
_LIEN_ENCHERE = re.compile(
    r'href="(/encheres/[^"]+)"[^>]*>\s*([^<]+?)\s*</a>',
    re.IGNORECASE,
)
_DOLLAR = re.compile(
    r"\$\s*(?P<entier>[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.(?P<decimales>[0-9]{1,2}))?"
)
_EURO = re.compile(
    r"(?P<montant>[0-9]{1,3}(?:[ .][0-9]{3})+(?:,[0-9]{1,2})?"
    r"|[0-9]+(?:,[0-9]{1,2})"
    r"|[0-9]+(?:\.[0-9]{1,2})?)"
    r"\s*(?:€|EUR(?![A-Za-z]))",
    re.IGNORECASE,
)
_EURO_PREFIXE = re.compile(
    r"(?:€|EUR(?![A-Za-z]))\s*(?P<montant>[0-9][0-9., \u00a0]*)",
    re.IGNORECASE,
)


class LectureError(Exception):
    """La source n'a pas pu être lue. Le message ne contient pas d'identifiant."""


@dataclass(frozen=True)
class Brut:
    domaine: str
    prix: Decimal | None = None
    devise: str | None = None
    statut: str = ""


@dataclass(frozen=True)
class Analyse:
    domaines: tuple[Brut, ...]
    ignores: tuple[str, ...] = ()
    avertissements: tuple[str, ...] = ()


def est_url(valeur: str) -> bool:
    basse = valeur.strip().lower()
    return basse.startswith("https://") or basse.startswith("http://")


def hote_ignore(domaine: str) -> bool:
    return domaine.strip().lower().rstrip(".") in HOTES_IGNORES


def parser_prix(texte: str) -> tuple[Decimal, str] | None:
    """Prix affiché, ou None. N'invente rien si aucun montant n'est écrit."""
    if not texte:
        return None
    dollar = _DOLLAR.search(texte)
    if dollar:
        entier = dollar.group("entier").replace(",", "")
        decimales = dollar.group("decimales") or "0"
        return _decimal(f"{entier}.{decimales}"), "USD"
    euro = _EURO.search(texte)
    if euro:
        montant = _decimal_europeen(euro.group("montant"))
        if montant is not None:
            return montant, "EUR"
    prefixe = _EURO_PREFIXE.search(texte)
    if prefixe:
        montant = _decimal_europeen(prefixe.group("montant"))
        if montant is not None:
            return montant, "EUR"
    return None


def analyser(texte: str) -> Analyse:
    propre = texte.lstrip("\ufeff")
    if semble_html(propre):
        return parser_html(propre)
    if semble_pipe(propre):
        return parser_pipe(propre)
    return parser_lignes_simples(propre)


def charger(source: str) -> Analyse:
    if est_url(source):
        texte, avertissement = telecharger(source)
        analyse = analyser(texte)
        if avertissement:
            return Analyse(
                analyse.domaines,
                analyse.ignores,
                (avertissement,) + analyse.avertissements,
            )
        return analyse
    chemin = Path(source)
    if not chemin.is_file():
        raise LectureError(f"Fichier introuvable : {source}")
    return analyser(chemin.read_text(encoding="utf-8", errors="replace"))


def telecharger(url: str) -> tuple[str, str | None]:
    """GET simple. Pas d'en-tête d'authentification, pas de formulaire."""
    parties = urllib.parse.urlsplit(url.strip())
    if parties.scheme not in {"http", "https"} or not parties.hostname:
        raise LectureError("URL http(s) attendue.")
    if parties.username or parties.password:
        raise LectureError(
            "URL avec identifiant refusée. Pas de connexion automatique ; "
            "enregistrez la page ou l'export et passez le fichier."
        )
    requete = urllib.request.Request(
        parties.geturl(),
        headers={"User-Agent": AGENT},
        method="GET",
    )
    try:
        with urllib.request.urlopen(requete, timeout=DELAI_SECONDES) as reponse:
            brut = reponse.read(MAX_OCTETS + 1)
            encodage = reponse.headers.get_content_charset() or "utf-8"
    except urllib.error.HTTPError as exc:
        if exc.code in {401, 403}:
            raise LectureError(
                f"{parties.hostname} : accès refusé ({exc.code}). "
                "Pas de connexion automatique. Enregistrez la page ou l'export "
                "et passez le fichier."
            ) from exc
        raise LectureError(f"{parties.hostname} : lecture impossible (HTTP {exc.code}).") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise LectureError(f"{parties.hostname} : lecture impossible ({exc}).") from exc
    avertissement = None
    if len(brut) > MAX_OCTETS:
        brut = brut[:MAX_OCTETS]
        avertissement = f"{parties.hostname} : liste tronquée à {MAX_OCTETS} octets."
    return brut.decode(encodage, errors="replace"), avertissement


def semble_html(texte: str) -> bool:
    apercu = texte.lstrip("\ufeff").lower()[:4000]
    return "<!doctype html" in apercu or "<html" in apercu or "auctions-table-row" in apercu


def semble_pipe(texte: str) -> bool:
    return any(_PIPE.match(ligne.strip()) for ligne in texte.splitlines())


def parser_pipe(texte: str) -> Analyse:
    domaines: list[Brut] = []
    ignores: list[str] = []
    for brut in texte.splitlines():
        ligne = brut.strip()
        if not ligne or ligne.startswith("#"):
            continue
        correspondance = _PIPE.match(ligne)
        if not correspondance:
            ignores.append(ligne[:200])
            continue
        prix = parser_prix(correspondance.group("prix"))
        genre = " ".join(correspondance.group("genre").split())
        domaines.append(
            Brut(
                domaine=correspondance.group("domaine"),
                prix=None if prix is None else prix[0],
                devise=None if prix is None else prix[1],
                statut=f"dropcatch/{genre}" if genre else "dropcatch",
            )
        )
    return Analyse(tuple(domaines), tuple(ignores))


def parser_lignes_simples(
    texte: str,
    statut: str = "",
    *,
    signaler_ignores: bool = True,
    filtrer_hotes: bool = False,
) -> Analyse:
    domaines: list[Brut] = []
    ignores: list[str] = []
    for brut in texte.splitlines():
        ligne = brut.strip()
        if not ligne or ligne.startswith("#"):
            continue
        trouves = [
            jeton
            for jeton in _DOMAINE.findall(ligne)
            if not (filtrer_hotes and hote_ignore(jeton))
        ]
        if not trouves:
            if signaler_ignores and not (filtrer_hotes and _DOMAINE.findall(ligne)):
                ignores.append(ligne[:200])
            continue
        prix = parser_prix(ligne) if len(trouves) == 1 else None
        for jeton in trouves:
            domaines.append(
                Brut(
                    domaine=jeton,
                    prix=None if prix is None else prix[0],
                    devise=None if prix is None else prix[1],
                    statut=statut,
                )
            )
    return Analyse(tuple(domaines), tuple(ignores))


def parser_html(texte: str) -> Analyse:
    document = html_lib.unescape(texte)
    statut = "webexpire/enchère" if "webexpire" in document.lower() else "html/enchère"
    domaines: list[Brut] = []
    sans_nom = 0
    for bloc in _BLOC_ENCHERE.findall(document):
        domaine = _domaine_du_bloc(bloc)
        if domaine is None:
            sans_nom += 1
            continue
        if hote_ignore(domaine):
            continue
        prix = _prix_enchere(bloc)
        domaines.append(
            Brut(
                domaine=domaine,
                prix=None if prix is None else prix[0],
                devise=None if prix is None else prix[1],
                statut=statut,
            )
        )
    if domaines or _BLOC_ENCHERE.search(document):
        avertissements = ()
        if sans_nom:
            avertissements = (f"{sans_nom} ligne(s) d'enchère sans nom de domaine.",)
        return Analyse(tuple(domaines), (), avertissements)
    visible = _texte_visible(document)
    repli = parser_lignes_simples(
        visible,
        statut="webexpire" if "webexpire" in document.lower() else "",
        signaler_ignores=False,
        filtrer_hotes=True,
    )
    if repli.domaines:
        return repli
    if _page_de_connexion(document):
        return Analyse(
            (),
            (),
            (
                "Page de connexion : aucun domaine lu. "
                "Pas de connexion automatique. Enregistrez l'export et passez le fichier.",
            ),
        )
    return Analyse((), (), ("Aucun domaine repéré dans cette page HTML.",))


def _prix_enchere(bloc: str) -> tuple[Decimal, str] | None:
    """L'enchère WebExpire est en euros ; un « $ » éventuel dans la ligne ne la remplace pas."""
    euro = _EURO.search(bloc)
    if euro:
        montant = _decimal_europeen(euro.group("montant"))
        if montant is not None:
            return montant, "EUR"
    return parser_prix(bloc)


def _domaine_du_bloc(bloc: str) -> str | None:
    for href, texte in _LIEN_ENCHERE.findall(bloc):
        if "/offres/" in href or "/metrics" in href:
            continue
        jeton = " ".join(texte.split())
        if jeton.count(".") == 1 and " " not in jeton:
            return jeton
    return None


def _texte_visible(document: str) -> str:
    sans_script = re.sub(r"<script\b[^>]*>.*?</script>", " ", document, flags=re.I | re.S)
    sans_style = re.sub(r"<style\b[^>]*>.*?</style>", " ", sans_script, flags=re.I | re.S)
    return re.sub(r"<[^>]+>", "\n", sans_style)


def _page_de_connexion(document: str) -> bool:
    bas = document.lower()
    return 'type="password"' in bas or "type='password'" in bas


def _decimal(texte: str) -> Decimal:
    return Decimal(texte)


def _decimal_europeen(brut: str) -> Decimal | None:
    s = brut.replace("\u00a0", " ").replace(" ", "")
    if not s:
        return None
    if "," in s and "." in s:
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "," in s:
        gauche, _, droite = s.partition(",")
        if droite.isdigit() and len(droite) == 3 and "," not in gauche and gauche.isdigit():
            s = gauche + droite
        else:
            s = s.replace(",", ".")
    elif s.count(".") == 1:
        gauche, droite = s.split(".")
        if droite.isdigit() and len(droite) == 3 and gauche.isdigit():
            s = gauche + droite
    try:
        return Decimal(s)
    except InvalidOperation:
        return None
