"""Voix off d'un Reel : une piste par scène (voix Google FR, accélérée x1.12), puis
met à jour la durée de chaque scène dans reel.json. Usage : python3 voix.py <dossier>"""
import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

TTS = "https://translate.googleapis.com/translate_tts?"


def speak(text, dest):
    clean = text.replace("«", "").replace("»", "").replace("…", "...")
    parts = [p.strip() for p in re.split(r"(?<=[.:!?])\s+", clean) if p.strip()]
    tmp = []
    for i, p in enumerate(parts):
        q = urllib.parse.urlencode({"ie": "UTF-8", "client": "gtx", "tl": "fr", "q": p})
        f = dest.parent / f"_tmp{i}.mp3"
        f.write_bytes(urllib.request.urlopen(TTS + q, timeout=30).read())
        tmp.append(f)
    inputs = sum([["-i", str(f)] for f in tmp], [])
    n = len(tmp)
    filt = "".join(f"[{i}]apad=pad_dur=0.12[a{i}];" for i in range(n)) + "".join(f"[a{i}]" for i in range(n))
    filt += f"concat=n={n}:v=0:a=1,atempo=1.12,silenceremove=start_periods=1:start_threshold=-45dB[o]"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *inputs, "-filter_complex", filt, "-map", "[o]", "-ar", "44100", str(dest)], check=True)
    for f in tmp:
        f.unlink()
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dest)], capture_output=True, text=True, check=True)
    return float(out.stdout)


def main():
    d = Path(sys.argv[1])
    reel = json.loads((d / "reel.json").read_text())
    (d / "voix").mkdir(exist_ok=True)
    for i, s in enumerate(reel["scenes"], 1):
        dur = speak(s.get("say", s["voice"]), d / "voix" / f"scene-{i}.mp3")
        s["dur"] = round(dur + 0.45, 2)
    (d / "reel.json").write_text(json.dumps(reel, ensure_ascii=False, indent=1))
    print(d.name, [s["dur"] for s in reel["scenes"]], round(sum(s["dur"] for s in reel["scenes"]), 1), "s")


if __name__ == "__main__":
    main()
