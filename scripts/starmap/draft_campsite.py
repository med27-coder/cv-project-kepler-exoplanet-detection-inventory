"""Concept art for the campsite landing (docs/plans/LANDING_CAMPSITE.md, LC-001): pixel-art/concepts/.

    .venv\\Scripts\\python scripts\\starmap\\draft_campsite.py

    draft_campsite.png          the still scene (what reduced motion would show)
    draft_campsite.gif          the ambient loop: the fire flickers, its light moves on the trees, stars twinkle
    draft_campsite_tiltup.gif   START EXPLORING: the camera tilts up, the sky takes over, the Kepler field appears
Original pixel art drawn in code; the sky and the tree line use the page background's palette (55-backdrop.js), so
the camp sits in the same night the game already shows.
"""

import math
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from draft_concepts import BAYER, OUT, ROOT, SKY_BANDS, Frame, hexc, noise1

W, H = 320, 180
HORIZON = 128
FIRE = (118, 162)                     # the fire's base
DOOR = (229, 150)                     # the van's open side door, where its light falls
STAR_INK = ['#ffffff', '#fff1b0', '#9fd8ff', '#ffd34d', '#ff9a3c', '#7ff0e0']
WARM = '#ff9a3c'
LAMP = '#ffd98a'


def rgb(c):
    return hexc(c) if isinstance(c, str) else c


def mix(a, b, k):
    a, b = rgb(a), rgb(b)
    return tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3))


class View:   # a crop of a taller canvas, in the shape save_gif expects
    def __init__(self, img):
        self.img, self.w, self.h = img, img.width, img.height


# ---- the explorer in a lawn chair, facing the telescope, writing by a red head torch (astronomers keep night vision)
EXPLORER = [
    '......rrrr......',
    '.....rrrrrr.....',
    '.....rrrrrrL....',
    '.....hhssss.....',
    '.....hssssss....',
    '.....hsssss.....',
    '......ssss......',
    '....cjjjjjj.....',
    '...cjjjjjjjj....',
    '...cjjjjjjjss...',
    '...cjjjjjJJnnn..',
    '...cjjjjjJJnnn..',
    '...cjjjjjjJ.....',
    '...cccppppppp...',
    '...ccccpppppppp.',
    '...cccc.....pp..',
    '...a...a....pp..',
    '...a...a....pp..',
    '..a.....a...bbb.',
    '..a.....a...bbbb',
]
EXPLORER_INK = {'r': '#c0453a', 'L': '#ff3a3a', 'h': '#3a2a20', 's': '#e8b088', 'j': '#3d6fa0', 'J': '#2a4f78',
                'n': '#f0e8d0', 'c': '#2f7a4f', 'a': '#9aa4ae', 'p': '#3a3a4a', 'b': '#2a2018'}


