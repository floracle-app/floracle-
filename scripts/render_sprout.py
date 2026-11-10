"""Render Sprout's sprouting animation to two videos the app plays (like the wallpaper):

    assets/sprout/sprout_grow.mp4   the 4.2 s sprouting, played once
    assets/sprout/sprout_idle.mp4   a seamless 4.8 s idle loop (sway, blinks, sparkles)

The last frame of sprout_grow is the first frame of sprout_idle, so the switch is invisible.

Run from the project root (needs Pillow, numpy and imageio-ffmpeg; laptop only, not an app
dependency):
    python scripts/render_sprout.py

It stacks the artist's layers from assets/sprout/grow/layers in the draw order and timeline
of animation_params.json. Nothing is redrawn or recoloured. The background is the app's
D.bg token, read from src/Components/dashTheme.ts so the video sits seamlessly on the screen.
Turn the bend or the extra polish off with USE_BEND / USE_FEEL below, then re-run.
"""

import json
import math
import random
import re
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
GROW = ROOT / "assets/sprout/grow"
OUT = ROOT / "assets/sprout"

P = json.loads((GROW / "animation_params.json").read_text())
TL = P["timeline_seconds"]

# ── Switches ─────────────────────────────────────────────────────────────────
USE_BEND = True  # seedling hook: mound + crack, emerge bent over, unbend (see bend_pose)
USE_FEEL = True  # anticipation dip, follow-through swing, crumb gravity (see feel_*)
# pot_back.png carries a near-invisible ghost of Sprout above the pot (alpha ≤ 33 of 255,
# probably left over from export). On the dark background it shows as grey smudges, so the
# render leaves out faint pixels above the rim. The PNG itself is not changed.
HIDE_POT_GHOST = True

# ── Output ───────────────────────────────────────────────────────────────────
FPS = 60
RS = 0.75  # render scale: canvas px → video px
# The video shows canvas x from X0 to X0 + SPAN, centred on the pot, so the bent-over
# leaves never leave the frame. The app stretches the video to the screen's full width.
X0 = -264
SPAN = 1464
FW = round(SPAN * RS)  # 1098
CW, CH = P["layerSize"]
# Headroom above the canvas: Sprout overshoots past its full size while growing.
Y0 = -130
FH = round((CH - Y0) * RS)  # 1010
SS = 2  # supersampling for particles, so small crumbs have smooth edges


def token(name):
    """A colour token from dashTheme.ts, e.g. token('bg') -> (21, 23, 26)."""
    src = (ROOT / "src/Components/dashTheme.ts").read_text()
    m = re.search(rf'^\s*{name}: "#([0-9A-Fa-f]{{6}})"', src, re.M)
    h = m.group(1)
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


BG = token("bg")
SPARKLE = [token("gold"), token("ink")]

# ── Timeline (from animation_params.json) ────────────────────────────────────
RUMBLE_FROM, RUMBLE_TO = TL["rumble"]
BREAK = TL["break_through"]
GROW_END = TL["grow"][1]
SHAKE_FROM = TL["shake_off"][0]
EYES_CLOSED_UNTIL = TL["eyes_closed_until"]
EYES_OPEN_FROM = TL["eyes_open_from"]
BLINKS = TL["blinks"]
SPARKLES_FROM = TL["sparkles_from"]
SWAY_FROM = TL["idle_sway_from"]
TOTAL = TL["total"]

# Idle loop: LOOP is a whole number of sway (2.4 s) and sparkle (1.6 s) periods.
LOOP = 4.8
SWAY_PERIOD, SWAY_DEG = 2.4, 1.8
IDLE_BLINKS = [(1.2, 1.33), (3.5, 3.61)]

ROOT_X, ROOT_Y = P["root_point_px"]
G = P["growth"]
OVERSHOOT, STRETCH_Y, SQUASH_X = 1.35, 0.10, 0.07
SHAKE = P["shake_off"]
POP = P["happy_pop"]
SOIL = [hex_rgb(c) for c in P["crumbs"]["colours"]]
DUST = hex_rgb(P["dust"]["colour"])

# Measured from the layer PNGs
SOIL_Y = 790  # soil surface where Sprout comes out (bottom of the hole in front.png)
HOLE_CX = 508
POT_LEFT, POT_RIGHT = 178, 762


