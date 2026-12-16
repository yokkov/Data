"""Mots des niches commerciales et signaux de spam.

Les listes sont le point d'extension : ajouter un mot ici suffit.
Les domaines sont en ASCII dans les exports ; les accents éventuels
d'un mot ajouté sont ignorés (énergie et energie se valent).
Le jeton « b2b » contient un chiffre, donc le filtre le refuse :
la niche est portée par les mots sans chiffre (cabinet, conseil, saas…).
"""

from __future__ import annotations

import unicodedata

# niche -> mots reconnaissables, français et anglais, sans chiffre.
_GROUPES: dict[str, tuple[str, ...]] = {
    "finance": (
        "finance", "finances", "credit", "credits", "pret", "prets",
        "banque", "banques", "bank", "banks", "invest", "investissement",
        "epargne", "patrimoine", "bourse", "assurance", "assurances",
        "loan", "loans", "mortgage", "capital", "fiscal", "taxe", "taxes",
        "impot", "impots", "compta", "comptable", "tresorerie", "paiement",
        "payment", "wallet", "fonds", "placement", "courtier", "broker",
        "fintech", "money", "cash", "budget", "wage", "salaire", "facture",
        "wealth", "asset", "assets", "equity", "fund", "funds", "lending",
        "hypotheque", "ledger", "financement", "insurance",
    ),
    "immobilier": (
        "immo", "immobilier", "immobiliere", "maison", "maisons", "house",
        "home", "homes", "logement", "logements", "appart", "appartement",
        "location", "loyer", "foncier", "terrain", "terrains", "propriete",
        "property", "realty", "estate", "bail", "habitat", "toiture", "toit",
        "toits", "facade", "villa", "studio", "loft", "agence",
    ),
    "energie": (
        "energie", "energies", "energy", "solaire", "solar", "eolien",
        "hydrogene", "hydrogen", "electricite", "isolation", "chauffage",
        "pompe", "thermique", "isolant", "nucleaire", "biomasse", "eolienne",
        "eco",
    ),
    "sante": (
        "sante", "health", "healthy", "clinique", "medical", "medecin",
        "docteur", "doctor", "mutuelle", "dentaire", "optique", "kine",
        "osteo", "osteopathe", "soin", "soins", "patient", "hopital", "care",
        "clinic", "therapie", "bienetre", "infirmier", "infirmiere", "dentiste",
        "ortho",
    ),
    "droit": (
        "droit", "droits", "avocat", "avocate", "avocats", "notaire",
        "notaires", "notary", "juriste", "justice", "legal", "law", "lawyer",
        "contrat", "contrats", "juridique", "contentieux", "barreau",
        "mediation", "mediateur", "litige", "tribunal",
    ),
    "ia": ("ia", "ai", "neural", "algorithme"),
    "b2b": (
        "saas", "cabinet", "conseil", "conseils", "consulting", "audit",
        "expert", "expertise", "entreprise", "entreprises", "business",
        "bureau", "bureaux", "fournisseur", "grossiste", "negoce",
        "professionnel",
    ),
    "artisanat": (
        "artisan", "artisans", "artisanat", "menuisier", "menuiserie",
        "plombier", "plomberie", "electricien", "macon", "maconnerie",
        "couvreur", "peinture", "peintre", "btp", "travaux", "renovation",
        "craft", "crafts", "repair", "repairs", "charpentier", "charpente",
        "carreleur", "carrelage", "serrurier", "serrurerie", "ebeniste",
        "bois", "chantier",
    ),
}

# Mots courants qui rendent un nom de deux mots lisible, sans être une niche.
_COMPAGNONS = (
    "top", "joli", "jolie", "mon", "mes", "bon", "bonne", "beau", "belle",
    "grand", "grande", "petit", "petite", "nouveau", "nouvelle", "simple",
    "agile", "calm", "smart", "clean", "green", "senior", "mill", "you",
    "our", "new", "best", "pure", "local", "france", "group", "lab", "shop",
    "city", "plus", "direct", "facile", "rapide", "vert", "super", "premier",
    "safe", "clear", "micro", "mini", "ultra", "gold", "first", "open",
    "easy", "fast", "true", "fair", "nova", "prime", "max",
)

# Sous-chaînes rejetées dans le nom. Pas d'historique d'archive.
SPAM = ("casino", "porn", "porno", "adult", "cbd", "pharma", "escort", "xxx", "milf")


def plier(texte: str) -> str:
    """Minuscules sans accent, pour comparer un mot du lexique au nom."""
    normalise = unicodedata.normalize("NFKD", texte)
    return "".join(car for car in normalise if not unicodedata.combining(car)).casefold()


def _construire_niches() -> dict[str, str]:
    niches: dict[str, str] = {}
    for niche, mots in _GROUPES.items():
        for mot in mots:
            niches[plier(mot)] = niche
    return niches


NICHES: dict[str, str] = _construire_niches()
COMPAGNONS = frozenset(plier(mot) for mot in _COMPAGNONS)


def contient_spam(label: str) -> bool:
    mot = plier(label)
    return any(token in mot for token in SPAM)


def connu(mot: str) -> bool:
    return mot in NICHES or mot in COMPAGNONS
