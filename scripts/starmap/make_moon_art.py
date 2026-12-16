"""Make the round moons' pixel art from NASA's photos of them (SSR-2, docs/plans/SOLAR_SYSTEM_RENAISSANCE.md).

Each reference is a NASA photo of the whole disc in pixel-art/references/ (solar-system/ for the Moon, moons/ for
the rest; fetch_references.py). The disc is found from its lit edge, the light evened out, and each cell sorted
into a few tones taken from the photo itself, so the dark and bright regions sit where they really are:

- the Moon (LRO, approved 15 Dec 2026): by brightness, ring by ring, into dark maria, maria, highlands and the
  bright young craters and rays, with tones a little apart for pixel art;
- Jupiter's four (Galileo): by colour, the photo's own colours grouped into a few (Io's yellow plains, orange and
  white deposits and black volcanic spots; Europa's ice and its brown bands), and the same for Saturn's seven,
  Uranus's five (Voyager 2 saw only their southern halves), Triton and Charon.

The result is web/src/30f-moon-art.js, a grid per moon that SOLAR_ART (40-home.js) samples at any size, and a draft
per moon for the owner, pixel-art/concepts/draft_<moon>.png (the photo, then the art at the profile's size).

    .venv/Scripts/python scripts/starmap/make_moon_art.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
REFS = ROOT / 'pixel-art' / 'references' / 'solar-system'   # the Moon's photo
MOON_REFS = ROOT / 'pixel-art' / 'references' / 'moons'      # the other moons' photos
OUT = ROOT / 'web' / 'src' / '30f-moon-art.js'
DRAFTS = ROOT / 'pixel-art' / 'concepts'
N = 64                      # grid cells across the disc
# The Moon: shares of the darkest cells (dark maria, maria, highlands; the rest bright craters and rays) and tones.
SHARES = (0.16, 0.19, 0.59)
MOON_TONES = ['#5c5a57', '#77746f', '#b3b0a9', '#e4e2dc']
# Jupiter's four: (reference, part of the photo with the disc as fractions (left, top, right, bottom), colours, the
# small spots kept even when smaller than a cell: Io's black volcanoes, the bright young craters of Ganymede and
# Callisto)
BY_COLOUR = {
    'io': ('io.jpg', (0, 0, 1, 1), 5, ('dark', 'bright')),
    'europa': ('europa.jpg', (0, 0, 0.5, 1), 4, ()),      # the natural-colour disc, on the left
    'ganymede': ('ganymede.jpg', (0, 0, 1, 1), 4, ('bright',)),
    'callisto': ('callisto.jpg', (0, 0, 1, 1), 4, ('bright',)),
    # Saturn's seven (Cassini): grey-white ice, so fewer colours; Titan is all haze
    'mimas': ('mimas.jpg', (0, 0, 1, 1), 4, ()),
    'enceladus': ('enceladus.jpg', (0, 0, 1, 1), 4, ()),
    'tethys': ('tethys.jpg', (0, 0, 1, 1), 4, ()),
    'dione': ('dione.jpg', (0, 0, 1, 1), 4, ()),
    'rhea': ('rhea.jpg', (0, 0, 1, 1), 4, ('bright',)),
    'titan': ('titan.jpg', (0, 0, 1, 1), 3, ()),   # its edge is soft haze: see HAZY
    'iapetus': ('iapetus.jpg', (0, 0, 1, 1), 4, ()),
    # Uranus's five (Voyager 2, 1986): grey ice; their night sides and Ariel's unseen part are filled from the lit
    # ground next to them (fill_night), since Voyager 2 saw only their southern halves
    'miranda': ('miranda.jpg', (0, 0, 1, 1), 4, ()),
    'ariel': ('ariel.jpg', (0.07, 0.12, 0.955, 0.875), 4, ('bright',)),   # inside the scanned print's border
    'umbriel': ('umbriel.jpg', (0, 0, 1, 1), 3, ('bright',)),
    'titania': ('titania.jpg', (0, 0, 1, 1), 4, ('bright',)),
    'oberon': ('oberon.jpg', (0, 0, 1, 1), 4, ('bright',)),
    # Triton (Voyager 2, 1989): the pink south polar cap and the darker, bluer north; Charon (New Horizons, 2015):
    # grey with its red north pole
    'triton': ('triton.jpg', (0.3, 0.29, 0.7, 0.71), 5, ()),   # around the small disc, away from the specks
    'charon': ('charon.jpg', (0, 0, 1, 1), 4, ()),
}
SPREAD = 1.3   # tones pushed apart from their mean, as with the Moon's, so regions read at pixel size
# Moons whose edge is soft haze, not a sharp limb: the disc is where the photo is at least half its brightest
HAZY = {'titan'}
# Where the night side starts, as a share of the disc's middle brightness (0.3 unless listed): Charon's photo dims
# slowly toward its shadowed edge, which would otherwise read as dark ground the colour of its red pole
NIGHT = {'charon': 0.75, 'ariel': 0.95}
# Photos whose frame cuts the disc: points on the frame are not its edge
FRAMED = {'ariel'}


def disc(img: np.ndarray) -> tuple[float, float, float]:
    """The Moon's centre and radius on the photo: everything brighter than the black sky."""
    ys, xs = np.nonzero(img > 30)
    return (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (xs.max() - xs.min() + ys.max() - ys.min()) / 4


def fit_disc(img: np.ndarray, hazy: bool = False, framed: bool = False) -> tuple[float, float, float]:
    """A disc's centre and radius from its edge, when part of it is in shadow: the outermost lit pixel of each row
    and column, fitted with a circle; points well inside it (the line between day and night) are dropped and the
    circle fitted again."""
    # a hazy edge is where the photo reaches half its brightest; a framed photo's sky glows a little, so its edge
    # is where it reaches a third
    lit = img > (0.5 * float(np.quantile(img, 0.99)) if hazy else 0.35 * float(np.quantile(img, 0.99)) if framed
                 else max(25.0, float(np.quantile(img, 0.5)) * 0.25))
    pts = []
    for y in range(lit.shape[0]):
        xs = np.nonzero(lit[y])[0]
        if len(xs) > 2:
            pts += [(xs[0], y), (xs[-1], y)]
    for x in range(lit.shape[1]):
        ys = np.nonzero(lit[:, x])[0]
        if len(ys) > 2:
            pts += [(x, ys[0]), (x, ys[-1])]
    h, w = lit.shape   # where the photo's own frame cuts the disc (Ariel), its edge is not the limb
    p = np.array([(x, y) for x, y in pts if not framed or (0 < x < w - 1 and 0 < y < h - 1)], dtype=float)
    for _ in range(6):
        a = np.c_[2 * p[:, 0], 2 * p[:, 1], np.ones(len(p))]
        sol = np.linalg.lstsq(a, (p ** 2).sum(1), rcond=None)[0]
        cx, cy = sol[0], sol[1]
        r = float(np.sqrt(sol[2] + cx ** 2 + cy ** 2))
        d = np.hypot(p[:, 0] - cx, p[:, 1] - cy)
        p = p[d > r * 0.97]
    return float(cx), float(cy), r


def moon_grid() -> np.ndarray:
    ref = REFS / 'moon.jpg'
    img = np.asarray(Image.open(ref).convert('L'), dtype=float)
    cx, cy, r = disc(img)
    small = np.asarray(Image.open(ref).convert('L').crop((cx - r, cy - r, cx + r, cy + r))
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
    return tidy(out, keep=3)


def colour_grid(file: str, box: tuple[float, float, float, float], k: int,
                spots: tuple[str, ...]) -> tuple[np.ndarray, list[str]]:
    """Sort the disc's cells into k colours found on the photo (k-means), lit evenly, darkest first; then the
    small spots (`spots`) as one more tone each, darkest below and brightest above."""
    photo = Image.open(MOON_REFS / file).convert('RGB')
    w, h = photo.size
    photo = photo.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    cx, cy, r = fit_disc(np.asarray(photo.convert('L'), dtype=float), hazy=file.removesuffix('.jpg') in HAZY,
                         framed=file.removesuffix('.jpg') in FRAMED)
    square = photo.crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r)))
    small = np.asarray(square.resize((N, N), Image.Resampling.BOX), dtype=float)
    fine = np.asarray(square.convert('L').resize((N * 8, N * 8), Image.Resampling.BOX), dtype=float)
    u = (np.arange(N) + 0.5) / N * 2 - 1
    gx, gy = np.meshgrid(u, u)
    rr = np.hypot(gx, gy)
    inside = rr < 0.95
    lum = small.mean(2)
    night = inside & (lum < np.median(lum[inside]) * NIGHT.get(file.removesuffix('.jpg'), 0.3))   # the side away from the Sun: no surface to read
    day = inside & ~night
    # The light across the disc: a smooth model (a tilt from the Sun's side, and the darkening toward the edge),
    # fitted to the cells and divided out, so a shadowed side is not painted as dark ground.
    mu = np.sqrt(np.clip(1 - rr ** 2, 0, 1))
    a = np.c_[np.ones(day.sum()), gx[day], gy[day], mu[day]]
    coef = np.linalg.lstsq(a, lum[day], rcond=None)[0]
    light = np.clip(coef[0] + coef[1] * gx + coef[2] * gy + coef[3] * mu, lum[day].mean() * 0.3, None)
    even = small * (lum[day].mean() / light)[..., None]
    cells = np.clip(even[day], 0, 255)
    order = np.argsort(cells.mean(1))   # start the colours spread from dark to bright
    centres = cells[order[np.linspace(0, len(order) - 1, k).astype(int)]].copy()
    for _ in range(40):
        label = np.argmin(((cells[:, None, :] - centres[None]) ** 2).sum(2), 1)
        for j in range(k):
            if (label == j).any():
                centres[j] = cells[label == j].mean(0)
    rank = np.argsort(centres.mean(1))
    mean = centres.mean(0)
    cols = [np.clip(mean + (centres[j] - mean) * SPREAD, 0, 255) for j in rank]   # the ground's tones, pushed apart
    out = np.full((N, N), -1)
    out[day] = np.argsort(rank)[label]
    # the small spots, read at 8 times the grid: a cell is a spot when an eighth of it is far darker or brighter
    # than the ground around it
    light_fine = np.kron(light, np.ones((8, 8)))
    even_fine = fine * (lum[day].mean() / light_fine)
    day_fine = np.kron(day, np.ones((8, 8), dtype=bool))
    ground = float(np.median(even_fine[day_fine]))   # the lit disc only: not the black sky in the corners
    share = {'dark': (even_fine < ground * 0.55), 'bright': (even_fine > ground * 1.7)}
    if 'dark' in spots:   # Io's volcanoes: black lava, far darker than any ground
        frac = share['dark'].reshape(N, 8, N, 8).mean((1, 3))
        hit = day & (frac > 0.06)
        cols.insert(0, cols[0] * 0.4)
        out[out >= 0] += 1
        out[hit] = 0
    if 'bright' in spots:
        frac = share['bright'].reshape(N, 8, N, 8).mean((1, 3))
        hit = day & (frac > 0.2)
        cols.append(np.clip(cols[-1] * 1.12 + 14, 0, 255))   # fresh ice and frost: brighter than any ground
        out[hit] = len(cols) - 1
    tones = ['#' + ''.join(f'{round(float(v)):02x}' for v in c) for c in cols]
    out = fill_night(out, night)
    return tidy(out, keep=len(cols) - 1, spot=0 if 'dark' in spots else None), tones