def clamp01(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def ease_out_cubic(p):
    return 1 - (1 - p) ** 3


def ease_out_back(p, c1):
    c3 = c1 + 1
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


# ── Bend (switch: USE_BEND) ──────────────────────────────────────────────────
# Skia isn't used, so the body can't bend smoothly; the agreed fallback rotates the whole
# body around root_point_px from -60° to 0°, with a small shift, then:
#   1. soil bulges into a mound during the rumble, then cracks
#   2. Sprout breaks through bent over (head folded down)
#   3. it rises, then unbends over 0.5 s (ease-out)
#   4. it is straight (1.65 s) before the eyes open (1.95 s)
BEND_START_DEG, BEND_SHIFT = -60.0, 30.0
# Unbends while it clears the soil (it is ~80% grown by 0.85 s), so it is never a full-size
# Sprout lying on its side. Upright by 1.25 s, well before the eyes open at 1.95 s.
UNBEND_FROM, UNBEND_FOR = 0.75, 0.5


def bend_pose(t):
    if not USE_BEND:
        return 0.0, 0.0
    u = ease_out_cubic(clamp01((t - UNBEND_FROM) / UNBEND_FOR))
    return BEND_START_DEG * (1 - u), BEND_SHIFT * (1 - u)


def mound_pose(t):
    """rise 0→1 (bulge), crack 0→1 (split), apart 0→1 (halves fall away)."""
    if not USE_BEND or t < RUMBLE_FROM:
        return 0.0, 0.0, 0.0
    rise = ease_out_cubic(clamp01((t - RUMBLE_FROM) / (BREAK - RUMBLE_FROM - 0.07)))
    crack = clamp01((t - (BREAK - 0.15)) / 0.15)
    apart = clamp01((t - BREAK) / 0.25)
    return rise, crack, apart


# ── Feel (switch: USE_FEEL) ──────────────────────────────────────────────────
def feel_anticipation(t):
    """The soil sinks a little just before the break-through: 0 → 1 → 0."""
    if not USE_FEEL:
        return 0.0
    p = (t - (BREAK - 0.12)) / 0.12
    return 0.0 if p <= 0 or p >= 1 else math.sin(math.pi * p)


def feel_follow_through(t):
    """A decaying swing as Sprout straightens. The leaves are part of the body image, so
    the whole body swings around its root; the leaves, highest up, move the most."""
    if not USE_FEEL:
        return 0.0
    d = t - (UNBEND_FROM + UNBEND_FOR * 0.6)
    return 0.0 if d <= 0 else 5 * math.sin(2 * math.pi * 1.8 * d) * math.exp(-3.5 * d)


def feel_gravity():
    """Crumbs arc and fall back. Off: they drift and fade."""
    return P["crumbs"]["gravity_px_per_s2"] if USE_FEEL else 0.0


# ── Pose ─────────────────────────────────────────────────────────────────────
def eyes_at(t):
    """0 closed, 1 half, 2 open. Blinks go half → closed → half."""
    if t < EYES_CLOSED_UNTIL:
        return 0
    if t < EYES_OPEN_FROM:
        return 1
    blinks, at = (BLINKS, t) if t < TOTAL else (IDLE_BLINKS, t - TOTAL)
    for a, b in blinks:
        if a <= at <= b:
            d = (at - a) / (b - a)
            return 1 if d < 0.25 or d > 0.75 else 0
    return 2


def mouth_at(t):
    """0 flat, 1 o, 2 smile_small, 3 smile_mid, 4 smile_full"""
    for i, key in enumerate(["mouth_o", "mouth_smile_small", "mouth_smile_mid", "mouth_smile_full"]):
        if t < TL[key][0]:
            return i
    return 4


def body_pose(t):
    p = clamp01((t - BREAK) / (GROW_END - BREAK))
    sc = G["scale_from"] + (G["scale_to"] - G["scale_from"]) * ease_out_back(p, OVERSHOOT)
    bump = math.sin(math.pi * p)
    sx, sy = sc * (1 - SQUASH_X * bump), sc * (1 + STRETCH_Y * bump)
    ty = G["rise_px_start"] * (1 - ease_out_cubic(p))
    rot, tx = bend_pose(t)
    rot += feel_follow_through(t)
    skew = 0.0
    if t >= SHAKE_FROM:
        d = t - SHAKE_FROM
        w = math.sin(2 * math.pi * SHAKE["cycles_per_s"] * d) * math.exp(-SHAKE["decay"] * d)
        rot += SHAKE["rotate_deg"] * w
        skew = SHAKE["skew_deg"] * w
    if t >= POP["at_s"]:
        e = math.exp(-POP["decay_per_s"] * (t - POP["at_s"]))
        sy *= 1 + 0.035 * e
        sx *= 1 - 0.02 * e
    if t >= SWAY_FROM:
        a = min((t - SWAY_FROM) / 0.6, 1)
        rot += SWAY_DEG * a * math.sin(2 * math.pi * (t - SWAY_FROM) / SWAY_PERIOD)
    return dict(sx=sx, sy=sy, tx=tx, ty=ty, rot=rot, skew=skew)


def rumble(t):
    if t < RUMBLE_FROM or t >= BREAK:
        return 0.0, 0.0
    a = 2.5 * ((t - RUMBLE_FROM) / (BREAK - RUMBLE_FROM)) ** 1.5
    x = a * (math.sin(2 * math.pi * 22 * t) + 0.5 * math.sin(2 * math.pi * 37 * t + 1))
    return x, a * 0.4 * math.sin(2 * math.pi * 29 * t)


# ── Particles (generated once, same every run) ───────────────────────────────
rng = random.Random(11)


def crumb_shape(r):
    """A slightly irregular 7-sided lump, as offsets for radius 1."""
    return [
        (math.cos(a) * k, math.sin(a) * k * 0.82)
        for a, k in ((2 * math.pi * i / 7 + r.uniform(-0.2, 0.2), r.uniform(0.78, 1.12)) for i in range(7))
    ]


def make_break_crumbs():
    vmin, vmax = P["crumbs"]["speed_px_per_s"]
    smin, smax = P["crumbs"]["size_px"]
    out = []
    for _ in range(P["crumbs"]["count"]):
        x0 = HOLE_CX + (rng.random() - 0.5) * 170
        side = -1 if x0 < HOLE_CX else 1  # lean away from the centre
        ang = math.radians(8 + rng.random() * 42)
        v = vmin + rng.random() * (vmax - vmin)
        out.append(dict(
            start=BREAK + rng.random() * 0.06, x0=x0, y0=SOIL_Y - 8 - rng.random() * 20,
            vx=side * v * math.sin(ang), vy=-v * math.cos(ang),
            size=smin + rng.random() * (smax - smin), color=rng.choice(SOIL),
            spin=rng.choice((-1, 1)) * (90 + rng.random() * 270),
            life=P["crumbs"]["life_s"], shape=crumb_shape(rng),
        ))
    return out


def make_shake_crumbs():
    out = []
    for _ in range(SHAKE["extra_crumbs"]):
        x0 = 400 + rng.random() * 230
        side = -1 if x0 < 515 else 1
        out.append(dict(
            start=SHAKE_FROM + rng.random() * 0.3, x0=x0, y0=560 + rng.random() * 200,
            vx=side * (220 + rng.random() * 300), vy=-(120 + rng.random() * 260),
            size=6 + rng.random() * 9, color=rng.choice(SOIL),
            spin=rng.choice((-1, 1)) * (120 + rng.random() * 240), life=0.9, shape=crumb_shape(rng),
        ))
    return out


def make_dust():
    return [dict(
        x=HOLE_CX + (rng.random() - 0.5) * 150, y=SOIL_Y - 10 - rng.random() * 25,
        r=18 + rng.random() * 12, dur=0.8 + rng.random() * 0.3, delay=rng.random() * 0.1,
        op=P["dust"]["opacity_max"] * (0.6 + 0.4 * rng.random()),
    ) for _ in range(P["dust"]["count"])]


# [x, y, size, on upper stem]: fully on the body, 14 px clear of the glasses.
CLUMPS = [
    (439, 416, 12, 1), (392, 410, 14, 1), (423, 443, 22, 1), (312, 340, 18, 1),
    (343, 371, 22, 1), (364, 400, 20, 1), (478, 450, 14, 1), (383, 384, 12, 1),
    (499, 752, 10, 0), (395, 745, 14, 0), (436, 722, 10, 0), (541, 739, 16, 0),
    (611, 743, 22, 0), (556, 710, 16, 0), (469, 720, 12, 0), (490, 724, 12, 0),
    (412, 720, 18, 0), (517, 768, 10, 0), (432, 767, 10, 0), (562, 754, 10, 0),
    (591, 710, 10, 0), (503, 735, 10, 0), (371, 766, 14, 0), (447, 751, 10, 0),
    (590, 737, 10, 0), (497, 772, 16, 0),
]


def make_clumps():
    out = []
    for x, y, size, top in CLUMPS:
        # The soil cap on the upper stem slides off as Sprout straightens; the rest once
        # Sprout is mostly out. All gone before the eyes open.
        release = (UNBEND_FROM if USE_BEND else 1.25) + rng.random() * 0.15 if top else 1.35 + rng.random() * 0.5
        dist = 70 + rng.random() * 30 if top else max(14, min(60, 792 - y))
        out.append(dict(x=x, y=y, size=size, release=release, dist=dist, color=rng.choice(SOIL), shape=crumb_shape(rng)))
    return out


BREAK_CRUMBS, SHAKE_CRUMBS, DUST_PUFFS, CLUMP_LIST = make_break_crumbs(), make_shake_crumbs(), make_dust(), make_clumps()

# Sparkles: [x, y, size, phase], clear of the body and leaves; twinkle every 1.6 s.
SPARKLES = [(110, 150, 44, 0), (470, 40, 36, 0.5), (668, 300, 48, 0.9), (70, 470, 36, 1.2), (706, 600, 40, 0.3)]


def star_points(cx, cy, size):
    # A four-point star with concave sides.
    pts = []
    for i in range(16):
        a = math.pi * 2 * i / 16 - math.pi / 2
        k = 0.5 if i % 4 == 0 else 0.13 if i % 2 == 0 else 0.16
        pts.append((cx + math.cos(a) * size * k, cy + math.sin(a) * size * k))
    return pts


# ── Drawing ──────────────────────────────────────────────────────────────────
def to_ss(x, y):
    """canvas px → supersampled overlay px"""
    return ((x - X0) * RS * SS, (y - Y0) * RS * SS)


def draw_crumb(d, c, t, layer_alpha):
    tau = t - c["start"]
    if tau < 0 or tau > c["life"]:
        return
    g = feel_gravity()
    k = 1 if g else 0.35
    x = c["x0"] + c["vx"] * tau * k
    y = c["y0"] + c["vy"] * tau * k + 0.5 * g * tau * tau
    if y > SOIL_Y and tau > 0.05 and POT_LEFT < x < POT_RIGHT:
        return  # fell back into the pot
    a = 1 - clamp01((tau - c["life"] * 0.7) / (c["life"] * 0.3))
    ang = math.radians(c["spin"] * tau)
    r = c["size"] / 2
    pts = []
    for ox, oy in c["shape"]:
        px = (ox * math.cos(ang) - oy * math.sin(ang)) * r
        py = (ox * math.sin(ang) + oy * math.cos(ang)) * r
        pts.append(to_ss(x + px, y + py))
    d.polygon(pts, fill=c["color"] + (int(255 * a * layer_alpha),))


def bezier(p0, p1, p2, p3, n=16):
    return [
        tuple((1 - s) ** 3 * p0[i] + 3 * (1 - s) ** 2 * s * p1[i] + 3 * (1 - s) * s * s * p2[i] + s ** 3 * p3[i] for i in (0, 1))
        for s in (j / n for j in range(n + 1))
    ]


CRACK = [(99, 14), (91, 24), (98, 34), (92, 44), (96, 50)]
LEFT_HALF = [(0, 50)] + bezier((0, 50), (10, 20), (50, 4), (95, 4)) + CRACK
RIGHT_HALF = bezier((95, 4), (140, 4), (180, 20), (190, 50)) + list(reversed(CRACK))


def draw_mound(overlay, t):
    rise, crack, apart = mound_pose(t)
    if not rise or apart >= 1:
        return
    dip = feel_anticipation(t)
    wobble = 1 + 0.06 * math.sin(2 * math.pi * 9 * t) if t < BREAK else 1
    scy = max(rise * wobble * (1 - 0.3 * dip), 0.001)
    scx = 1 + 0.08 * dip
    base_y = SOIL_Y - 2
    for side, half in ((-1, LEFT_HALF), (1, RIGHT_HALF)):
        gap = crack * 3 + apart * 40
        ang = math.radians(side * apart * 18)
        cx_local = 47 if side < 0 else 143
        pts = []
        for lx, ly in half:
            # mound local (190 × 50) → canvas, scaled about its bottom centre
            x = HOLE_CX + (lx - 95) * scx
            y = base_y - (50 - ly) * scy
            # the half falls away: shift, drop, tip
            hx, hy = HOLE_CX + (cx_local - 95) * scx, base_y - 25 * scy
            dx, dy = x - hx, y - hy
            x = hx + dx * math.cos(ang) - dy * math.sin(ang) + side * gap
            y = hy + dx * math.sin(ang) + dy * math.cos(ang) + apart * 12
            pts.append(to_ss(x, y))
        # Gradient fill, lighter on top, clipped to the half's shape.
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        bx0, by0, bx1, by1 = int(min(xs)), int(min(ys)), int(max(xs)) + 2, int(max(ys)) + 2
        w, h = max(bx1 - bx0, 1), max(by1 - by0, 1)
        top, bot = np.array(SOIL[4], float), np.array(SOIL[3], float)
        grad = (top + (bot - top) * np.linspace(0, 1, h)[:, None]).astype(np.uint8)
        grad = np.repeat(grad[:, None, :], w, axis=1)
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).polygon([(x - bx0, y - by0) for x, y in pts], fill=int(255 * (1 - apart)))
        piece = Image.fromarray(grad, "RGB").convert("RGBA")
        piece.putalpha(mask)
        overlay.alpha_composite(piece, (bx0, by0))
    # little crumbs riding the mound as it rumbles up
    if t < BREAK:
        d = ImageDraw.Draw(overlay)
        for i in range(6):
            xo = (i / 5 - 0.5) * 120
            size = 10 + (i % 3) * 3
            dome = 1 - (xo / 95) ** 2
            hop = abs(math.sin(2 * math.pi * (5 + i) * t)) * 6 * rise
            y = SOIL_Y - 2 - 50 * 0.92 * rise * dome - hop - size * 0.3
            x0, y0 = to_ss(HOLE_CX + xo - size / 2, y - size * 0.4)
            x1, y1 = to_ss(HOLE_CX + xo + size / 2, y + size * 0.4)
            d.ellipse((x0, y0, x1, y1), fill=SOIL[i % len(SOIL)] + (255,))


