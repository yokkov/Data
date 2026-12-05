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


# Voix des personnages (format « Toi vs ton cerveau ») : langue Google + hauteur.
# Choix de la personne : la même voix de janvier pour tout le monde.
VOICES = {"narr": ("fr", 1.0), "toi": ("fr", 1.0), "cerveau": ("fr", 1.0)}


def speak(text, dest, who="narr"):
    lang, pitch = VOICES[who]
    clean = text.replace("«", "").replace("»", "").replace("…", "...")
    parts = [p.strip() for p in re.split(r"(?<=[.:!?])\s+", clean) if p.strip()]
    tmp = []
    for i, p in enumerate(parts):
        q = urllib.parse.urlencode({"ie": "UTF-8", "client": "gtx", "tl": lang, "q": p})
        f = dest.parent / f"_tmp{i}.mp3"
        f.write_bytes(urllib.request.urlopen(TTS + q, timeout=30).read())
        tmp.append(f)
    inputs = sum([["-i", str(f)] for f in tmp], [])
    n = len(tmp)
    filt = "".join(f"[{i}]apad=pad_dur=0.12[a{i}];" for i in range(n)) + "".join(f"[a{i}]" for i in range(n))
    shift = f"asetrate={int(24000 * pitch)},aresample=24000," if pitch != 1.0 else ""
    filt += f"concat=n={n}:v=0:a=1,{shift}atempo={1.12 / pitch:.4f},silenceremove=start_periods=1:start_threshold=-45dB[o]"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *inputs, "-filter_complex", filt, "-map", "[o]", "-ar", "44100", str(dest)], check=True)
    for f in tmp:
        f.unlink()
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dest)], capture_output=True, text=True, check=True)
    return float(out.stdout)


def dialogue(s, dest, gap=0.25):
    """Scène dialoguée : une réplique par personnage, mises bout à bout. Note le début/fin de chaque réplique."""
    parts, at, end, t = [], [], [], 0.0
    for k, (who, line, *_) in enumerate(s["lines"]):
        f = dest.parent / f"_line{k}.mp3"
        dur = speak(line, f, who)
        parts.append(f); at.append(t); end.append(t + dur); t += dur + gap
    inputs = sum([["-i", str(f)] for f in parts], [])
    n = len(parts)
    filt = "".join(f"[{i}]apad=pad_dur={gap}[a{i}];" for i in range(n)) + "".join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1[o]"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *inputs, "-filter_complex", filt, "-map", "[o]", "-ar", "44100", str(dest)], check=True)
    for f in parts:
        f.unlink()
    s["voice"] = " ".join(l[1] for l in s["lines"])
    s["_at"], s["_end"] = at, end
    return t - gap


def main():
    d = Path(sys.argv[1])
    reel = json.loads((d / "reel.json").read_text())
    (d / "voix").mkdir(exist_ok=True)
    for i, s in enumerate(reel["scenes"], 1):
        dest = d / "voix" / f"scene-{i}.mp3"
        dur = dialogue(s, dest) if s.get("lines") else speak(s.get("say", s["voice"]), dest)
        s["dur"] = round(dur + 0.45, 2)
        if s.get("lines"):
            s["line_at"] = [round(a / s["dur"], 4) for a in s.pop("_at")]
            s["line_end"] = [round(b / s["dur"], 4) for b in s.pop("_end")]
    (d / "reel.json").write_text(json.dumps(reel, ensure_ascii=False, indent=1))
    print(d.name, [s["dur"] for s in reel["scenes"]], round(sum(s["dur"] for s in reel["scenes"]), 1), "s")


if __name__ == "__main__":
    main()
