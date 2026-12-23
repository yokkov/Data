"""Musique instrumentale dédiée à chaque Reel (ElevenLabs), sans batterie ni bruitages.

Usage : python3 musique.py <réserve de crédits> <dossier> [<dossier>...]
Ambiances dans musiques.json. La clé est injectée par le réseau. Un Reel déjà équipé est ignoré.
S'arrête avant de descendre sous la réserve : le quota est partagé avec d'autres usages.
Compter environ 280 crédits par musique ; le compteur a plusieurs minutes de retard.
"""
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

API = "https://api.elevenlabs.io/v1"
COMMON = "no drums, no percussion, no sound effects, instrumental"
MAX_TRIES = 6
MIN_BYTES = 100_000
EXTRA_S = 1


def call(path, body=None):
    for attempt in range(MAX_TRIES):
        req = urllib.request.Request(API + path, data=body, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503) or attempt == MAX_TRIES - 1:
                raise RuntimeError(f"HTTP {e.code} : {e.read()[:300]!r}") from e
            time.sleep(5 * 2 ** attempt)
    raise RuntimeError("aucune réponse")


def remaining():
    d = json.loads(call("/user/subscription"))
    return d["character_limit"] - d["character_count"]


def generate(mood, seconds):
    body = json.dumps({"prompt": f"{mood}, {COMMON}", "music_length_ms": int(seconds * 1000), "force_instrumental": True}).encode()
    audio = call("/music", body)
    if len(audio) < MIN_BYTES:
        raise RuntimeError(f"fichier audio trop petit ({len(audio)} octets)")
    return audio


def main():
    reserve, moods = int(sys.argv[1]), json.loads(Path("musiques.json").read_text())
    for d in map(Path, sys.argv[2:]):
        path = d / "reel.json"
        reel = json.loads(path.read_text())
        if reel.get("musique"):
            print(d.name, "déjà fait", flush=True)
            continue
        left = remaining()
        if left <= reserve:
            sys.exit(f"ARRET avant {d.name} : {left} crédits restants, réserve de {reserve}")
        audio = generate(moods[d.name[:2]], sum(s["dur"] for s in reel["scenes"]) + EXTRA_S)
        (d / "musique.mp3").write_bytes(audio)
        path.write_text(json.dumps({**reel, "musique": "musique.mp3", "nofx": True}, ensure_ascii=False, indent=1))
        print(d.name, "ok, crédits avant :", left, flush=True)


if __name__ == "__main__":
    main()
