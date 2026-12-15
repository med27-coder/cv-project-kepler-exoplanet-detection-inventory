"""Build web/data/sky.js: the real constellations behind the achievement sky (docs/plans/ACHIEVEMENTS_V2.md 7, 10).

    .venv\\Scripts\\python scripts\\starmap\\make_constellations.py            # downloads d3-celestial once
    .venv\\Scripts\\python scripts\\starmap\\make_constellations.py --check    # fail if web/data/sky.js is stale

Each achievement chapter (today's group) is a real IAU constellation, its stick figure and star positions from
d3-celestial (Olaf Frohn, BSD 3-Clause: credited in the page and pixel-art/references/SOURCES.md). A figure has
at least as many stars as its chapter has achievements; the page gives the brightest stars to the hardest
achievements, and spare stars stay dim until later waves of achievements fill them. Also written: every star to
magnitude 4.5, for the whole-sky view. Nothing here is invented: positions, magnitudes and names are the catalogue's.
"""

import argparse
import itertools
import json
import math
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'data' / 'raw' / 'd3-celestial'
OUT = ROOT / 'web' / 'data' / 'sky.js'
BASE = 'https://cdn.jsdelivr.net/npm/d3-celestial@0.7.35/data/'
FILES = ('constellations.lines.json', 'stars.6.json', 'starnames.json')
BACKGROUND_MAG = 4.5
# chapter (the achievement group, as in web/src/48-gallery.js) -> (IAU abbreviation, name, why)
CHAPTERS = {
    'EXPLORER': ('UMi', 'Ursa Minor', 'Polaris, the star explorers steer by'),
    'FAMOUS WORLDS': ('Cyg', 'Cygnus', "Kepler's own field: Kepler-22, -186 and -452 are in Cygnus"),
    'SCIENCE': ('CrB', 'Corona Borealis', 'home of T CrB, the nova astronomers are waiting for'),
    "STAR GAZER'S GUESSES": ('Lyr', 'Lyra', "the other half of Kepler's field, where Star Gazer's candidates are"),
    'MAP AND TOOLS': ('UMa', 'Ursa Major', "the Big Dipper's pointers find Polaris: the sky's own map tool"),
    'EASTER EGGS': ('Peg', 'Pegasus', 'the winged horse: things that fly'),
    'WARDROBE': ('And', 'Andromeda', 'the princess of the autumn sky'),
    'SKY WATCH': ('Aql', 'Aquila', 'the eagle that watches the sky'),
    'TWO SUNS': ('CMi', 'Canis Minor', 'Procyon is itself a double star, with a white dwarf'),
    'PREDICTIONS': ('Lib', 'Libra', "the scales: NASA's ruling"),
    'DAILY SKY': ('Sge', 'Sagitta', 'the arrow: one a day'),
    'TOURS': ('Boo', 'Boötes', 'the herdsman who leads the Bears around the pole: a guide'),
    'SOLAR SYSTEM': ('Gem', 'Gemini', 'William Herschel found Uranus in Gemini in 1781, and Clyde Tombaugh found Pluto there in 1930'),
    'SECRET': ('Mon', 'Monoceros', 'the unicorn: faint and hard to find'),
}


def fetch(name: str) -> dict:
    path = RAW / name
    if not path.exists():
        RAW.mkdir(parents=True, exist_ok=True)
        print(f'Downloading {name} (d3-celestial 0.7.35)...')
        with urllib.request.urlopen(BASE + name, timeout=60) as r:   # a fixed https address
            path.write_bytes(r.read())
    return json.loads(path.read_text(encoding='utf-8'))


