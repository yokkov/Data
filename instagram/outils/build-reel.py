"""Builds one Reel (1080x1920, 30 fps, male voice-over) from <dir>/script.json.

Expected in <dir>:
  script.json          scenes[]: {id, image, voix, kicker?}; "fichier": output name (without .mp4)
  <image paths>        relative to <dir> (e.g. img/1.jpg or ../../logo/...)
  voix/<id>.mp3        one voice-over clip per scene (Gemini TTS, Charon voice)
  voix/<id>.json       optional ElevenLabs timestamps ("alignment" with characters and start times);
                       without it (or when the scene has its own "sous_titres"), word times are
                       estimated from the clip's speech and silences
  build/layers/        from render-layers.js (run it first): one caption PNG per spoken word

The end card (logo, handle and the shared "Abonne-toi" voice clip) is added automatically.
Each scene lasts as long as its narration (sped up slightly); scenes are joined with cross-fades.
Captions follow the voice word by word (karaoke).

Usage: python3 build-reel.py ../reels/2026-12-05-exemple
"""
import json
import subprocess
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ACCOUNTS = json.loads((TOOLS / "comptes.json").read_text(encoding="utf-8"))
WIDTH, HEIGHT, FPS = 1080, 1920, 30
LOGO_SIZE, LOGO_TOP = 640, 380
ZOOM_END = 1.10
CROSSFADE = 0.4
VOICE_SPEED = 1.05  # Gemini voices are already lively
VOICE_LEAD_IN = 0.15
FIRST_VOICE_LEAD_IN = 0.1  # the first clip starts a little earlier (see join)
SILENCE_DB, SILENCE_MIN = -35, 0.12  # what counts as a pause in the narration
SCENE_PADDING = 0.45
END_HOLD = 1.2
END_ID = "fin"


def run(cmd):
    result = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if result.returncode != 0:
        sys.exit(f"command failed: {' '.join(cmd[:4])}...\n{result.stderr[-2000:]}")


def duration_of(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        check=True, capture_output=True, text=True,
    )
    return float(out.stdout.strip())


def load_scenes(folder):
    """Returns [(id, image, voice clip)] including the end card, checking every file exists."""
    script = json.loads((folder / "script.json").read_text(encoding="utf-8"))
    account = account_of(script)
    scenes = [(s["id"], folder / s["image"], folder / "voix" / f"{s['id']}.mp3") for s in script["scenes"]]
    scenes.append((END_ID, TOOLS / account["logo"], TOOLS / account["voix_fin"]))
    missing = [str(p) for _, image, voice in scenes for p in (image, voice) if not p.exists()]
    layers = folder / "build" / "layers"
    needed = [layers / "gradient.png", layers / f"{END_ID}.png"]
    needed += [layers / f"{i}.json" for i, _, _ in scenes if i != END_ID]
    missing += [str(p) for p in needed if not p.exists()]
    if missing:
        sys.exit("missing files:\n  " + "\n  ".join(missing))
    return script.get("fichier", folder.name), scenes, account


def account_of(script):
    """Branding of the account the Reel is for (comptes.json, "psycho" by default)."""
    name = script.get("compte", "psycho")
    if name not in ACCOUNTS:
        sys.exit(f'unknown "compte": {name}')
    return ACCOUNTS[name]


def speed_up(clip, out):
    run(["ffmpeg", "-y", "-i", str(clip), "-af", f"atempo={VOICE_SPEED}", "-ar", "44100", "-ac", "2", str(out)])
    return out


