"""Make looping animated WebP versions of the Sprout sticker poses.

Each loop is generated from the still pose (no new drawing): Sprout breathes (stretches up a
little, then settles) and sways gently from side to side, pivoting on the bottom of its pot so
the pot stays planted. The canvas is a little wider and taller than the still, so the sway is
never cut off; the bottom edge and horizontal centre line up with the still's.

Run from the project root:
    python scripts/make_sprout_webp.py                    (all poses)
    python scripts/make_sprout_webp.py neutral rain       (poses whose file name contains one of these)

Only the poses the walkthrough uses are checked in (about 300 KB each). After adding one, put its
printed size into ANIMATED in src/Components/sprout/SproutImage.tsx.

Writes assets/sprout/sprout_poses_animated/<same name>.webp. Needs Pillow (pip install pillow).
"""
import glob
import math
import os
import sys

from PIL import Image

SRC = "assets/sprout/sprout_poses"
OUT = "assets/sprout/sprout_poses_animated"

HEIGHT = 300  # px; Sprout is shown at most ~96 pt (288 px on a 3x screen)
FRAMES = 30  # 30 frames x 53 ms = one 1.6 s loop at ~19 fps (smooth enough for a slow sway)
FRAME_MS = 53
SWAY_DEG = 1.8  # how far Sprout leans each way
STRETCH = 0.03  # how much taller Sprout gets at the top of a breath
SQUEEZE = 0.012  # how much narrower at the same moment
PAD_X = 0.08  # extra canvas on each side, as a share of the still's width
PAD_TOP = 0.06  # extra canvas on top, as a share of the still's height


def frame(src: Image.Image, t: float, canvas: tuple[int, int], base: tuple[float, float]) -> Image.Image:
    """One frame at time t (0..1 through the loop)."""
    phase = 2 * math.pi * t
    breath = 0.5 - 0.5 * math.cos(2 * phase)  # two breaths per sway, 0..1
    sx = 1 - SQUEEZE * breath
    sy = 1 + STRETCH * breath
    a = math.radians(SWAY_DEG * math.sin(phase))

    # Map each output pixel back to the source (Pillow's affine is output -> input).
    # Output = pivot + R(a) * S * (input - srcPivot). Pivot: bottom centre of the pot.
    bx, by = base  # pivot on the canvas
    w, h = src.size
    px, py = w / 2, h  # pivot on the source
    cos_a, sin_a = math.cos(a), math.sin(a)
    # inverse of R*S: S^-1 * R^-1
    ia = cos_a / sx
    ib = sin_a / sx
    id_ = -sin_a / sy
    ie = cos_a / sy
    c = px - (ia * bx + ib * by)
    f = py - (id_ * bx + ie * by)
    # Resample premultiplied, so the see-through edges don't get dark fringes.
    out = src.convert("RGBa").transform(canvas, Image.AFFINE, (ia, ib, c, id_, ie, f), resample=Image.BICUBIC)
    return out.convert("RGBA")


def make(path: str) -> str:
    src = Image.open(path).convert("RGBA")
    scale = HEIGHT / src.size[1]
    src = src.resize((round(src.size[0] * scale), HEIGHT), Image.LANCZOS)
    w, h = src.size
    pad_x = round(w * PAD_X)
    pad_top = round(h * PAD_TOP)
    canvas = (w + 2 * pad_x, h + pad_top)
    base = (canvas[0] / 2, canvas[1])
    frames = [frame(src, i / FRAMES, canvas, base) for i in range(FRAMES)]
    os.makedirs(OUT, exist_ok=True)
    dest = os.path.join(OUT, os.path.splitext(os.path.basename(path))[0] + ".webp")
    frames[0].save(
        dest,
        save_all=True,
        append_images=frames[1:],
        duration=FRAME_MS,
        loop=0,
        lossless=False,
        quality=75,
        alpha_quality=80,
        method=6,
    )
    return dest


if __name__ == "__main__":
    want = sys.argv[1:] or [""]
    for p in sorted(glob.glob(os.path.join(SRC, "*.png"))):
        if any(x in os.path.basename(p) for x in want):
            d = make(p)
            im = Image.open(d)
            print(f"{d}  {im.size[0]}x{im.size[1]}  {im.n_frames} frames  {os.path.getsize(d) // 1024} KB")