def fill_night(g: np.ndarray, night: np.ndarray) -> np.ndarray:
    """Cells on the night side take the tone of the nearest lit cells, step by step inward."""
    out = g.copy()
    todo = night.copy()
    while todo.any():
        done_any = False
        for y, x in zip(*np.nonzero(todo)):
            near = [out[y + j, x + i] for j in (-1, 0, 1) for i in (-1, 0, 1)
                    if 0 <= y + j < N and 0 <= x + i < N and (i or j) and out[y + j, x + i] >= 0
                    and not todo[y + j, x + i]]
            if near:
                out[y, x] = max(set(near), key=near.count)
                todo[y, x] = False
                done_any = True
        if not done_any:
            break
    return out


def tidy(g: np.ndarray, keep: int, spot: int | None = None) -> np.ndarray:
    """Pixel art reads in shapes: a lone cell that no neighbour shares takes its neighbours' most common tone
    (the brightest tone, `keep`, and the dark spots, `spot`, keep their single cells: points of light and of dark)."""
    out = g.copy()
    for y in range(1, N - 1):
        for x in range(1, N - 1):
            v = g[y, x]
            if v < 0 or v == keep or v == spot:
                continue
            near = [g[y + j, x + i] for j in (-1, 0, 1) for i in (-1, 0, 1) if (i or j) and g[y + j, x + i] >= 0]
            if v not in near and near:
                out[y, x] = max(set(near), key=near.count)
    return out


