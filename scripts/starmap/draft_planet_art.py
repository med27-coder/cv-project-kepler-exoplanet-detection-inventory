"""Drafts for SSR-6: the planets (and Pluto and Ceres) drawn from NASA's photos, for the owner to compare.

Uses the round moons' method (make_moon_art.py): the disc found from its edge, the light evened out, the photo's own
colours grouped into a few tones, the side in shadow filled from the lit ground next to it. It writes only drafts,
pixel-art/concepts/draft_planet_<name>.png (the photo, then the art at the profile's size). The planets the owner
picked (PICKED: Venus, Mars, Jupiter and Neptune, 20 Dec 2026) also go to web/src/30j-planet-art.js, which the map
draws; the others keep their drawn art. Saturn is left out: in its photo the rings and Titan cross the globe.

    .venv/Scripts/python scripts/starmap/draft_planet_art.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_moon_art as art

# name: (photo in references/solar-system/, part of the photo with the disc, colours, small spots kept)
PLANETS = {
    'mercury': ('mercury.jpg', (0, 0, 1, 1), 4, ('bright',)),   # Mariner 10 saw one side: the night is filled
    'venus': ('venus.jpg', (0, 0, 0.96, 1), 3, ()),              # cloud tops; a white line on the photo's right edge
    'mars': ('mars.jpg', (0, 0, 1, 1), 5, ()),                   # Viking mosaic: Valles Marineris across the middle
    'jupiter': ('jupiter.jpg', (0, 0, 1, 1), 6, ()),             # the belts, zones and the Great Red Spot
    'uranus': ('uranus.jpg', (0, 0, 1, 1), 3, ()),
    'neptune': ('neptune.jpg', (0, 0, 1, 1), 4, ('bright',)),    # the Great Dark Spot and its white clouds
    'pluto': ('pluto.jpg', (0, 0, 1, 1), 5, ()),                 # the heart, Tombaugh Regio
    'ceres': ('ceres.jpg', (0, 0, 1, 1), 4, ('bright',)),        # Occator's bright spots
}
REFS = Path('..') / 'solar-system'   # relative to make_moon_art's moons/ folder
# Half in shadow, so the middle brightness is low: the night starts nearer it (make_moon_art.NIGHT)
NIGHT = {'mercury': 0.8, 'jupiter': 0.8, 'venus': 0.85}   # Venus: its dim right edge, not ground
FRAMED = {'ceres', 'venus'}   # the disc touches the photo's edge
PICKED = ('venus', 'mars', 'jupiter', 'neptune')   # the owner's pick (20 Dec 2026): these replace the drawn art
OUT = art.ROOT / 'web' / 'src' / '30j-planet-art.js'
BANDED = {'jupiter'}   # bands run across: its night side continues each row's band, not the nearest lit patch


def fill_rows(g: np.ndarray, night: np.ndarray) -> np.ndarray:
    """Night cells take the tone of the nearest lit cell in the same row (a banded planet's belts carry on)."""
    out = g.copy()
    for y, x in zip(*np.nonzero(night)):
        lit = [i for i in range(art.N) if g[y, i] >= 0 and not night[y, i]]
        if lit:
            out[y, x] = g[y, min(lit, key=lambda i: abs(i - x))]
    return out


def write_js(arts: dict[str, tuple[list[str], np.ndarray]]) -> None:
    """The picked planets' grids, in the moons' format (30f-moon-art.js), for SOLAR_ART in 40-home.js."""
    parts = []
    for name, (tones, g) in arts.items():
        rows = '\n'.join("    '" + ''.join('.' if v < 0 else str(v) for v in row) + "'," for row in g)
        parts.append(f"  {name}: {{ tones: {tones!r}, edge: {art.edge_tone(g)}, grid: [\n{rows}\n  ] }},".replace('"', "'"))
    OUT.write_text(
        "// ---------------------------------------------------------------- the planets' pixel art (generated)\n"
        "// Made by scripts/starmap/draft_planet_art.py from NASA's photos (pixel-art/references/solar-system/), for the\n"
        "// planets the owner picked (SSR-6). Same format as MOON_ART (30f-moon-art.js): each cell a tone from darkest (0)\n"
        "// to brightest, . outside the disc. Do not edit: run the script.\n"
        'const PLANET_ART = {\n' + '\n'.join(parts) + '\n};\n', encoding='utf-8', newline='\n')


def main() -> None:
    picked: dict[str, tuple[list[str], np.ndarray]] = {}
    for name, (file, *_) in PLANETS.items():   # make_moon_art keys these by the photo's path without .jpg
        key = str(REFS / file).removesuffix('.jpg')
        if name in NIGHT:
            art.NIGHT[key] = NIGHT[name]
        if name in FRAMED:
            art.FRAMED.add(key)
    fill_night = art.fill_night
    for name, (file, box, k, spots) in PLANETS.items():
        art.fill_night = fill_rows if name in BANDED else fill_night
        g, tones = art.colour_grid(str(REFS / file), box, k, spots)
        path = art.draft(f'planet_{name}', tones, g, art.REFS / file, box)
        print(f'{name}: {tones} -> {path.relative_to(art.ROOT).as_posix()}')
        if name in PICKED:
            picked[name] = (tones, g)
    write_js({name: picked[name] for name in PICKED})
    print(f'Wrote {OUT.relative_to(art.ROOT).as_posix()}')


if __name__ == '__main__':
    main()
