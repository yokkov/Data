"""Bande son d'un Reel : musique originale + bruitages (décrits dans reel.json) + voix off.
Aucun bruitage sur les transitions entre scènes.
Usage : python3 audio.py <dossier>  ->  <dossier>/sortie/audio.wav
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 44100
RNG = np.random.default_rng(7)


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def env(n, attack=0.01, release=0.2):
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    if a:
        e[:a] = np.linspace(0, 1, a)
    if r:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def lowpass(x, cutoff):
    alpha = 1 - np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def note_hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# ---------- musique ----------
def pad(freqs, dur):
    t = t_axis(dur)
    sig = sum(np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.004 * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t) for f in freqs)
    return sig / len(freqs) * env(len(t), 0.6, 0.8)


def pluck(f, dur=0.6):
    t = t_axis(dur)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 3 * f * t)) * np.exp(-t * 7)


def kick():
    t = t_axis(0.35)
    f = 110 * np.exp(-t * 18) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def hat():
    t = t_axis(0.06)
    return RNG.standard_normal(len(t)) * np.exp(-t * 70) * 0.25


def bell(f, dur=1.2):
    t = t_axis(dur)
    return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 6)) * np.exp(-t * 3)


def marimba(f, dur=0.5):
    t = t_axis(dur)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 30)) * np.exp(-t * 10)


def epiano(f, dur=0.9):
    t = t_axis(dur)
    trem = 1 + 0.15 * np.sin(2 * np.pi * 5 * t)
    return (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 4) * trem


def musicbox(f, dur=1.0):
    return bell(f * 2, dur) * 0.7


def snare():
    t = t_axis(0.18)
    return lowpass(RNG.standard_normal(len(t)), 3500) * np.exp(-t * 22) * 0.35


def crackle(n):
    out = np.zeros(n)
    idx = RNG.integers(0, n, size=n // 2500)
    out[idx] = RNG.uniform(-0.25, 0.25, size=len(idx))
    return lowpass(out, 3000) + lowpass(RNG.standard_normal(n), 400) * 0.01


def piano(f, dur=2.6):
    t = t_axis(dur)
    sig = np.zeros_like(t)
    for n in range(1, 9):
        fn = n * f * np.sqrt(1 + 0.0004 * n * n)
        sig += np.sin(2 * np.pi * fn * t) * (1 / n ** 1.3) * np.exp(-t * (0.9 + 0.55 * n))
    att = np.minimum(1, t / 0.004)
    return sig * att * 0.8


_GTR = {}


def guitar(f, dur=2.4, bright=0.5):
    """Corde pincée (Karplus-Strong) : son de guitare acoustique."""
    key = (round(f, 2), dur, bright)
    if key in _GTR:
        return _GTR[key]
    n, N = int(dur * SR), max(2, int(round(SR / f)))
    y = np.zeros(n + N)
    y[:N] = lowpass(lowpass(RNG.uniform(-1, 1, N), 700 + 2200 * bright), 2500)
    y[:N] -= y[:N].mean()
    decay = 0.996 if f < 200 else 0.994
    for k in range(N, n + N, N):
        prev = y[k - N:k]
        j = min(N, n + N - k)
        y[k:k + j] = decay * 0.5 * (prev[:j] + np.concatenate([prev[1:], prev[-1:]])[:j])
    out = y[N:] * np.minimum(1, np.arange(n) / 30) + 0.25 * y[:n] * np.exp(-np.arange(n) / SR * 3)
    out = out - lowpass(out, 50)
    _GTR[key] = out * env(n, 0, 0.3)
    return _GTR[key]


def guitar_bar(out, ch, start, beat, v):
    """Une mesure de guitare : arpège (picking) ou rythmique douce (strum)."""
    bass = [ch[0] - 12, ch[0] - 12 + 7]
    strings = [ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12]
    if v["gstyle"] == "pick":
        for i, si in enumerate(v["pat"]):
            at = start + i * beat / 2
            if i % 4 == 0:
                add(out, guitar(note_hz(bass[(i // 4) % 2]), 2.4, 0.35) * 0.55, at)
            add(out, guitar(note_hz(strings[si % len(strings)]), 1.8, 0.55) * 0.32, at)
        return
    # strum : bas / bas-haut / haut-bas-haut, cordes décalées de quelques ms
    add(out, guitar(note_hz(bass[0]), 2.4, 0.35) * 0.5, start)
    for at_b, down, vel in v["pat"]:
        order = strings if down else strings[::-1]
        for j, m in enumerate(order):
            add(out, guitar(note_hz(m), 1.4, 0.45 if down else 0.6) * 0.18 * vel, start + at_b * beat + j * 0.014)


LEADS = {"piano": piano, "pluck": pluck, "bell": bell, "marimba": marimba, "epiano": epiano, "musicbox": musicbox}

# Une ambiance par Reel : même style (doux, lo-fi), mais accords, tempo et instrument différents.
VARIANTS = [
    {"bpm": 80, "chords": [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], "lead": "pluck", "pat": [0, 1, 2, 1], "kick": [0, 2], "hats": 2},
    {"bpm": 72, "chords": [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], "lead": "bell", "pat": [2, 1, 0, 1], "step": 1, "kick": [0], "hats": 2, "crackle": True},
    {"bpm": 86, "chords": [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]], "lead": "marimba", "pat": [0, 2, 1, 2], "kick": [0, 2], "hats": 4, "snare": [1, 3]},
    {"bpm": 70, "chords": [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], "lead": "epiano", "pat": [0, 2, 3, 1], "step": 1, "kick": [0, 2], "hats": 2, "snare": [1, 3], "crackle": True},
    {"bpm": 88, "chords": [[48, 51, 55], [44, 48, 51], [51, 55, 58], [46, 50, 53]], "lead": "pluck", "pat": [0, 1, 2, 3], "kick": [0, 2], "hats": 4, "snare": [1, 3]},
    {"bpm": 76, "chords": [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]], "lead": "musicbox", "pat": [3, 2, 1, 2], "step": 1, "kick": [0], "hats": 2, "late": 2},
    {"bpm": 82, "chords": [[47, 50, 54], [43, 47, 50], [50, 54, 57], [45, 49, 52]], "lead": "marimba", "pat": [0, 1, 2, 1], "kick": [0, 2], "hats": 2, "crackle": True},
    {"bpm": 74, "chords": [[55, 58, 62], [51, 55, 58], [58, 62, 65], [53, 57, 60]], "lead": "bell", "pat": [0, 2, 1, 2], "step": 1, "kick": [0, 2], "hats": 2, "snare": [2]},
    # 8 à 14 : piano émotion (doux, mélancolique, sans batterie)
    {"bpm": 66, "chords": [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], "lead": "piano", "pat": [0, 1, 2, 1], "piano": True},
    {"bpm": 62, "chords": [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]], "lead": "piano", "pat": [0, 2, 1, 2], "piano": True},
    {"bpm": 70, "chords": [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]], "lead": "piano", "pat": [2, 1, 0, 1], "piano": True},
    {"bpm": 60, "chords": [[53, 57, 60], [55, 59, 62], [52, 55, 59], [57, 60, 64]], "lead": "piano", "pat": [0, 1, 2, 3], "piano": True},
    {"bpm": 64, "chords": [[57, 60, 64, 67], [52, 55, 59, 62], [53, 57, 60, 64], [48, 52, 55, 59]], "lead": "piano", "pat": [0, 2, 3, 1], "piano": True},
    {"bpm": 68, "chords": [[48, 51, 55], [44, 48, 51], [51, 55, 58], [46, 50, 53]], "lead": "piano", "pat": [0, 1, 2, 1], "piano": True},
    {"bpm": 58, "chords": [[53, 56, 60], [49, 53, 56], [56, 60, 63], [51, 55, 58]], "lead": "piano", "pat": [2, 0, 1, 0], "piano": True},
    # 15 à 21 : piano émotion, série 3
    {"bpm": 64, "chords": [[55, 59, 62], [52, 55, 59], [48, 52, 55], [50, 54, 57]], "lead": "piano", "pat": [0, 2, 1, 3], "piano": True},
    {"bpm": 60, "chords": [[50, 53, 57, 60], [55, 58, 62], [48, 52, 55, 59], [53, 57, 60]], "lead": "piano", "pat": [1, 2, 0, 2], "piano": True},
    {"bpm": 68, "chords": [[52, 55, 59], [57, 60, 64], [53, 57, 60], [55, 59, 62]], "lead": "piano", "pat": [0, 1, 2, 1], "piano": True},
    {"bpm": 62, "chords": [[49, 52, 56], [45, 49, 52], [52, 56, 59], [47, 51, 54]], "lead": "piano", "pat": [2, 1, 0, 1], "piano": True},
    {"bpm": 66, "chords": [[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]], "lead": "piano", "pat": [0, 2, 1, 2], "piano": True},
    {"bpm": 58, "chords": [[56, 60, 63], [53, 56, 60], [49, 53, 56], [51, 55, 58]], "lead": "piano", "pat": [0, 1, 2, 3], "piano": True},
    {"bpm": 70, "chords": [[48, 52, 55, 59], [45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53]], "lead": "piano", "pat": [3, 1, 2, 0], "piano": True},
    # 22 à 28 : piano émotion, série 4
    {"bpm": 63, "chords": [[54, 57, 61], [50, 54, 57], [57, 61, 64], [52, 56, 59]], "lead": "piano", "pat": [0, 2, 1, 2], "piano": True},
    {"bpm": 59, "chords": [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 55, 59]], "lead": "piano", "pat": [2, 1, 0, 1], "piano": True},
    {"bpm": 67, "chords": [[50, 54, 57], [52, 55, 59], [47, 50, 54], [55, 59, 62]], "lead": "piano", "pat": [0, 1, 2, 3], "piano": True},
    {"bpm": 61, "chords": [[51, 55, 58], [56, 60, 63], [53, 56, 60], [58, 62, 65]], "lead": "piano", "pat": [1, 0, 2, 0], "piano": True},
    {"bpm": 65, "chords": [[53, 57, 60, 64], [57, 60, 64], [55, 58, 62], [48, 52, 55, 58]], "lead": "piano", "pat": [3, 2, 1, 0], "piano": True},
    {"bpm": 57, "chords": [[52, 55, 59], [50, 53, 57], [48, 52, 55], [47, 50, 54]], "lead": "piano", "pat": [0, 2, 1, 3], "piano": True},
    {"bpm": 69, "chords": [[55, 59, 62], [57, 60, 64], [53, 57, 60], [50, 54, 57]], "lead": "piano", "pat": [2, 0, 1, 0], "piano": True},
]

# 29 à 56 : guitare acoustique (février, « Ton cerveau amoureux ») : 14 grilles x 2 jeux (picking, strum)
PROGS = [
    [[52, 55, 59], [48, 52, 55], [43, 47, 50], [50, 54, 57]], [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]],
    [[50, 54, 57], [47, 50, 54], [43, 47, 50], [45, 49, 52]], [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]],
    [[43, 47, 50], [50, 54, 57], [52, 55, 59], [48, 52, 55]], [[52, 56, 59], [49, 52, 56], [45, 49, 52], [47, 51, 54]],
    [[45, 49, 52], [40, 44, 47], [42, 45, 49], [38, 42, 45]], [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]],
    [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]], [[47, 50, 54], [43, 47, 50], [50, 54, 57], [45, 49, 52]],
    [[41, 45, 48], [48, 52, 55], [50, 53, 57], [46, 50, 53]], [[43, 46, 50], [39, 43, 46], [46, 50, 53], [41, 45, 48]],
    [[52, 55, 59], [45, 48, 52], [50, 54, 57], [47, 51, 54]], [[40, 44, 47], [45, 49, 52], [47, 51, 54], [44, 47, 51]],
]
PICKS = [[0, 2, 1, 3, 2, 4, 3, 2], [0, 1, 2, 1, 3, 1, 2, 1], [0, 2, 3, 2, 4, 2, 3, 2], [1, 2, 0, 3, 2, 1, 4, 2]]
STRUMS = [[(0, 1, 1.0), (1.5, 1, 0.7), (2.5, 0, 0.6), (3, 1, 0.8), (3.5, 0, 0.6)],
          [(0, 1, 1.0), (1, 1, 0.8), (2, 1, 0.9), (2.5, 0, 0.6), (3.5, 0, 0.6)],
          [(0, 1, 1.0), (2, 1, 0.9), (2.5, 0, 0.6), (3, 0, 0.5)]]
for _i, _ch in enumerate(PROGS):
    VARIANTS.append({"bpm": 72 + (_i * 5) % 18, "chords": _ch, "guitar": True, "gstyle": "pick", "pat": PICKS[_i % 4]})
for _i, _ch in enumerate(PROGS):
    VARIANTS.append({"bpm": 84 + (_i * 7) % 20, "chords": _ch, "guitar": True, "gstyle": "strum", "pat": STRUMS[_i % 3]})


def music(total, variant=0):
    v = VARIANTS[variant % len(VARIANTS)]
    beat = 60 / v["bpm"]
    bar = beat * 4
    lead = LEADS[v.get("lead", "pluck")]
    step = v.get("step", 0.5)
    out = np.zeros(int((total + 2) * SR))
    for b in range(int(total / bar) + 2):
        start = b * bar
        ch = v["chords"][b % 4]
        notes = [m + 12 for m in ch]
        if v.get("guitar"):
            add(out, pad([note_hz(m) for m in ch], bar + 0.6) * 0.05, start)
            guitar_bar(out, ch, start, beat, v)
            continue
        if v.get("piano"):
            add(out, pad([note_hz(m) for m in ch], bar + 0.6) * 0.10, start)
            add(out, piano(note_hz(ch[0] - 12), bar + 1.5) * 0.30, start)
            add(out, piano(note_hz(ch[0]), 3.0) * 0.12 + piano(note_hz(ch[1]), 3.0) * 0.12, start + 2 * beat)
            for i in range(int(4 / step)):
                add(out, piano(note_hz(notes[v["pat"][i % 4] % len(notes)])) * 0.16 * (1.0 if i % 2 == 0 else 0.75), start + i * step * beat)
            if b % 2 == 1:
                add(out, piano(note_hz(notes[-1] + 12), 3.5) * 0.09, start + 3 * beat)
            continue
        add(out, pad([note_hz(m) for m in ch], bar + 0.6) * 0.30, start)
        add(out, np.sin(2 * np.pi * note_hz(ch[0] - 12) * t_axis(bar)) * env(int(bar * SR), 0.05, 0.3) * 0.22, start)
        for i in range(int(4 / step)):
            add(out, lead(note_hz(notes[v["pat"][i % 4] % len(notes)])) * 0.11, start + i * step * beat)
        if b >= v.get("late", 1):
            for i in range(4):
                if i in v["kick"]:
                    add(out, kick() * 0.45, start + i * beat)
                if i in v.get("snare", []):
                    add(out, snare(), start + i * beat)
                for h in range(1, v["hats"], 1) if v["hats"] > 2 else [1]:
                    add(out, hat() * (0.7 if v["hats"] > 2 else 1), start + i * beat + h * beat / max(2, v["hats"]))
    out = lowpass(out, 5000)[: int(total * SR)]
    if v.get("crackle"):
        out = out / (np.abs(out).max() + 1e-9) + crackle(len(out))
    return out


# ---------- bruitages ----------
def sfx_boom():
    t = t_axis(1.2)
    f = 70 * np.exp(-t * 3) + 35
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2) * 0.9


def sfx_whoosh(dur=0.45):
    t = t_axis(dur)
    noise = RNG.standard_normal(len(t))
    shape = np.sin(np.pi * t / dur) ** 2
    return lowpass(noise * shape, 2500) * 0.6


def sfx_pop():
    t = t_axis(0.12)
    f = 900 * np.exp(-t * 25) + 300
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35) * 0.5


def sfx_tick():
    t = t_axis(0.03)
    return np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 200) * 0.25


def sfx_rumble(dur):
    t = t_axis(dur)
    noise = lowpass(RNG.standard_normal(len(t)), 120)
    return noise / (np.abs(noise).max() + 1e-9) * (t / dur) ** 1.5 * 0.7


def sfx_ding():
    t = t_axis(1.6)
    return sum(a * np.sin(2 * np.pi * f * t) for f, a in [(1318, 0.5), (2637, 0.2), (3951, 0.08)]) * np.exp(-t * 3)


def sfx_chime():
    out = np.zeros(int(1.2 * SR))
    for i, m in enumerate([76, 79, 84]):
        add(out, pluck(note_hz(m), 0.8) * 0.35, i * 0.09)
    return out


def add(buf, sig, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i]


def load_voice(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def sfx_notif():
    out = np.zeros(int(0.5 * SR))
    add(out, pluck(note_hz(84), 0.3) * 0.5, 0)
    add(out, pluck(note_hz(88), 0.3) * 0.5, 0.11)
    return out


def sfx_spin(dur=1.0):
    out = np.zeros(int(dur * SR))
    k = 0.0
    while k < dur - 0.05:
        add(out, sfx_tick() * 1.4, k)
        k += 0.07
    return out


FX = {
    "boom": lambda e: sfx_boom(), "pop": lambda e: sfx_pop(), "ding": lambda e: sfx_ding(),
    "chime": lambda e: sfx_chime(), "whoosh": lambda e: sfx_whoosh(0.5), "notif": lambda e: sfx_notif(),
    "rumble": lambda e: sfx_rumble(e.get("len", 3.0)), "spin": lambda e: sfx_spin(e.get("len", 1.0)),
}


def main():
    d = Path(sys.argv[1])
    reel = json.loads((d / "reel.json").read_text())
    scenes = reel["scenes"]
    starts = np.cumsum([0] + [s["dur"] for s in scenes])[:-1]
    total = float(sum(s["dur"] for s in scenes))
    n = int(total * SR)
    voice, fx = np.zeros(n), np.zeros(n)
    for i, (s, st) in enumerate(zip(scenes, starts), 1):
        st = float(st)
        p = d / "voix" / f"scene-{i}.mp3"
        if p.exists():
            add(voice, load_voice(p), st + 0.05)
        if i == 1:
            add(fx, sfx_boom(), st + 0.05)
        events = list(s.get("sfx", []))
        events += [{"at": e.get("at", 0), "type": e["sfx"]} for e in s.get("els", []) if e.get("sfx")]
        for ev in events:
            at = st + ev["at"] * s["dur"]
            if ev["type"] == "tick":
                k, end = at, st + ev.get("to", 0.95) * s["dur"]
                while k < end:
                    add(fx, sfx_tick(), k)
                    k += 0.18
            elif ev["type"] == "rumble":
                add(fx, sfx_rumble(max(0.5, (ev.get("to", 0.95) - ev["at"]) * s["dur"])), at)
            else:
                add(fx, FX[ev["type"]](ev), at)
    variant = reel.get("music", int(d.name[:2]) if d.name[:2].isdigit() else 0)
    mus = music(total, variant)
    mus /= np.abs(mus).max() + 1e-9
    mix = mus * 0.16 * env(n, 0.3, 1.2) + fx * 0.55 + voice * 0.95
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    out = d / "sortie"
    out.mkdir(exist_ok=True)
    pcm = (np.stack([mix, mix], axis=1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", str(out / "audio.wav")], input=pcm, check=True)


if __name__ == "__main__":
    main()