def draw_dust(d, t):
    for p in DUST_PUFFS:
        q = (t - BREAK - p["delay"]) / p["dur"]
        if q <= 0 or q >= 1:
            continue
        r = p["r"] * (1 + 1.6 * q)
        x0, y0 = to_ss(p["x"] - r, p["y"] - 30 * q - r)
        x1, y1 = to_ss(p["x"] + r, p["y"] - 30 * q + r)
        d.ellipse((x0, y0, x1, y1), fill=DUST + (int(255 * p["op"] * math.sin(math.pi * q)),))


def draw_sparkles(d, t):
    if t < SPARKLES_FROM:
        return
    for i, (x, y, size, phase) in enumerate(SPARKLES):
        ph = t - SPARKLES_FROM - phase
        w = math.sin(2 * math.pi * ph / 1.6)
        v = w ** 1.5 if w > 0 else 0
        if v < 0.02:
            continue
        ang = math.radians(ph * 40)
        pts = []
        for px, py in star_points(0, 0, size * v):
            pts.append(to_ss(x + px * math.cos(ang) - py * math.sin(ang), y + px * math.sin(ang) + py * math.cos(ang)))
        d.polygon(pts, fill=SPARKLE[i % 2] + (int(255 * v),))


def load(name):
    im = Image.open(GROW / "layers" / f"{name}.png").convert("RGBA")
    return im.resize((round(CW * RS), round(CH * RS)), Image.LANCZOS)


