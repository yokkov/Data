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


def music(total):
    bpm = 80
    beat = 60 / bpm
    bar = beat * 4
    # Am  F  C  G (doux, un peu mystérieux)
    chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
    arps = [[69, 72, 76, 72], [65, 69, 72, 69], [64, 67, 72, 67], [67, 71, 74, 71]]
    out = np.zeros(int((total + 2) * SR))
    n_bars = int(total / bar) + 2
    for b in range(n_bars):
        start = b * bar
        k = b % 4
        add(out, pad([note_hz(m) for m in chords[k]], bar + 0.6) * 0.32, start)
        add(out, np.sin(2 * np.pi * note_hz(chords[k][0] - 12) * t_axis(bar)) * env(int(bar * SR), 0.05, 0.3) * 0.22, start)
        for i in range(8):
            add(out, pluck(note_hz(arps[k][i % 4])) * 0.10, start + i * beat / 2)
        if b >= 1:  # rythme lo-fi après la première mesure
            for i in range(4):
                if i % 2 == 0:
                    add(out, kick() * 0.45, start + i * beat)
                add(out, hat(), start + i * beat + beat / 2)
    out = lowpass(out, 5000)
    return out[: int(total * SR)]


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
    mus = music(total)
    mus /= np.abs(mus).max() + 1e-9
    mix = mus * 0.16 * env(n, 0.3, 1.2) + fx * 0.55 + voice * 0.95
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    out = d / "sortie"
    out.mkdir(exist_ok=True)
    pcm = (np.stack([mix, mix], axis=1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", str(out / "audio.wav")], input=pcm, check=True)


if __name__ == "__main__":
    main()