def edge_tone(g: np.ndarray) -> int:
    """The tone for the very edge, outside the sampled disc: the commonest one."""
    vals = g[g >= 0]
    return int(np.bincount(vals).argmax())


def write_js(arts: dict[str, tuple[list[str], np.ndarray]]) -> None:
    parts = []
    for name, (tones, g) in arts.items():
        rows = '\n'.join("    '" + ''.join('.' if v < 0 else str(v) for v in row) + "'," for row in g)
        parts.append(f"  {name}: {{ tones: {tones!r}, edge: {edge_tone(g)}, grid: [\n{rows}\n  ] }},".replace('"', "'"))
    OUT.write_text(
        "// ---------------------------------------------------------------- the round moons' pixel art (generated)\n"
        "// Made by scripts/starmap/make_moon_art.py from NASA's photos of each moon (pixel-art/references/solar-system/):\n"
        '// each grid cell is a tone from darkest (0) to brightest, taken from the photo; . is outside the disc, drawn in the\n'
        '// `edge` tone. Do not edit: run the script. SOLAR_ART (40-home.js) samples a grid at any size.\n'
        'const MOON_ART = {\n' + '\n'.join(parts) + '\n};\n', encoding='utf-8', newline='\n')


def draft(name: str, tones: list[str], g: np.ndarray, ref: Path, box: tuple[float, float, float, float]) -> Path:
    """The photo and the art side by side, the art at the profile's 81 pixels across, both shown 4 times larger."""
    size, scale = 81, 4
    art = Image.new('RGB', (size, size), '#070b1a')
    px = art.load()
    assert px is not None
    r, edge = size // 2, edge_tone(g)
    for y in range(size):
        for x in range(size):
            dx, dy = x - r, y - r
            if dx * dx + dy * dy > r * r + r * 0.8:
                continue
            v = g[min(N - 1, int((dy / r + 1) / 2 * N)), min(N - 1, int((dx / r + 1) / 2 * N))]
            tone = tones[int(v) if v >= 0 else edge]
            px[x, y] = tuple(int(tone[i:i + 2], 16) for i in (1, 3, 5))
    photo = Image.open(ref).convert('RGB')
    w, h = photo.size
    photo = photo.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    photo.thumbnail((size * scale, size * scale), Image.Resampling.LANCZOS)
    sheet = Image.new('RGB', (size * scale * 2 + 16, size * scale), '#070b1a')
    sheet.paste(photo, ((size * scale - photo.width) // 2, (size * scale - photo.height) // 2))
    sheet.paste(art.resize((size * scale, size * scale), Image.Resampling.NEAREST), (size * scale + 16, 0))
    path = DRAFTS / f'draft_{name}.png'
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path)
    return path


def main() -> None:
    arts: dict[str, tuple[list[str], np.ndarray]] = {'moon': (MOON_TONES, moon_grid())}
    draft('moon', MOON_TONES, arts['moon'][1], REFS / 'moon.jpg', (0, 0, 1, 1))
    for name, (file, box, k, spots) in BY_COLOUR.items():
        g, tones = colour_grid(file, box, k, spots)
        arts[name] = (tones, g)
        print(f'{name}: {tones} -> {draft(name, tones, g, MOON_REFS / file, box).relative_to(ROOT).as_posix()}')
    write_js(arts)
    print(f'Wrote {OUT.relative_to(ROOT).as_posix()}')


if __name__ == '__main__':
    main()