def hide_pot_ghost(im):
    a = np.asarray(im).copy()
    rim_top = round(650 * RS)
    above = a[:rim_top, :, 3]
    above[above <= 40] = 0
    return Image.fromarray(a, "RGBA")


POT_BACK, FRONT = load("pot_back"), load("front")
if HIDE_POT_GHOST:
    POT_BACK = hide_pot_ghost(POT_BACK)
EYES = [load(f"sprout_eyes_{k}") for k in ("closed", "half", "open")]
MOUTHS = [load(f"mouth_{k}") for k in ("flat", "o", "smile_small", "smile_mid", "smile_full")]
LW, LH = POT_BACK.size


def body_sprite(t):
    """Body + face + clinging soil, on the layer canvas (clinging soil clipped to the body)."""
    sprite = EYES[eyes_at(t)].copy()
    sprite.alpha_composite(MOUTHS[mouth_at(t)])
    active = [c for c in CLUMP_LIST if t < c["release"] + 0.55]
    if not active:
        return sprite
    soil = Image.new("RGBA", (LW * SS, LH * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(soil)
    k_ = RS * SS
    for c in active:
        k = clamp01((t - c["release"]) / 0.55)
        dy = c["dist"] * k * k
        r = c["size"] / 2 * (1 - 0.6 * k)
        a = 1 - k
        if dy > 1:  # the wet streak it leaves behind
            w = c["size"] * 0.15
            d.rectangle(((c["x"] - w) * k_, c["y"] * k_, (c["x"] + w) * k_, (c["y"] + dy) * k_), fill=c["color"] + (int(80 * a),))
        pts = [((c["x"] + ox * r) * k_, (c["y"] + dy + oy * r) * k_) for ox, oy in c["shape"]]
        d.polygon(pts, fill=c["color"] + (int(255 * a),))
    soil = soil.resize((LW, LH), Image.LANCZOS)
    # clip to Sprout's shape
    sa = np.asarray(soil).copy()
    ba = np.asarray(sprite)[:, :, 3].astype(np.uint16)
    sa[:, :, 3] = (sa[:, :, 3].astype(np.uint16) * ba // 255).astype(np.uint8)
    sprite.alpha_composite(Image.fromarray(sa, "RGBA"))
    return sprite


def place_body(frame, t):
    if t < BREAK:
        return
    b = body_pose(t)
    th, k = math.radians(b["rot"]), math.radians(b["skew"])
    rot = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]])
    skew = np.array([[1, math.tan(k)], [0, 1]])
    A = rot @ skew @ np.diag([b["sx"], b["sy"]])
    Ai = np.linalg.inv(A)
    # video px (u, v) → canvas c → source canvas p = R + A⁻¹(c − R − t) → layer px p·RS
    ox = RS * (X0 - ROOT_X - b["tx"])
    oy = RS * (Y0 - ROOT_Y - b["ty"])
    a, bb, c, d = Ai[0, 0], Ai[0, 1], Ai[1, 0], Ai[1, 1]
    coeffs = (a, bb, RS * ROOT_X + a * ox + bb * oy, c, d, RS * ROOT_Y + c * ox + d * oy)
    warped = body_sprite(t).transform((FW, FH), Image.AFFINE, coeffs, resample=Image.BICUBIC)
    w = np.asarray(warped).copy()
    w[:, :, 3] = (w[:, :, 3].astype(np.uint16) * BURIED // 255).astype(np.uint8)
    frame.alpha_composite(Image.fromarray(w, "RGBA"))


def buried_mask():
    """255 where Sprout may show, 0 where it would still be under the soil: below the soil
    surface, or below the rim outside the pot's opening (so a small, tipped-over Sprout
    never pokes out beside the pot)."""
    u = np.arange(FW)[None, :] / RS + X0
    v = np.arange(FH)[:, None] / RS + Y0
    # Soft edges (about 24 canvas px), so nothing looks sliced off.
    soil = np.clip((SOIL_Y + 5 - v) / 24, 0, 1)
    outside = (u < 230) | (u > 720)
    rim = np.where(outside, np.clip((650 - v) / 24, 0, 1), 1)
    return (np.minimum(soil, rim) * 255).astype(np.uint16) + 0 * u.astype(np.uint16)


BURIED = buried_mask()


def render(t):
    frame = Image.new("RGBA", (FW, FH), BG + (255,))
    rx, ry = rumble(t)
    pot_at = (round((0 - X0 + rx) * RS), round((0 - Y0 + ry) * RS))
    frame.alpha_composite(POT_BACK, pot_at)
    place_body(frame, t)
    # behind the pot's front: mound, dust, flying soil
    behind = Image.new("RGBA", (FW * SS, FH * SS), (0, 0, 0, 0))
    draw_mound(behind, t)
    d = ImageDraw.Draw(behind)
    draw_dust(d, t)
    for c in BREAK_CRUMBS:
        draw_crumb(d, c, t, 1)
    frame.alpha_composite(behind.resize((FW, FH), Image.LANCZOS))
    frame.alpha_composite(FRONT, pot_at)
    # in front: shaken-off crumbs and sparkles
    front = Image.new("RGBA", (FW * SS, FH * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(front)
    for c in SHAKE_CRUMBS:
        draw_crumb(d, c, t, 1)
    draw_sparkles(d, t)
    frame.alpha_composite(front.resize((FW, FH), Image.LANCZOS))
    return frame.convert("RGB")


def write(path, times):
    w = imageio_ffmpeg.write_frames(
        str(path), (FW, FH), fps=FPS, codec="libx264", macro_block_size=2,
        output_params=[
            "-crf", "20", "-preset", "slow", "-movflags", "+faststart",
            "-vf", "scale=out_color_matrix=bt709:out_range=tv",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        ],
    )
    w.send(None)
    for i, t in enumerate(times):
        w.send(np.ascontiguousarray(np.asarray(render(t))))
        if i % 60 == 0:
            print(f"  {path.name}: {i}/{len(times)} frames")
    w.close()
    print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size // 1024} KB)")


# ── Faces for the question screens ───────────────────────────────────────────
# Sprout at rest in its pot, one transparent PNG per expression, built from the eye and
# mouth layers. Small and still, so the question screens stay light.
FACES = {
    "curious": ("open", "smile_small"),  # Q1 experience
    "wondering": ("open", "o"),  # Q2 goal
    "dreamy": ("half", "smile_mid"),  # Q3 ambition
    "happy": ("open", "smile_full"),  # Q4 nudge
    "delighted": ("closed", "smile_full"),  # all set
}
FACE_SCALE = 0.4


def render_faces():
    def raw(name):
        return Image.open(GROW / "layers" / f"{name}.png").convert("RGBA")

    pot_back = raw("pot_back")
    if HIDE_POT_GHOST:
        a = np.asarray(pot_back).copy()
        above = a[:650, :, 3]
        above[above <= 40] = 0
        pot_back = Image.fromarray(a, "RGBA")
    front = raw("front")
    # Crop to Sprout and pot together.
    union = np.maximum(np.asarray(pot_back)[:, :, 3], np.asarray(raw("sprout_eyes_open"))[:, :, 3])
    ys, xs = np.nonzero(union > 8)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    size = (round((box[2] - box[0]) * FACE_SCALE), round((box[3] - box[1]) * FACE_SCALE))
    for name, (eyes, mouth) in FACES.items():
        im = pot_back.copy()
        im.alpha_composite(raw(f"sprout_eyes_{eyes}"))
        im.alpha_composite(raw(f"mouth_{mouth}"))
        im.alpha_composite(front)
        im.crop(box).resize(size, Image.LANCZOS).save(OUT / f"sprout_face_{name}.png", optimize=True)
    # Where the mouth is, so the app can point the speech bubble's tail at it.
    my, mx = np.nonzero(np.asarray(raw("mouth_smile_full"))[:, :, 3] > 128)
    meta = {
        "size": list(size),
        "mouth": [round((mx.mean() - box[0]) / (box[2] - box[0]), 4), round((my.mean() - box[1]) / (box[3] - box[1]), 4)],
    }
    (OUT / "sprout_faces.json").write_text(json.dumps(meta, indent=1) + "\n")
    print(f"wrote {len(FACES)} faces + sprout_faces.json: {meta}")


if __name__ == "__main__":
    import sys

    if "--faces" in sys.argv:  # just the question-screen faces, no videos
        render_faces()
        raise SystemExit
    render_faces()
    n_grow = round(TOTAL * FPS)
    n_loop = round(LOOP * FPS)
    # grow ends exactly on t = TOTAL; the loop starts there and stops one frame short of
    # TOTAL + LOOP (which looks the same as TOTAL), so it repeats without a hitch.
    write(OUT / "sprout_grow.mp4", [i / FPS for i in range(n_grow + 1)])
    write(OUT / "sprout_idle.mp4", [TOTAL + i / FPS for i in range(n_loop)])
    render(TOTAL).save(OUT / "sprout_still.png")
    print(f"wrote assets/sprout/sprout_still.png (for Reduce Motion)")