def pine(put, cx, base, height, width, colour, mark):
    """A pine silhouette: stacked tiers, each wider at its foot, with a ragged edge."""
    tiers = max(3, height // 9)
    for r in range(height):
        y = base - height + r
        tier = r * tiers / height
        k = tier - int(tier)
        hw = (0.35 + 0.65 * k) * (r / height) * width / 2 + 0.6
        hw += noise1(r * 3 + cx, 5) * 1.4 - 0.7
        for x in range(int(cx - hw), int(cx + hw) + 1):
            put(x, y, colour)
            mark(x, y)
    for y in range(base - 3, base + 1):   # trunk
        put(cx, y, '#1a1410')
        mark(cx, y)


def scene(t, extra=0):
    """The camp at time t (0..1 loops); extra adds sky above, for the tilt-up."""
    f = Frame(W, H + extra)
    oy = extra
    litable = {}   # pixel -> how strongly the fire reaches it (ground 1, trees less)

    def put(x, y, c):
        f.put(x, y + oy, c)

    def mark(x, y, k=1.0):
        litable[(round(x), round(y))] = k

    # sky: the page background's dithered bands; the extra height above stays the darkest band
    for y in range(H + extra):
        pos = min(1, max(0, (y - oy) / HORIZON)) * (len(SKY_BANDS) - 1)
        lo = int(pos)
        frac = pos - lo
        for x in range(W):
            k = lo + (1 if frac * 16 > BAYER[y % 4][x % 4] else 0)
            f.put(x, y, SKY_BANDS[min(k, len(SKY_BANDS) - 1)])
    for y in range(HORIZON + oy):   # a faint Milky Way across the top of the sky
        for x in range(W):
            d = abs((x - 30) * 0.33 - (y - oy + 10)) / 1.05
            if d < 16 and noise1(x * 31 + y * 7, 3) > 0.35 + d / 24:
                f.put(x, y, mix(f.img.getpixel((x, y)), '#5a6aa8', 0.35 * (1 - d / 16)))
    for k in range(260 + extra * 2):   # stars, thinning toward the horizon, twinkling
        x = int(noise1(k, 1) * W)
        y = int(noise1(k, 2) ** 1.6 * HORIZON) + oy if k < 260 else int(noise1(k, 2) * oy)
        if math.sin(t * 2 * math.pi * (1 + k % 3) + k) < -0.6:
            continue
        c = STAR_INK[k % len(STAR_INK)]
        f.put(x, y, c)
        if k % 17 == 0:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                f.put(x + dx, y + dy, c)
    bx, by = 268, 46   # Deneb, the bright blue star near the Kepler field; the telescope points at it
    f.disc(bx, by + oy, 2.2, lambda dx, dy, q: '#e8f4ff' if q < 0.5 else '#4a8fd6')
    pulse = 1 + round((math.sin(t * 2 * math.pi) + 1) / 2)
    for s in (3 + pulse, -3 - pulse):
        put(bx + s, by, '#9fd8ff')
        put(bx, by + s, '#9fd8ff')

    # the far tree line (as on the page background), then the clearing
    for row, (base, col, gap, tall) in enumerate([(HORIZON + 4, '#0f2a3f', 5, 14), (HORIZON + 7, '#0c2236', 6, 11)]):
        for j in range(-1, W // gap + 2):   # two rows of small pines, the far one paler
            cx = j * gap + round(noise1(j, 30 + row) * 3)
            pine(put, cx, base, 6 + round(noise1(j, 40 + row) * tall), 7 + round(noise1(j, 50 + row) * 4), col,
                 lambda x, y: mark(x, y, 0.35))
        for y in range(base - 2, HORIZON + 7):
            for x in range(W):
                put(x, y, col)
                mark(x, y, 0.35)
    ground = ['#123440', '#10303a', '#0e2a32', '#0c242a', '#0b1f24', '#0a1a1e']
    for y in range(HORIZON + 7, H):
        pos = (y - HORIZON - 7) / (H - HORIZON - 7) * (len(ground) - 1)
        lo = int(pos)
        for x in range(W):
            k = lo + (1 if (pos - lo) * 16 > BAYER[y % 4][x % 4] else 0)
            put(x, y, ground[min(k, len(ground) - 1)])
            mark(x, y)
    for k in range(140):   # grass tufts
        x, y = int(noise1(k, 11) * W), HORIZON + 9 + int(noise1(k, 12) * (H - HORIZON - 10))
        put(x, y, '#1a4448')
        put(x + 1, y - 1, '#1a4448')
    for cx, base, hgt, wid, col, k in [(78, 140, 40, 18, '#0c2236', 0.5), (262, 138, 46, 20, '#0c2236', 0.4),
                                       (14, 178, 150, 46, '#081626', 0.8), (36, 172, 112, 34, '#081626', 0.8),
                                       (306, 178, 140, 40, '#081626', 0.6)]:
        pine(put, cx, base, hgt, wid, col, lambda x, y, k=k: mark(x, y, k))

    # firelight: it flickers, and its centre wanders a little, so the light moves on the ground and the trees
    flick = 0.82 + 0.12 * math.sin(t * 2 * math.pi * 3) + 0.08 * noise1(int(t * 24), 6)
    fx = FIRE[0] + round(math.sin(t * 2 * math.pi * 2))
    for (x, y), k in litable.items():
        cur = f.img.getpixel((x, y + oy)) if 0 <= x < W and 0 <= y + oy < f.h else None
        if cur is None:
            continue
        d = math.hypot(x - fx, (y - FIRE[1]) * (2.2 if k == 1 else 0.9))
        glow = max(0.0, 1 - d / 95) ** 1.6 * flick * k
        dd = math.hypot(x - DOOR[0], (y - DOOR[1]) * 2.6)   # the van's warm door light, steady
        lamp = max(0.0, 1 - dd / 34) ** 1.4 * 0.8 if y >= DOOR[1] - 2 else 0
        for amount, col in ((glow, WARM), (lamp, LAMP)):
            level = int(amount * 4 + BAYER[y % 4][x % 4] / 16)
            if level:
                cur = mix(cur, col, (0.1, 0.19, 0.28, 0.36, 0.42)[min(level, 4) - 1])
        put(x, y, cur)

    # the tent, its right side lit by the fire
    for r in range(22):
        y = 129 + r
        hw = r * 0.85
        for x in range(int(60 - hw), int(60 + hw) + 1):
            lit = x > 60
            c = '#5a6a44' if lit else '#2a4a40'
            if lit and r > 10:
                c = '#7a6a3a'
            if abs(x - 60) <= max(0, r - 12) * 0.5 and r > 11:
                c = '#14201c'   # the open door
            put(x, y, c)
    for k in range(9):   # guy lines
        put(60 - 20 - k * 0.6, 150 - k * 1.3 + 9, '#4a5a5a')
        put(60 + 20 + k * 0.6, 150 - k * 1.3 + 9, '#6a6a5a')

    # the van, parked at the edge of the clearing, cab to the right, the side door open and lit
    x0, x1 = 212, 292
    put_rect = lambda xa, xb, ya, yb, c: [put(x, y, c) for y in range(ya, yb) for x in range(xa, xb)]
    for y in range(124, 150):
        for x in range(x0, x1):
            if (y < 126 and (x < x0 + 2 or x > x1 - 3)) or (y < 137 and x > x1 - 1 - (137 - y) * 0.55):
                continue   # rounded roof, sloping windscreen
            put(x, y, '#8d8778' if y < 137 else '#5f727a')
    put_rect(x0, x1 - 6, 137, 139, '#b5642f')                     # stripe
    put_rect(x0 + 4, x1 - 10, 121, 123, '#3a3a38')               # roof rack
    put_rect(x0 + 30, x0 + 44, 118, 121, '#5a4a3a')              # a box on it
    for wx0, wx1 in ((238, 254), (258, 272)):                    # side windows, warm inside
        put_rect(wx0, wx1, 128, 135, LAMP)
        put_rect(wx0, wx1, 134, 135, '#d9a24a')
    for y in range(128, 136):                                    # cab window, dark
        for x in range(276, round(x1 - 2 - (137 - y) * 0.55)):
            put(x, y, '#2a3a48')
    put_rect(220, 235, 127, 149, '#e8b25a')                      # the open sliding door
    put_rect(220, 235, 141, 143, '#a06a2a')                      # a bunk inside
    put_rect(222, 228, 133, 141, '#c98a3a')                      # a shelf of things
    put(232, 129, '#fff3b0')                                     # the lamp
    put(232, 130, '#fff3b0')
    for wx in (226, 280):                                        # wheels
        f.disc(wx, 150 + oy, 4.6, lambda dx, dy, q: '#777b80' if q < 0.35 else '#121416')

    # the telescope on its tripod, pointing at Deneb
    mx, my = 194, 145
    for lx, ly in ((178, 162), (194, 162), (187, 164)):
        for s in range(20):
            k = s / 19
            put(mx + (lx - mx) * k, my + (ly - my) * k, '#9aa4ae' if lx < mx else '#5a646e')
    ang = math.atan2(by - my, bx - mx)
    ux, uy = math.cos(ang), math.sin(ang)
    for s10 in range(-90, 200):
        s = s10 / 10
        for w10 in range(-18, 19):
            w = w10 / 10
            px, py = mx + ux * s - uy * w, my + uy * s + ux * w
            if s > 15:
                c = '#2a2f38' if abs(w) <= 2.2 else None    # dew shield
            elif abs(w) <= 1.6:
                c = '#ffe2b0' if w < -0.8 else '#e6eaef' if w < 0.6 else '#8a96a2'
            else:
                c = None
            if c:
                put(px, py, c)
    for s in range(2, 8):   # finder scope
        put(mx + ux * s - uy * 3.2, my + uy * s + ux * 3.2, '#c0c8d0')
    put(mx - ux * 8.5, my - uy * 8.5, '#1a1a1a')   # eyepiece
    put(mx - ux * 9.5, my - uy * 9.5, '#1a1a1a')

    # the explorer
    for r, row in enumerate(EXPLORER):
        for c, ch in enumerate(row):
            if ch != '.':
                put(158 + c, 144 + r, EXPLORER_INK[ch])

    # the fire: a ring of stones, crossed logs, flames, sparks
    for k in range(10):
        a = k / 10 * 2 * math.pi
        sx, sy = FIRE[0] + math.cos(a) * 9, FIRE[1] + 1 + math.sin(a) * 2.6
        put(sx, sy, '#9a7a5a' if math.cos(a) < 0.3 else '#5a5a5a')
        put(sx + 1, sy, '#6a5a4a')
    for k in range(11):
        put(FIRE[0] - 5 + k, FIRE[1] - 1 + abs(k - 5) * 0.2, '#5a3a22')
        put(FIRE[0] - 5 + k, FIRE[1] - 2 + (5 - k) * 0.3, '#3a2414')
    step = int(t * 24)
    for dx in range(-5, 6):
        hh = (10 - 1.5 * abs(dx)) * (0.7 + 0.4 * noise1(dx * 13 + step, 4))
        for y in range(int(hh)):
            q = y / max(hh, 1) + abs(dx) * 0.06
            c = '#fff3b0' if q < 0.3 and abs(dx) <= 1 else '#ffd34d' if q < 0.55 else WARM if q < 0.8 else '#e0452a'
            put(FIRE[0] + dx, FIRE[1] - 3 - y, c)
        if noise1(dx * 7 + step, 9) > 0.8:   # a loose tongue of flame
            put(FIRE[0] + dx, FIRE[1] - 5 - hh, '#e0452a')
    for k in range(5):
        p = (t * 2 + k * 0.23) % 1
        if p < 0.8:
            put(FIRE[0] + math.sin(p * 6 + k) * 3 + (k - 2) * 2, FIRE[1] - 14 - p * 40, '#ffd34d' if p < 0.4 else WARM)
    return f


def kepler_field(k):
    """The starfield the game opens on, with the Kepler field's 21 squares drawing in (k from 0 to 1)."""
    f = Frame(W, H, seed=5)
    for j in range(60):   # brighter stars over the faint ones
        f.put(int(noise1(j, 21) * W), int(noise1(j, 22) * H), STAR_INK[j % len(STAR_INK)])
    cells = [(c, r) for r in range(5) for c in range(5) if (c, r) not in ((0, 0), (4, 0), (0, 4), (4, 4))]
    shown = int(k * len(cells) + 0.5)
    for c, r in sorted(cells, key=lambda cr: abs(cr[0] - 2) + abs(cr[1] - 2))[:shown]:
        x0, y0 = 160 - 32 + c * 13, 90 - 32 + r * 13
        for s in range(12):
            for px, py in ((x0 + s, y0), (x0 + s, y0 + 11), (x0, y0 + s), (x0 + 11, y0 + s)):
                f.put(px, py, '#24507a')
    return f


def tilt_up():
    frames = []
    extra = H
    for k in range(8):   # the camp, a moment
        frames.append(View(scene(k / 12, extra).img.crop((0, extra, W, extra + H))))
    n = 22
    for k in range(n):   # the camera tilts up, slow at both ends
        e = (1 - math.cos(math.pi * (k + 1) / n)) / 2
        top = round(extra * (1 - e))
        frames.append(View(scene((8 + k) / 12, extra).img.crop((0, top, W, top + H))))
    sky = frames[-1].img
    for k in range(10):   # the sky becomes the game's starfield, dithered so it stays pixel art
        field = kepler_field(0).img
        out = Image.new('RGB', (W, H))
        for y in range(H):
            for x in range(W):
                out.putpixel((x, y), field.getpixel((x, y)) if (k + 1) / 10 * 16 > BAYER[y % 4][x % 4] else sky.getpixel((x, y)))
        frames.append(View(out))
    for k in range(12):   # the Kepler field draws in, then holds
        frames.append(View(kepler_field(min(1, (k + 1) / 8)).img))
    return frames


def save(frames, name, scale=3, ms=120):
    imgs = [fr.img.resize((fr.w * scale, fr.h * scale), Image.NEAREST) for fr in frames]
    imgs[0].save(OUT / name, save_all=True, append_images=imgs[1:], duration=ms, loop=0)
    print(f'{(OUT / name).relative_to(ROOT)}  {len(frames)} frames')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    still = scene(0)
    still.img.resize((W * 3, H * 3), Image.NEAREST).save(OUT / 'draft_campsite.png')
    print('pixel-art/concepts/draft_campsite.png')
    save([scene(k / 24) for k in range(24)], 'draft_campsite.gif', ms=110)
    save(tilt_up(), 'draft_campsite_tiltup.gif', ms=110)


if __name__ == '__main__':
    main()
