"""Version courte (~20 s) d'un Reel de la série janvier : garde le hook, l'explication
et l'astuce, et remplace l'appel à s'abonner par un appel au partage.
Usage : python3 raccourcir.py <dossier>  (sans effet si déjà raccourci)"""
import json
import sys
from pathlib import Path

KEEP = (0, 2, 5)
OLD_CTA = "Abonne-toi pour comprendre ton cerveau."
NEW_CTA = "Envoie ça à quelqu'un qui en a besoin."
BUTTON = "📤 PARTAGE-LE"
SHARE_LINE = "📤 Envoie ce Reel à quelqu'un qui fait ça."


def shorten(reel):
    if reel.get("short") or len(reel["scenes"]) != 6:
        return reel
    scenes = [dict(reel["scenes"][i]) for i in KEEP]
    last = scenes[-1]
    last["voice"] = last["voice"].replace(OLD_CTA, NEW_CTA)
    last["els"] = [{**e, "text": BUTTON} if e["type"] == "button" else e for e in last["els"]]
    return {**reel, "scenes": scenes, "short": True}


def add_share(caption):
    if SHARE_LINE in caption:
        return caption
    head, sep, tags = caption.rpartition("\n\n#")
    return f"{head}\n\n{SHARE_LINE}{sep}{tags}" if sep else f"{caption}\n\n{SHARE_LINE}"


def main():
    d = Path(sys.argv[1])
    p = d / "reel.json"
    p.write_text(json.dumps(shorten(json.loads(p.read_text())), ensure_ascii=False, indent=1))
    c = d / "legende.txt"
    c.write_text(add_share(c.read_text()))


if __name__ == "__main__":
    main()
