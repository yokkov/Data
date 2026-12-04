"""Builds the Zeigarnik Reel (1080x1920, 30 fps) from images and text layers.

Each scene: navy canvas, square image with a slow Ken Burns zoom near the top,
a static gradient, then the scene's text layer fading in. Scenes are joined
with cross-fades. Run render-layers.js first.

Usage: python3 build-reel.py
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LAYERS = ROOT / "build" / "layers"
CLIPS = ROOT / "build" / "clips"
OUTPUT = ROOT / "reel-effet-zeigarnik.mp4"

WIDTH, HEIGHT, FPS = 1080, 1920, 30
NAVY = "0x0b1226"
IMAGE_SIZE = 1080
IMAGE_TOP = 200
ZOOM_END = 1.10
CROSSFADE = 0.4
LOGO_BACKGROUND = "0x040f2b"  # matches the logo's own backdrop so no square shows
LOGO = ROOT.parent / "logo" / "logo-3-cerveau-3d.jpg"
BRAIN = ROOT.parent / "biais-cognitifs" / "img" / "1.jpg"

# (layer id, image, duration in seconds, text fade-in start)
SCENES = [
    ("s1", ROOT / "img" / "1-tv.jpg", 3.5, 0.0),
    ("s2", ROOT / "img" / "2-cafe.jpg", 5.0, 0.3),
    ("s3", BRAIN, 6.5, 0.3),
    ("s4", ROOT / "img" / "3-lit.jpg", 4.0, 0.3),
    ("s5", ROOT / "img" / "4-liste.jpg", 5.0, 0.3),
    ("s6", ROOT / "img" / "5-stylo.jpg", 5.0, 0.3),
]
END_SCENE = ("s7", LOGO, 4.0, 0.4)


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def ken_burns(frames, size):
    """Square crop, upscaled first so the zoom stays smooth."""
    return (
        f"crop='min(iw,ih)':'min(iw,ih)',scale={size * 2}:{size * 2},"
        f"zoompan=z='1+({ZOOM_END}-1)*on/{frames}':"
        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={size}x{size}:fps={FPS}"
    )


def build_scene(index, layer_id, image, duration, fade_start, image_size, image_top, with_gradient, canvas=NAVY):
    frames = round(duration * FPS)
    out = CLIPS / f"{index:02d}-{layer_id}.mp4"
    text_fade = f"fade=in:st={fade_start}:d=0.5:alpha=1" if fade_start > 0 else "null"
    image_x = (WIDTH - image_size) // 2
    filters = [
        f"[1:v]{ken_burns(frames, image_size)}[img]",
        f"[0:v][img]overlay={image_x}:{image_top}[base]",
    ]
    inputs = [
        "-f", "lavfi", "-i", f"color=c={canvas}:s={WIDTH}x{HEIGHT}:r={FPS}:d={duration}",
        "-i", str(image),
        "-loop", "1", "-t", str(duration), "-i", str(LAYERS / f"{layer_id}.png"),
    ]
    if with_gradient:
        inputs += ["-loop", "1", "-t", str(duration), "-i", str(LAYERS / "gradient.png")]
        filters.append("[base][3:v]overlay[base2]")
        base = "base2"
    else:
        base = "base"
    filters += [
        f"[2:v]format=rgba,{text_fade}[txt]",
        f"[{base}][txt]overlay,format=yuv420p[v]",
    ]
    run([
        "ffmpeg", "-y", *inputs,
        "-filter_complex", ";".join(filters), "-map", "[v]",
        "-frames:v", str(frames), "-c:v", "libx264", "-preset", "slow", "-crf", "18", str(out),
    ])
    return out, duration


def join(clips):
    inputs, filters = [], []
    for clip, _ in clips:
        inputs += ["-i", str(clip)]
    offset, previous = 0.0, "0:v"
    for i in range(1, len(clips)):
        offset += clips[i - 1][1] - CROSSFADE
        label = f"x{i}"
        filters.append(f"[{previous}][{i}:v]xfade=transition=fade:duration={CROSSFADE}:offset={offset:.2f}[{label}]")
        previous = label
    total = sum(d for _, d in clips) - CROSSFADE * (len(clips) - 1)
    run([
        "ffmpeg", "-y", *inputs,
        "-f", "lavfi", "-t", f"{total:.2f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
        "-filter_complex", ";".join(filters),
        "-map", f"[{previous}]", "-map", f"{len(clips)}:a",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-shortest", "-movflags", "+faststart", str(OUTPUT),
    ])
    return total


def main():
    CLIPS.mkdir(parents=True, exist_ok=True)
    clips = [
        build_scene(i, layer, image, duration, fade, IMAGE_SIZE, IMAGE_TOP, True)
        for i, (layer, image, duration, fade) in enumerate(SCENES, start=1)
    ]
    layer, image, duration, fade = END_SCENE
    clips.append(build_scene(len(SCENES) + 1, layer, image, duration, fade, 640, 380, False, LOGO_BACKGROUND))
    total = join(clips)
    print(f"{OUTPUT.name}: {total:.1f} s")


if __name__ == "__main__":
    main()
