"""Construit les sous-titres : texte exact du script + instants des mots reconnus.

Usage : python3 scripts/sous_titres.py script.txt words.json contenu.json pub.json
`contenu.json` contient duration, audio et scenes ; `subs` est ajouté dans pub.json.
"""
import difflib
import json
import math
import re
import sys
import unicodedata
from pathlib import Path

MAX_CHARS = 32
HOLD = 0.5


def normalize(text: str) -> str:
    base = unicodedata.normalize("NFD", text.lower())
    return re.sub(r"[^a-z0-9]", "", base)


def script_words(script: str) -> list[str]:
    clean = re.sub(r"\[[^\]]*\]", " ", script)
    return re.sub(r" ([?!:;])", "\u00a0\\1", " ".join(clean.split())).split(" ")


def spoken_words(words: list[dict]) -> list[dict]:
    """Recolle les morceaux (« d » + « 'en ») pour retrouver les mots du script."""
    merged: list[dict] = []
    for word in words:
        if merged and word["w"][:1] in ("'", "-"):
            merged = [*merged[:-1], {**merged[-1], "w": merged[-1]["w"] + word["w"], "e": word["e"]}]
        elif normalize(word["w"]):
            merged = [*merged, word]
    return merged


def align(script: list[str], spoken: list[dict]) -> list[dict]:
    a, b = [normalize(w) for w in script], [normalize(w["w"]) for w in spoken]
    known: dict[int, dict] = {}
    for block in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        known.update({block.a + k: spoken[block.b + k] for k in range(block.size)})
    if not known:
        raise ValueError("Aucun mot commun entre le script et la voix")
    out = []
    for i, text in enumerate(script):
        if i in known:
            out.append({"w": text, "s": known[i]["s"], "e": known[i]["e"]})
            continue
        prev = max((k for k in known if k < i), default=None)
        nxt = min((k for k in known if k > i), default=None)
        lo = known[prev]["e"] if prev is not None else 0.0
        hi = known[nxt]["s"] if nxt is not None else lo + 0.3
        first, last = (prev if prev is not None else -1), (nxt if nxt is not None else len(script))
        step = max(0.0, hi - lo) / (last - first)
        out.append({"w": text, "s": round(lo + step * (i - first - 1), 2), "e": round(lo + step * (i - first), 2)})
    return out


def split_even(sentence: list[dict]) -> list[list[dict]]:
    """Coupe une phrase trop longue en parts équilibrées, sans mot orphelin."""
    total = sum(len(w["w"]) + 1 for w in sentence)
    parts = math.ceil(total / MAX_CHARS)
    groups: list[list[dict]] = [[] for _ in range(parts)]
    seen = 0
    for word in sentence:
        middle = seen + len(word["w"]) / 2
        groups[min(parts - 1, int(middle * parts / total))].append(word)
        seen += len(word["w"]) + 1
    return [g for g in groups if g]


def group(words: list[dict]) -> list[dict]:
    sentences: list[list[dict]] = [[]]
    for word in words:
        sentences[-1].append(word)
        if re.search(r"[.?!]$", word["w"]):
            sentences.append([])
    groups = [g for sentence in sentences if sentence for g in split_even(sentence)]
    subs = []
    for i, g in enumerate(groups):
        limit = groups[i + 1][0]["s"] if i + 1 < len(groups) else g[-1]["e"] + 2 * HOLD
        subs.append({"s": g[0]["s"], "e": round(min(limit, g[-1]["e"] + HOLD), 2), "words": [{"w": w["w"], "s": w["s"]} for w in g]})
    return subs


def main(script: str, words: str, content: str, output: str) -> None:
    aligned = align(script_words(Path(script).read_text()), spoken_words(json.loads(Path(words).read_text())))
    pub = {**json.loads(Path(content).read_text()), "subs": group(aligned)}
    Path(output).write_text(json.dumps(pub, ensure_ascii=False, indent=1))
    print(" | ".join(" ".join(w["w"] for w in s["words"]) + f" [{s['s']}]" for s in pub["subs"]))


if __name__ == "__main__":
    main(*sys.argv[1:5])
