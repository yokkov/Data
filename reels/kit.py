"""Petits raccourcis pour écrire les scènes des Reels plus vite (série 4 et suivantes)."""
from scripts import SUB, fig

OUTRO = " Abonne-toi pour comprendre ton cerveau."
FIRST_PIANO, LAST_PIANO = 8, 28


def music_for(number):
    """Variante piano pour le Reel n°number : on parcourt les 21 mélodies piano en boucle."""
    span = LAST_PIANO - FIRST_PIANO + 1
    return FIRST_PIANO + (number - 22) % span


def title(*lines):
    """Titre : toutes les lignes en blanc sauf la dernière, en orange."""
    return [*lines[:-1], [lines[-1], "o"]]


def quote(white, orange):
    return [[white, "w"], [orange, "o"]]


def pops(*ats, kind="pop"):
    return [{"at": a, "type": kind} for a in ats]


def emoji(char, x, y, size=120, at=0.4, bob=False, sfx="pop"):
    e = {"type": "emoji", "char": char, "x": x, "y": y, "size": size, "at": at, "sfx": sfx}
    if bob:
        e["bob"] = True
    return e


def bubble(text, x=540, y=680, color="o", size=44, at=0.3):
    return {"type": "bubble", "text": text, "color": color, "x": x, "y": y, "size": size, "at": at, "sfx": "pop"}


def text(t, x=540, y=1180, color="o", size=60, at=0.6):
    return {"type": "text", "text": t, "color": color, "size": size, "x": x, "y": y, "at": at, "sfx": "pop"}


def brain(color, line, angry=False, size=None):
    """Le cerveau avec son petit personnage et une bulle."""
    blob = {"type": "blob", "x": 540, "y": 930, "color": color, "at": 0.1, "sfx": "pop"}
    if angry:
        blob["angry"] = True
    b = {"type": "bubble", "text": line, "color": color, "x": 540, "y": 650, "at": 0.35, "sfx": "pop"}
    if size:
        b["size"] = size
    return [{"type": "brain", "x": 540, "y": 920, "s": 0.85, "pop": False}, blob, b]


def bars(a, b):
    """a, b = (label, valeur, couleur, emoji)."""
    items = [{"label": l, "value": v, "color": c, "top": t, "at": at} for (l, v, c, t), at in ((a, 0.2), (b, 0.5))]
    return {"els": [{"type": "bars", "x": 540, "y": 1180, "pop": False, "items": items}], "sfx": pops(0.2, 0.5)}


def comments(*items, kind="pop"):
    """items = (texte, moment, mauvais?)."""
    rows = [{"t": t, "at": at, **({"bad": True} if bad else {})} for t, at, bad in items]
    return {"els": [{"type": "comments", "x": 540, "y": 940, "pop": False, "items": rows}],
            "sfx": pops(*[at for _, at, _ in items], kind=kind)}


def checklist(*labels):
    checks = [0.15, 0.27, 0.39][: len(labels)]
    kinds = ["pop"] * (len(labels) - 1) + ["ding"]
    return {"els": [{"type": "checklist", "x": 540, "y": 860, "items": list(labels), "checks": checks}, SUB],
            "sfx": [{"at": a, "type": k} for a, k in zip(checks, kinds)]}


def scene(t, voice, els=None, **extra):
    """Une scène. extra peut contenir un bloc tout fait (bars/comments/checklist) via block=..."""
    block = extra.pop("block", None)
    s = {"title": t, "voice": voice, "els": list(els or [])}
    if block:
        s["els"] = block["els"] + s["els"]
        s["sfx"] = block.get("sfx", [])
    s.update(extra)
    return s


def outro(t, voice, els=None, **extra):
    """Dernière scène : ajoute le bouton S'abonner et la phrase de fin."""
    s = scene(t, voice + OUTRO, els, **extra)
    if SUB not in s["els"]:
        s["els"].append(SUB)
    return s


def reel(number, slug, caption, scenes):
    return {"slug": f"{number}-{slug}", "music": music_for(number), "caption": caption, "scenes": scenes}


__all__ = ["SUB", "fig", "title", "quote", "pops", "emoji", "bubble", "text", "brain", "bars", "comments",
           "checklist", "scene", "outro", "reel"]
