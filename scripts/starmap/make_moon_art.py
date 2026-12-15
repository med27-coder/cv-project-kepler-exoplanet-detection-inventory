"""Make the Moon's pixel art from NASA's photo of the full Moon (SSR-2a, docs/plans/SOLAR_SYSTEM_RENAISSANCE.md).

The reference is pixel-art/references/solar-system/moon.jpg (NASA GSFC, the full Moon from the Lunar Reconnaissance
Orbiter: the near side, north up; fetch_references.py). The disc is found, the darkening toward its edge evened out,
and each cell sorted into four tones by how bright it is on the photo: dark maria, maria, highlands, and the bright
young craters and their rays (Tycho, Copernicus). The result is web/src/30f-moon-art.js, a grid that SOLAR_ART.moon
(40-home.js) samples at any size, and a draft for the owner, pixel-art/concepts/draft_moon.png (the photo, then the
art at the planet profile's size, both scaled up).

    .venv/Scripts/python scripts/starmap/make_moon_art.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / 'pixel-art' / 'references' / 'solar-system' / 'moon.jpg'
OUT = ROOT / 'web' / 'src' / '30f-moon-art.js'
DRAFT = ROOT / 'pixel-art' / 'concepts' / 'draft_moon.png'
N = 64                      # grid cells across the disc
SHARES = (0.16, 0.19, 0.59)  # darkest share: dark maria; then maria; then highlands; the rest: bright craters and rays
TONES = ['#5c5a57', '#77746f', '#b3b0a9', '#e4e2dc']   # sampled from the photo's tones, a little apart for pixel art


def disc(img: np.ndarray) -> tuple[float, float, float]:
    """The Moon's centre and radius on the photo: everything brighter than the black sky."""
    ys, xs = np.nonzero(img > 30)
    return (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (xs.max() - xs.min() + ys.max() - ys.min()) / 4


def grid() -> np.ndarray:
    img = np.asarray(Image.open(REF).convert('L'), dtype=float)
    cx, cy, r = disc(img)
    small = np.asarray(Image.open(REF).convert('L').crop((cx - r, cy - r, cx + r, cy + r))
                       .resize((N, N), Image.Resampling.BOX), dtype=float)
    u = (np.arange(N) + 0.5) / N * 2 - 1
    rr = np.hypot(*np.meshgrid(u, u))
    inside = rr < 0.97
    level = np.zeros_like(small)
    rings = np.minimum((rr * 12).astype(int), 11)   # even out the darkening toward the edge (and the full Moon's
    for k in range(12):                              # bright middle), ring by ring, against each ring's highlands
        sel = inside & (rings == k)
        if sel.any():
            level[sel] = small[sel] / np.quantile(small[sel], 0.75)
    cuts = np.quantile(level[inside], np.cumsum(SHARES))
    out = np.full((N, N), -1)
    out[inside] = np.searchsorted(cuts, level[inside])
    return tidy(out)


def tidy(g: np.ndarray) -> np.ndarray:
    """Pixel art reads in shapes: a lone cell that no neighbour shares takes its neighbours' most common tone
    (bright craters keep their single cells: Tycho and Copernicus are points of light)."""
    out = g.copy()
    for y in range(1, N - 1):
        for x in range(1, N - 1):
            v = g[y, x]
            if v < 0 or v == 3:
                continue
            near = [g[y + j, x + i] for j in (-1, 0, 1) for i in (-1, 0, 1) if (i or j) and g[y + j, x + i] >= 0]
            if v not in near and near:
                out[y, x] = max(set(near), key=near.count)
    return out


def write_js(g: np.ndarray) -> None:
    rows = [''.join('.' if v < 0 else str(v) for v in row) for row in g]
    body = '\n'.join(f"  '{row}'," for row in rows)
    OUT.write_text(
        '// ---------------------------------------------------------------- the Moon\'s pixel art (generated)\n'
        '// Made by scripts/starmap/make_moon_art.py from NASA\'s photo of the full Moon (LRO; pixel-art/references/\n'
        '// solar-system/moon.jpg): 0 dark maria, 1 maria, 2 highlands, 3 bright craters and rays; . the sky. Do not edit:\n'
        '// run the script. SOLAR_ART.moon (40-home.js) samples it at any size.\n'
        f'const MOON_TONES = {TONES!r};\n'.replace('"', "'")
        + f'const MOON_GRID = [\n{body}\n];\n', encoding='utf-8', newline='\n')


def draft(g: np.ndarray) -> None:
    """The photo and the art side by side, the art at the profile's 81 pixels across, both shown 4 times larger."""
    size, scale = 81, 4
    art = Image.new('RGB', (size, size), '#070b1a')
    px = art.load()
    assert px is not None
    r = size // 2
    for y in range(size):
        for x in range(size):
            dx, dy = x - r, y - r
            if dx * dx + dy * dy > r * r + r * 0.8:
                continue
            v = g[min(N - 1, int((dy / r + 1) / 2 * N)), min(N - 1, int((dx / r + 1) / 2 * N))]
            tone = TONES[int(v) if v >= 0 else 2]   # the very edge, outside the sampled disc: highlands
            px[x, y] = tuple(int(tone[i:i + 2], 16) for i in (1, 3, 5))
    photo = Image.open(REF).convert('RGB').resize((size * scale, size * scale), Image.Resampling.LANCZOS)
    sheet = Image.new('RGB', (size * scale * 2 + 16, size * scale), '#070b1a')
    sheet.paste(photo, (0, 0))
    sheet.paste(art.resize((size * scale, size * scale), Image.Resampling.NEAREST), (size * scale + 16, 0))
    DRAFT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(DRAFT)


def main() -> None:
    g = grid()
    write_js(g)
    draft(g)
    print(f'Wrote {OUT.relative_to(ROOT).as_posix()} and {DRAFT.relative_to(ROOT).as_posix()}')


if __name__ == '__main__':
    main()
