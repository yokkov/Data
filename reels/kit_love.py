"""Raccourcis du format de février « Toi vs ton cerveau » (thème amour, guitare acoustique)."""
from kit import OUTRO, SUB, bubble, emoji, outro, pops, quote, scene, text, title

FIRST_GUITAR, GUITAR_COUNT, FIRST_FEB = 29, 28, 59


def music_for(number):
    """Une mélodie de guitare différente par Reel (29 à 56)."""
    return FIRST_GUITAR + (number - FIRST_FEB) % GUITAR_COUNT


def toi(line, bubble_text=None):
    return ["toi", line, bubble_text] if bubble_text else ["toi", line]


def cerveau(line, bubble_text=None):
    return ["cerveau", line, bubble_text] if bubble_text else ["cerveau", line]


def duo(t, *lines, tmood=0, bmood=0, els=None, **extra):
    """Scène dialoguée : toi (à gauche) et ton cerveau (à droite), chacun avec sa voix."""
    s = scene(t, " ".join(l[1] for l in lines), els, **extra)
    s.update({"duo": True, "lines": [list(l) for l in lines], "tmood": tmood, "bmood": bmood})
    return s


def buddy(mood=0, y=980, at=0.1):
    """Le petit cerveau rose seul (scènes d'explication)."""
    return {"type": "brainchar", "x": 540, "y": y, "mood": mood, "at": at, "sfx": "pop"}


def hearts(*spots):
    return [emoji(c, x, y, size, at, bob=True) for c, x, y, size, at in spots]


def reel(number, slug, caption, scenes):
    return {"slug": f"{number}-{slug}", "music": music_for(number), "theme": "love", "caption": caption, "scenes": scenes}


__all__ = ["OUTRO", "SUB", "bubble", "emoji", "outro", "pops", "quote", "scene", "text", "title",
           "toi", "cerveau", "duo", "buddy", "hearts", "reel"]
