"""Builds the Zeigarnik Reel (1080x1920, 30 fps) from images, text layers and a voice-over.

Each scene: navy canvas, square image with a slow Ken Burns zoom near the top,
a static gradient, then the scene's text layer fading in. Scenes are joined with
cross-fades. With a voice, every scene lasts as long as its narration clip
(sped up slightly), and the clips are placed on the timeline under their scene.

Run render-layers.js first.

Usage:
  python3 build-reel.py feminine     # voix/feminine/s1.mp3 ... s7.mp3
  python3 build-reel.py masculine
  python3 build-reel.py              # silent version with fixed durations
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LAYERS = ROOT / "build" / "layers"
WIDTH, HEIGHT, FPS = 1080, 1920, 30
NAVY = "0x0b1226"
LOGO_BACKGROUND = "0x040f2b"  # matches the logo's own backdrop so no square shows
IMAGE_SIZE, IMAGE_TOP = 1080, 200
LOGO_SIZE, LOGO_TOP = 640, 380
ZOOM_END = 1.10
CROSSFADE = 0.4
VOICE_SPEED = 1.12         # slightly faster narration, pitch unchanged
VOICE_LEAD_IN = 0.15       # silence before each clip within its scene
SCENE_PADDING = 0.45       # extra scene time around each clip (covers the cross-fade)
END_HOLD = 1.2             # keep the end card on screen after the last words

BRAIN = ROOT.parent / "biais-cognitifs" / "img" / "1.jpg"
MAGNIFIER = ROOT.parent / "biais-cognitifs" / "img" / "2.jpg"
LOGO = ROOT.parent / "logo" / "logo-3-cerveau-3d.jpg"

# Narration s3.mp3 covers two shots; split at the pause after "…pas finies."
# (seconds, before the speed change).
S3_SPLIT = {"feminine": 9.73, "masculine": 9.31}

# (layer id, image, audio clip id, silent duration)
SCENES = [
    ("s1", ROOT / "img" / "1-tv.jpg", "s1", 3.5),
    ("s2", ROOT / "img" / "2-cafe.jpg", "s2", 5.0),
    ("s3", BRAIN, "s3a", 4.0),
    ("s3b", MAGNIFIER, "s3b", 4.0),
    ("s4", ROOT / "img" / "3-lit.jpg", "s4", 4.0),
    ("s5", ROOT / "img" / "4-liste.jpg", "s5", 5.0),
    ("s6", ROOT / "img" / "5-stylo.jpg", "s6", 5.0),
    ("s7", LOGO, "s7", 4.0),
]


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def duration_of(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        check=True, capture_output=True, text=True,
    )
    return float(out.stdout.strip())


def prepare_voice(voice, work):
    """Speeds up each clip and splits s3 in two. Returns {clip id: path}."""
    source = ROOT / "voix" / voice
    split = S3_SPLIT[voice]
    jobs = {f"s{i}": (source / f"s{i}.mp3", []) for i in (1, 2, 4, 5, 6, 7)}
    jobs["s3a"] = (source / "s3.mp3", ["-t", str(split)])
    jobs["s3b"] = (source / "s3.mp3", ["-ss", str(split)])
    clips = {}
    for clip_id, (src, trim) in jobs.items():
        out = work / f"{clip_id}.wav"
        run(["ffmpeg", "-y", *trim, "-i", str(src), "-af", f"atempo={VOICE_SPEED}", "-ar", "44100", "-ac", "2", str(out)])
        clips[clip_id] = out
    return clips


def ken_burns(frames, size):
    """Square crop, upscaled first so the zoom stays smooth."""
    return (
        f"crop='min(iw,ih)':'min(iw,ih)',scale={size * 2}:{size * 2},"
        f"zoompan=z='1+({ZOOM_END}-1)*on/{frames}':"
        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={size}x{size}:fps={FPS}"
    )


def build_scene(index, layer_id, image, duration, work):
    is_end = layer_id == "s7"
    size, top, canvas = (LOGO_SIZE, LOGO_TOP, LOGO_BACKGROUND) if is_end else (IMAGE_SIZE, IMAGE_TOP, NAVY)
    frames = round(duration * FPS)
    out = work / f"{index:02d}-{layer_id}.mp4"
    text_fade = "null" if index == 1 else "fade=in:st=0.2:d=0.5:alpha=1"
    inputs = [
        "-f", "lavfi", "-i", f"color=c={canvas}:s={WIDTH}x{HEIGHT}:r={FPS}:d={duration}",
        "-i", str(image),
        "-loop", "1", "-t", str(duration), "-i", str(LAYERS / f"{layer_id}.png"),
    ]
    filters = [
        f"[1:v]{ken_burns(frames, size)}[img]",
        f"[0:v][img]overlay={(WIDTH - size) // 2}:{top}[base]",
    ]
    base = "base"
    if not is_end:
        inputs += ["-loop", "1", "-t", str(duration), "-i", str(LAYERS / "gradient.png")]
        filters.append("[base][3:v]overlay[shaded]")
        base = "shaded"
    filters += [f"[2:v]format=rgba,{text_fade}[txt]", f"[{base}][txt]overlay,format=yuv420p[v]"]
    run([
        "ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[v]",
        "-frames:v", str(frames), "-c:v", "libx264", "-preset", "slow", "-crf", "18", str(out),
    ])
    return out


def scene_starts(durations):
    starts, t = [], 0.0
    for d in durations:
        starts.append(t)
        t += d - CROSSFADE
    return starts, t + CROSSFADE


def join(videos, durations, voice_clips, output):
    starts, total = scene_starts(durations)
    inputs, filters = [], []
    for video in videos:
        inputs += ["-i", str(video)]
    previous, offset = "0:v", 0.0
    for i in range(1, len(videos)):
        offset += durations[i - 1] - CROSSFADE
        filters.append(f"[{previous}][{i}:v]xfade=transition=fade:duration={CROSSFADE}:offset={offset:.3f}[x{i}]")
        previous = f"x{i}"

    if voice_clips:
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
    else:
        inputs += ["-f", "lavfi", "-t", f"{total:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"]
        filters.append(f"[{len(videos)}:a]anull[aout]")

    run([
        "ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters),
        "-map", f"[{previous}]", "-map", "[aout]",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-t", f"{total:.3f}",
        "-movflags", "+faststart", str(output),
    ])
    return total


def main():
    voice = sys.argv[1] if len(sys.argv) > 1 else None
    if voice and voice not in S3_SPLIT:
        sys.exit(f"unknown voice '{voice}', expected one of {sorted(S3_SPLIT)}")
    work = ROOT / "build" / (voice or "silent")
    work.mkdir(parents=True, exist_ok=True)

    if voice:
        clips = prepare_voice(voice, work)
        voice_clips = [clips[clip_id] for _, _, clip_id, _ in SCENES]
        durations = [duration_of(c) + VOICE_LEAD_IN + SCENE_PADDING for c in voice_clips]
        durations[-1] += END_HOLD
        output = ROOT / f"reel-effet-zeigarnik-voix-{voice}.mp4"
    else:
        voice_clips = None
        durations = [silent for _, _, _, silent in SCENES]
        output = ROOT / "reel-effet-zeigarnik.mp4"

    videos = [
        build_scene(i, layer, image, round(d, 3), work)
        for i, ((layer, image, _, _), d) in enumerate(zip(SCENES, durations), start=1)
    ]
    total = join(videos, durations, voice_clips, output)
    print(f"{output.name}: {total:.1f} s")


if __name__ == "__main__":
    main()