def speech_segments(clip):
    """Returns [(start, end)] of the stretches of the clip that are not silence."""
    total = duration_of(clip)
    log = subprocess.run(
        ["ffmpeg", "-i", str(clip), "-af", f"silencedetect=noise={SILENCE_DB}dB:d={SILENCE_MIN}", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    silences, start = [], None
    for line in log.splitlines():
        if "silence_start:" in line:
            start = float(line.split("silence_start:")[1].split()[0])
        elif "silence_end:" in line and start is not None:
            silences.append((max(start, 0.0), float(line.split("silence_end:")[1].split()[0])))
            start = None
    if start is not None:
        silences.append((start, total))
    segments, cursor = [], 0.0
    for a, b in silences:
        if a > cursor:
            segments.append((cursor, a))
        cursor = max(cursor, b)
    if cursor < total:
        segments.append((cursor, total))
    return segments or [(0.0, total)]


def estimated_word_starts(words, clip):
    """Spreads the words over the speech, in proportion to their length, skipping the silences."""
    weights = [max(len(w.strip(".,;:!?…«»\"'")), 2) + (4 if w[-1] in ".?!:…" else 2 if w[-1] in ",;" else 0)
               for w in words]
    segments = speech_segments(clip)
    speech = sum(b - a for a, b in segments)
    starts, done = [], 0.0
    for weight in weights:
        target = speech * done / sum(weights)
        for a, b in segments:
            if target <= b - a:
                starts.append(a + target)
                break
            target -= b - a
        else:
            starts.append(segments[-1][1])
        done += weight
    return starts


def aligned_word_starts(words, alignment):
    """Word start times from ElevenLabs character timestamps, scaled to the sped-up clip."""
    chars, times = alignment["characters"], alignment["character_start_times_seconds"]
    starts, i = [], 0
    for word in words:
        while i < len(chars) and chars[i].isspace():
            i += 1
        starts.append(times[min(i, len(times) - 1)] / VOICE_SPEED)
        i += len(word)
    return starts


def caption_track(folder, layer_id, clip, lead_in, duration, work):
    """Writes an ffconcat list showing each word's caption PNG from the moment it is spoken."""
    layers = folder / "build" / "layers"
    words = json.loads((layers / f"{layer_id}.json").read_text(encoding="utf-8"))
    timestamps = folder / "voix" / f"{layer_id}.json"
    texts = [w["word"] for w in words]
    script = json.loads((folder / "script.json").read_text(encoding="utf-8"))
    custom_captions = any(sc["id"] == layer_id and sc.get("sous_titres") for sc in script["scenes"])
    if timestamps.exists() and not custom_captions:
        data = json.loads(timestamps.read_text(encoding="utf-8"))
        starts = aligned_word_starts(texts, data.get("alignment", data))
    else:
        starts = estimated_word_starts(texts, clip)
    starts = [0.0] + [lead_in + t for t in starts[1:]]
    ends = starts[1:] + [duration]
    lines = ["ffconcat version 1.0"]
    for word, start, end in zip(words, starts, ends):
        lines += [f"file '{(layers / word['file']).as_posix()}'", f"duration {max(end - start, 1 / FPS):.3f}"]
    lines.append(f"file '{(layers / words[-1]['file']).as_posix()}'")
    track = work / f"{layer_id}-captions.txt"
    track.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return track


def ken_burns(frames, width, height):
    """Centre crop to the target ratio, upscaled first so the zoom stays smooth."""
    return (
        f"crop='min(iw,ih*{width}/{height})':'min(ih,iw*{height}/{width})',scale={width * 2}:{height * 2},"
        f"zoompan=z='1+({ZOOM_END}-1)*on/{frames}':"
        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={width}x{height}:fps={FPS}"
    )


def build_scene(index, layer_id, image, duration, layers, work, account, captions=None):
    is_end = layer_id == END_ID
    # Scenes: full-screen photo ("Choc" style). End card: logo centred on its own backdrop.
    w, h, left, top, canvas = (
        (LOGO_SIZE, LOGO_SIZE, (WIDTH - LOGO_SIZE) // 2, LOGO_TOP, account["fond_logo"]) if is_end
        else (WIDTH, HEIGHT, 0, 0, account["fond"])
    )
    frames = round(duration * FPS)
    out = work / f"{index:02d}-{layer_id}.mp4"
    text_input = (["-f", "concat", "-safe", "0", "-i", str(captions)] if captions
                  else ["-loop", "1", "-t", str(duration), "-i", str(layers / f"{layer_id}.png")])
    inputs = [
        "-f", "lavfi", "-i", f"color=c={canvas}:s={WIDTH}x{HEIGHT}:r={FPS}:d={duration}",
        "-i", str(image),
        *text_input,
    ]
    filters = [f"[1:v]{ken_burns(frames, w, h)}[img]", f"[0:v][img]overlay={left}:{top}[base]"]
    base = "base"
    if not is_end:
        inputs += ["-loop", "1", "-t", str(duration), "-i", str(layers / "gradient.png")]
        filters.append("[base][3:v]overlay[shaded]")
        base = "shaded"
    filters += [f"[2:v]fps={FPS},format=rgba[txt]", f"[{base}][txt]overlay=eof_action=repeat,format=yuv420p[v]"]
    run([
        "ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[v]",
        "-frames:v", str(frames), "-c:v", "libx264", "-preset", "slow", "-crf", "18", str(out),
    ])
    return out


def join(videos, durations, voice_clips, output):
    starts, t = [], 0.0
    for d in durations:
        starts.append(t)
        t += d - CROSSFADE
    total = t + CROSSFADE

    inputs, filters = [], []
    for video in videos:
        inputs += ["-i", str(video)]
    previous, offset = "0:v", 0.0
    for i in range(1, len(videos)):
        offset += durations[i - 1] - CROSSFADE
        filters.append(f"[{previous}][{i}:v]xfade=transition=fade:duration={CROSSFADE}:offset={offset:.3f}[x{i}]")
        previous = f"x{i}"

    labels = []
    for i, clip in enumerate(voice_clips):
        n = len(videos) + i
        inputs += ["-i", str(clip)]
        delay = round((starts[i] + (FIRST_VOICE_LEAD_IN if i == 0 else VOICE_LEAD_IN)) * 1000)
        filters.append(f"[{n}:a]adelay={delay}|{delay}[a{i}]")
        labels.append(f"[a{i}]")
    filters.append(
        f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0,"
        f"apad,atrim=0:{total:.3f},loudnorm=I=-16:TP=-1.5:LRA=11[aout]"
    )
    run([
        "ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters),
        "-map", f"[{previous}]", "-map", "[aout]",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-t", f"{total:.3f}",
        "-movflags", "+faststart", str(output),
    ])
    return total


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = Path(sys.argv[1]).resolve()
    name, scenes, account = load_scenes(folder)
    work = folder / "build" / "work"
    work.mkdir(parents=True, exist_ok=True)
    layers = folder / "build" / "layers"

    clips = [speed_up(voice, work / f"{sid}.wav") for sid, _, voice in scenes]
    durations = [duration_of(c) + VOICE_LEAD_IN + SCENE_PADDING for c in clips]
    durations[-1] += END_HOLD
    videos = []
    for i, ((sid, image, _), clip, d) in enumerate(zip(scenes, clips, durations), start=1):
        d = round(d, 3)
        captions = None
        if sid != END_ID:
            lead_in = FIRST_VOICE_LEAD_IN if i == 1 else VOICE_LEAD_IN
            captions = caption_track(folder, sid, clip, lead_in, d, work)
        videos.append(build_scene(i, sid, image, d, layers, work, account, captions))
    output = folder / f"{name}.mp4"
    total = join(videos, durations, clips, output)
    print(f"{output}: {total:.1f} s")


if __name__ == "__main__":
    main()