def project(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Gnomonic projection about the figure's centre, east to the left (as seen from below), fitted to 0..1."""
    vecs = [(math.cos(math.radians(d)) * math.cos(math.radians(r)), math.cos(math.radians(d)) * math.sin(math.radians(r)),
             math.sin(math.radians(d))) for r, d in points]
    cx, cy, cz = (sum(v[i] for v in vecs) for i in range(3))
    ra0, dec0 = math.atan2(cy, cx), math.atan2(cz, math.hypot(cx, cy))
    xy = []
    for r, d in points:
        ra, dec = math.radians(r), math.radians(d)
        cosc = math.sin(dec0) * math.sin(dec) + math.cos(dec0) * math.cos(dec) * math.cos(ra - ra0)
        x = math.cos(dec) * math.sin(ra - ra0) / cosc
        y = (math.cos(dec0) * math.sin(dec) - math.sin(dec0) * math.cos(dec) * math.cos(ra - ra0)) / cosc
        xy.append((-x, -y))   # east left, north up (screen y grows downwards)
    xs, ys = [p[0] for p in xy], [p[1] for p in xy]
    span = max(max(xs) - min(xs), max(ys) - min(ys)) or 1
    ox, oy = (1 - (max(xs) - min(xs)) / span) / 2, (1 - (max(ys) - min(ys)) / span) / 2
    return [(round(ox + (x - min(xs)) / span, 4), round(oy + (y - min(ys)) / span, 4)) for x, y in xy]


def build() -> dict:
    lines = {f['id']: f['geometry']['coordinates'] for f in fetch('constellations.lines.json')['features']}
    stars = fetch('stars.6.json')['features']
    names = fetch('starnames.json')
    figures = {}
    for chapter, (abbr, name, why) in CHAPTERS.items():
        pts: list[tuple[float, float]] = []
        for line in lines[abbr]:
            for p in line:
                if not any(abs(p[0] - q[0]) < 1e-3 and abs(p[1] - q[1]) < 1e-3 for q in pts):
                    pts.append((p[0], p[1]))
        found = []
        for ra, dec in pts:
            best = min(stars, key=lambda s: (s['geometry']['coordinates'][0] - ra) ** 2 + (s['geometry']['coordinates'][1] - dec) ** 2)
            n = names.get(str(best['id']), {})
            # a star drawn in two figures (Alpheratz, alpha Andromedae, closes Pegasus's square) belongs to its own
            # constellation; in the other it only anchors lines and never holds an achievement
            shared = bool(n.get('c')) and n['c'] != abbr
            found.append({'hip': best['id'], 'name': n.get('name') or '', 'desig': n.get('desig') or n.get('bayer') or '',
                          'mag': best['properties']['mag'], 'ra': round(ra, 3), 'dec': round(dec, 3),
                          **({'shared': True} if shared else {})})
        xy = project(pts)
        for f, (x, y) in zip(found, xy, strict=True):
            f['x'], f['y'] = x, y
        order = sorted(range(len(found)), key=lambda i: (found[i]['mag'], found[i]['hip']))   # brightest first
        rank = {old: new for new, old in enumerate(order)}
        segs = set()
        for line in lines[abbr]:
            idx = [next(i for i, q in enumerate(pts) if abs(p[0] - q[0]) < 1e-3 and abs(p[1] - q[1]) < 1e-3) for p in line]
            segs |= {tuple(sorted((rank[a], rank[b]))) for a, b in itertools.pairwise(idx) if a != b}
        figures[chapter] = {'abbr': abbr, 'name': name, 'why': why, 'stars': [found[i] for i in order],
                            'lines': sorted([list(s) for s in segs])}
    background = sorted([[round(s['geometry']['coordinates'][0], 2), round(s['geometry']['coordinates'][1], 2),
                          s['properties']['mag']] for s in stars if s['properties']['mag'] <= BACKGROUND_MAG])
    return {'credit': 'Constellation figures and stars: d3-celestial, Olaf Frohn (BSD 3-Clause)',
            'figures': figures, 'background': background}


def render(data: dict) -> str:
    return ('// Generated by scripts/starmap/make_constellations.py from d3-celestial (Olaf Frohn, BSD 3-Clause). '
            'Do not edit.\nwindow.STARMAP_SKY = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--check', action='store_true', help='fail if web/data/sky.js is not what the data gives')
    args = parser.parse_args(argv)
    text = render(build())
    if args.check:
        same = OUT.exists() and OUT.read_text(encoding='utf-8') == text
        print('web/data/sky.js is up to date' if same else 'web/data/sky.js is stale: run make_constellations.py')
        sys.exit(0 if same else 1)
    OUT.write_text(text, encoding='utf-8', newline='\n')
    print(f'Wrote {OUT.relative_to(ROOT)} ({len(text) // 1024} KB, {len(CHAPTERS)} figures)')


if __name__ == '__main__':
    main()
