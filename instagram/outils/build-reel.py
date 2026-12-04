"""Builds one Reel (1080x1920, 30 fps, male voice-over) from <dir>/script.json.

Expected in <dir>:
  script.json          scenes[]: {id, image, html, voix}; "fichier": output name (without .mp4)
  <image paths>        relative to <dir> (e.g. img/1.jpg or ../../logo/...)
  voix/<id>.mp3        one ElevenLabs clip per scene (George voice)
  build/layers/*.png   from render-layers.js (run it first)

The end card (logo, handle and the shared "Abonne-toi" voice clip) is added automatically.
Each scene lasts as long as its narration (sped up x1.12); scenes are joined with cross-fades.

Usage: python3 build-reel.py ../reels/2026-12-05-exemple
"""
import json
import subprocess
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
LOGO = TOOLS.parent / "logo" / "logo-3-cerveau-3d.jpg"
END_VOICE = TOOLS / "fin" / "voix-fin.mp3"
WIDTH, HEIGHT, FPS = 1080, 1920, 30
NAVY = "0x0b1226"
LOGO_BACKGROUND = "0x040f2b"  # matches the logo's own backdrop so no square shows
LOGO_SIZE, LOGO_TOP = 640, 380
ZOOM_END = 1.10
CROSSFADE = 0.4
VOICE_SPEED = 1.12
VOICE_LEAD_IN = 0.15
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
    scenes = [(s["id"], folder / s["image"], folder / "voix" / f"{s['id']}.mp3") for s in script["scenes"]]
    scenes.append((END_ID, LOGO, END_VOICE))
    missing = [str(p) for _, image, voice in scenes for p in (image, voice) if not p.exists()]
    missing += [str(folder / "build" / "layers" / f"{i}.png") for i, _, _ in scenes
                if not (folder / "build" / "layers" / f"{i}.png").exists()]
    if missing:
        sys.exit("missing files:\n  " + "\n  ".join(missing))
    return script.get("fichier", folder.name), scenes


def speed_up(clip, out):
    run(["ffmpeg", "-y", "-i", str(clip), "-af", f"atempo={VOICE_SPEED}", "-ar", "44100", "-ac", "2", str(out)])
    return out


def ken_burns(frames, width, height):
    """Centre crop to the target ratio, upscaled first so the zoom stays smooth."""
    return (
        f"crop='min(iw,ih*{width}/{height})':'min(ih,iw*{height}/{width})',scale={width * 2}:{height * 2},"
        f"zoompan=z='1+({ZOOM_END}-1)*on/{frames}':"
        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={width}x{height}:fps={FPS}"
    )


def build_scene(index, layer_id, image, duration, layers, work):
    is_end = layer_id == END_ID
    # Scenes: full-screen photo ("Choc" style). End card: logo centred on its own backdrop.
    w, h, left, top, canvas = (
        (LOGO_SIZE, LOGO_SIZE, (WIDTH - LOGO_SIZE) // 2, LOGO_TOP, LOGO_BACKGROUND) if is_end
        else (WIDTH, HEIGHT, 0, 0, NAVY)
    )
    frames = round(duration * FPS)
    out = work / f"{index:02d}-{layer_id}.mp4"
    text_fade = "null" if index == 1 else "fade=in:st=0.2:d=0.5:alpha=1"
    inputs = [
        "-f", "lavfi", "-i", f"color=c={canvas}:s={WIDTH}x{HEIGHT}:r={FPS}:d={duration}",
        "-i", str(image),
        "-loop", "1", "-t", str(duration), "-i", str(layers / f"{layer_id}.png"),
    ]
    filters = [f"[1:v]{ken_burns(frames, w, h)}[img]", f"[0:v][img]overlay={left}:{top}[base]"]
    base = "base"
    if not is_end:
        inputs += ["-loop", "1", "-t", str(duration), "-i", str(layers / "gradient.png")]
        filters.append("[base][3:v]overlay[shaded]")
        base = "shaded"
    filters += [f"[2:v]format=rgba,{text_fade}[txt]", f"[{base}][txt]overlay,format=yuv420p[v]"]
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
        delay = round((starts[i] + (0.1 if i == 0 else VOICE_LEAD_IN)) * 1000)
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
    name, scenes = load_scenes(folder)
    work = folder / "build" / "work"
    work.mkdir(parents=True, exist_ok=True)
    layers = folder / "build" / "layers"

    clips = [speed_up(voice, work / f"{sid}.wav") for sid, _, voice in scenes]
    durations = [duration_of(c) + VOICE_LEAD_IN + SCENE_PADDING for c in clips]
    durations[-1] += END_HOLD
    videos = [
        build_scene(i, sid, image, round(d, 3), layers, work)
        for i, ((sid, image, _), d) in enumerate(zip(scenes, durations), start=1)
    ]
    output = folder / f"{name}.mp4"
    total = join(videos, durations, clips, output)
    print(f"{output}: {total:.1f} s")


if __name__ == "__main__":
    main()
