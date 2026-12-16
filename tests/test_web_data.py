"""Checks on the committed star map (web/): the data file the live page loads, and its assets.

A bad export would otherwise only show up as a broken page after deployment.
"""

import collections
import json
import re
from pathlib import Path

import pytest

WEB = Path(__file__).resolve().parents[1] / 'web'
MAX_BYTES = 400_000   # same budget as scripts/starmap/export_starmap.py (the index loaded up front)
COLUMNS = ['name', 'kepid', 'koi', 'ra', 'dec', 'kepmag', 'spot', 'drawn', 'kois', 'sg',
           'np', 'nconf', 'tags', 'chunk', 'dist']
CHUNK_MAX_BYTES = 150_000
STATUSES = {'confirmed', 'candidate', 'other'}


@pytest.fixture(scope='module')
def data():
    text = (WEB / 'data' / 'systems.js').read_text(encoding='utf-8')
    assert text.startswith('//') and 'window.STARMAP = ' in text
    return json.loads(text[text.index('{'):text.rindex('}') + 1])


def test_size_budget():
    assert (WEB / 'data' / 'systems.js').stat().st_size < MAX_BYTES


def test_structure(data):
    assert data['columns'] == COLUMNS
    assert len(data['stars']) > 1000
    assert all(len(s) == len(COLUMNS) for s in data['stars'])
    col = {c: i for i, c in enumerate(COLUMNS)}
    names = [s[col['name']] for s in data['stars']]
    assert len(names) == len(set(names)), 'duplicate system names'
    assert set(data['spotlight']) <= set(names)
    for s in data['stars']:
        assert 279 < s[col['ra']] < 303 and 35 < s[col['dec']] < 54, s[col['name']]   # Kepler field
        assert 0 <= s[col['chunk']] < data['chunks'] and s[col['np']] >= 1, s[col['name']]


@pytest.fixture(scope='module')
def details(data):
    out = {}
    for f in sorted((WEB / 'data' / 'details').glob('*.js')):
        assert f.stat().st_size < CHUNK_MAX_BYTES, f.name
        text = f.read_text(encoding='utf-8')
        out.update(json.loads(text[text.index('{'):text.rindex('}') + 1]))
    return out


def test_every_star_has_details(data, details):
    col = {c: i for i, c in enumerate(COLUMNS)}
    assert len(list((WEB / 'data' / 'details').glob('*.js'))) == data['chunks']
    for s in data['stars']:
        d = details[s[col['name']]]
        assert len(d['planets']) == s[col['np']], s[col['name']]


def test_systems(details):
    for name, system in details.items():
        assert system['planets'], name
        for p in system['planets']:
            assert p['status'] in STATUSES, (name, p)
            assert p['sma'] > 0 and (p['period'] is None or p['period'] > 0), (name, p)
            if p['status'] == 'other':
                assert p['method'], (name, p)


def test_page_security_policy():
    """The page keeps a strict Content Security Policy and nothing that would need loosening it."""
    html = (WEB / 'index.html').read_text(encoding='utf-8')
    csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', html)
    assert csp, 'Content-Security-Policy meta tag missing'
    policy = dict(part.strip().split(' ', 1) for part in csp.group(1).split(';') if part.strip())
    assert policy['default-src'] == "'none'"
    assert policy['script-src'] == "'self'" and policy['style-src'] == "'self'"
    assert "'unsafe-inline'" not in csp.group(1) and "'unsafe-eval'" not in csp.group(1)
    assert policy['object-src'] == "'none'" and policy['base-uri'] == "'none'"
    assert policy.get('manifest-src') == "'self'" and policy.get('worker-src') == "'self'"   # the app: own files only
    # nothing inline: no <script> bodies, style attributes or on*= handlers, in the page or the JS templates
    assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>', html, re.IGNORECASE)
    js = (WEB / 'starmap.js').read_text(encoding='utf-8')
    for text in (html, js):
        assert not re.search(r'\sstyle="', text)
        assert not re.search(r'\son[a-z]+="', text)
    # clickjacking guard (Pages can't send frame-ancestors): framed pages show only a link out
    assert 'window.top !== window.self' in js and "target = '_top'" in js
    # every script and stylesheet is local
    assert not re.search(r'<script[^>]+src="https?:', html)
    assert not re.search(r'<link[^>]+rel="stylesheet"[^>]+href="https?:', html)


def test_page_assets_exist():
    html = (WEB / 'index.html').read_text(encoding='utf-8')
    for ref in re.findall(r'(?:src|href)="([^":#?]+)(?:\?v=[\d.]+)?"', html):   # relative links only
        assert (WEB / ref).exists(), ref
    assert (WEB / 'og.png').exists()


def test_sky_backdrop():
    """web/sky.png (scripts/starmap/make_sky_backdrop.py) covers the 192-px map, one pixel per map pixel
    and stays small; starmap.js loads it from the site itself (no third-party request)."""
    png = (WEB / 'sky.png').read_bytes()
    assert png[:8] == bytes.fromhex('89504e470d0a1a0a') and len(png) < 100_000
    width, height = int.from_bytes(png[16:20], 'big'), int.from_bytes(png[20:24], 'big')
    assert (width, height) == (192, 192)
    assert "sky.src = 'sky.png'" in (WEB / 'starmap.js').read_text(encoding='utf-8')


def test_starmap_js_is_built_from_src():
    """web/starmap.js is generated from web/src/*.js by scripts/starmap/build_web.py; they must agree."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('build_web', WEB.parent / 'scripts' / 'starmap' / 'build_web.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert (WEB / 'starmap.js').read_text(encoding='utf-8') == mod.build(), 'run scripts/starmap/build_web.py'


def test_spacecraft_snapshot():
    """data/spacecraft.js (scripts/starmap/fetch_spacecraft.py): spacecraft beyond Earth orbit only."""
    text = (WEB / 'data' / 'spacecraft.js').read_text(encoding='utf-8')
    data = json.loads(text[text.index('{'):text.rindex('}') + 1])
    assert set(data['planets']) == {'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'}
    assert 0.98 < data['planets']['Earth']['r_au'] < 1.02
    for c in data['spacecraft']:
        assert c['earth_au'] > 0.005, c['name']               # nothing in Earth orbit (L1/L2 are ~0.01 AU)
        assert c['url'].startswith('https://') and 1950 < c['launched'] <= 2030
    assert {r['name'] for r in data['rovers']} >= {'Curiosity', 'Perseverance'}
    # HX-2: more explorers drawn where Horizons puts them; not easter eggs, never one of the egg craft again
    others = {c['name']: c for c in data['others']}
    assert len(others) >= 10 and not set(others) & {c['name'] for c in data['spacecraft']}
    assert others['Pioneer 10']['r_au'] > 100 and not others['Pioneer 10']['tracked'] and others['Hayabusa2']['tracked']
    for c in others.values():
        assert c['url'].startswith('https://') and c['horizons'].startswith('-') and 1950 < c['launched'] <= 2030
        assert set(c['label']) <= set('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .-/?%:,'), c['label']   # the pixel font


def test_ccd_footprint():
    text = (WEB / 'data' / 'ccd.js').read_text(encoding='utf-8')
    modules = json.loads(text[text.index('['):text.rindex(']') + 1])
    assert len(modules) == 21                                   # Kepler's science CCD modules
    for poly in modules:
        assert len(poly) >= 4 and all(279 < ra < 303 and 35 < dec < 54 for ra, dec in poly)


def sprites(js, table):
    """{name: rows} for a JS object of pixel-art string arrays (e.g. CRAFT_ART in 46-craft-art.js)."""
    body = js[js.index(f'const {table} = {{'):]
    body = body[:body.index('\n};')]
    return {m.group(1): re.findall(r"'([^']*)'", m.group(2))
            for m in re.finditer(r"^  (\w+): \[[^\n]*\n(.*?)^  \],", body, re.DOTALL | re.MULTILINE)}


def test_pixel_art_sprites():
    """Every spacecraft has a sprite; sprites are rectangles drawn only in palette colours."""
    js = (WEB / 'src' / '46-craft-art.js').read_text(encoding='utf-8')
    ink = set(re.findall(r"(\w): '#[0-9a-f]{6}'", js[js.index('const CRAFT_INK'):js.index('const CRAFT_ART')]))
    art = sprites(js, 'CRAFT_ART')
    assert len(art) >= 20
    for name, rows in art.items():
        assert rows and len({len(r) for r in rows}) == 1, f'{name}: rows of different lengths'
        assert set(''.join(rows)) <= ink | {'.'}, f'{name}: colour not in CRAFT_INK'
    mapped = dict(re.findall(r"'?([A-Za-z][\w -]*?)'?: '(\w+)'", js[js.index('const CRAFT_SPRITE'):js.index('const spriteSize')]))
    assert set(mapped.values()) <= set(art)
    text = (WEB / 'data' / 'spacecraft.js').read_text(encoding='utf-8')
    data = json.loads(text[text.index('{'):text.rindex('}') + 1])
    for c in data['spacecraft'] + data['rovers']:
        assert c['name'] in mapped, f"{c['name']} has no sprite"
    kepler = (WEB / 'src' / '47-kepler.js').read_text(encoding='utf-8')
    rows = re.findall(r"'([^']*)'", kepler[kepler.index('const KEPLER_ART'):kepler.index('];')])
    assert len({len(r) for r in rows}) == 1


def test_earth_map():
    """data/earth.js (scripts/starmap/make_earth_map.py): NASA Blue Marble as a 128 x 64 surface map."""
    text = (WEB / 'data' / 'earth.js').read_text(encoding='utf-8')
    earth = json.loads(text[text.index('{'):text.rindex('}') + 1])
    rows = earth['rows']
    assert len(rows) == earth['height'] == 64 and {len(r) for r in rows} == {128}
    assert set(''.join(rows)) <= set(earth['colors'])
    assert set(rows[-1]) == {'i'}                                   # Antarctica
    water = sum(r.count('o') + r.count('s') for r in rows) / (128 * 64)
    assert 0.55 < water < 0.8                                       # ~70% of Earth is ocean
    assert len(text) < 15_000


def test_gallery_photos():
    """web/gallery/ + data/gallery.js (fetch_references.py): every listed photo exists, has a credit,
    and nothing credited to ESA is copied (ESA's own licence: linked only)."""
    text = (WEB / 'data' / 'gallery.js').read_text(encoding='utf-8')
    gallery = json.loads(text[text.index('{'):text.rindex('}') + 1])
    for name, g in gallery.items():
        assert g['credit'] and g['link'].startswith('https://images.nasa.gov/details/'), name
        if 'ESA' in g['credit']:
            assert g['img'] is None and not (WEB / 'gallery' / f'{name}.jpg').exists(), name
        else:
            assert (WEB / g['img']).is_file(), name
    egg_refs = re.findall(r"ref: '([\w-]+)'", (WEB / 'src' / '48-gallery.js').read_text(encoding='utf-8'))
    assert set(egg_refs) <= set(gallery), set(egg_refs) - set(gallery)
    assert sum(f.stat().st_size for f in (WEB / 'gallery').iterdir()) < 1_000_000   # 480-wide copies, loaded one card at a time (about 25 KB each)


# Every achievement and easter-egg id ever published. Visitors' saved progress refers to these, so they must
# never be renamed or removed (add new ones here when they ship).
SHIPPED_IDS = {
    'eggs': {'sun', 'pluto', 'kepler', 'iss', 'voyager', 'newHorizons', 'jwst', 'euclid', 'soho', 'parker',
             'solarOrbiter', 'bepi', 'juno', 'clipper', 'juice', 'lucy', 'psyche', 'apex', 'mro', 'odyssey', 'mex',
             'tgo', 'curiosity', 'perseverance', 'ceres', 'haumea', 'makemake', 'eris', 'martian', 'voyager2', 'sojourner', 'spirit', 'opportunity', 'hubble', 'hailmary', 'zhurong', 'lunokhod', 'yutu2',
             'site-nasa', 'site-russia', 'site-china', 'site-esa', 'site-india', 'site-japan', 'site-spacex', 'roadster',
             'moon', 'io', 'europa', 'ganymede', 'callisto', 'mimas', 'enceladus', 'tethys', 'dione', 'rhea',
             'titan', 'iapetus', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'triton', 'charon'},
    'ach': {'first-light', 'star-hopper', 'census', 'dice', 'ghost', 'oracle', 'link', 'first-rock', 'eight-worlds',
            'cousin', 'eden', 'puff', 'tiny', 'goldilocks', 'double', 'lava', 'ancient', 'flare', 'transit', 'scale',
            'believer', 'skeptic', 'coin', 'depth', 'chips', 'eagle', 'cartographer', 'highlighter', 'sky', 'eco',
            'curious', 'mission-control', 'red-fleet', 'jupiter-crew', 'sun-chasers', 'l2', 'interstellar',
            'photo-finish', 'curator', 'grand-tour', 'patient', 'night', 'hollow', 'speedrun', 'goodnight',
            'launch-day', 'star-gazer', 'tatooine', 'double-sunset', 'first-call', 'prophet', 'seer', 'cassandra',
            'contrarian', 'patience', 'daily', 'streak', 'so-close', 'cosmic-zoom',
            'lost-in-orbit', 'dwarf-king', 'houston', 'space-wardrobe', 'space-farmer', 'first-outfit',
            'visiting-hours', 'rare-threads', 'runway', 'walk-in-closet', 'lunar-drivers', 'rover-roster', 'shooting-star', 'meteor-catcher', 'meet-star-gazer', 'meet-colossus',
            'comet-catcher', 'rock-hound', 'tail-chaser', 'asteroid-catcher', 'ufo-spotter', 'what-was-that',
            'first-tour', 'historic-tour', 'cousins-tour', 'ten-expeditions', 'ocean-world', 'moon-hunter',
            'where-people-walked', 'hidden-oceans', 'galilean', 'saturn-seven', 'uranus-five', 'round-moons', 'flight-log', 'edge-of-the-sun'},
}


def test_progress_ids_are_stable():
    """A site update must not orphan anyone's saved progress: the storage key and every shipped id stay."""
    js = (WEB / 'src' / '48-gallery.js').read_text(encoding='utf-8')
    assert "const PROGRESS_KEY = 'starmap.progress.v1';" in js
    eggs = js[js.index('const EGGS = ['):js.index('const EGG = new Map')]
    ach = js[js.index('const ACHIEVEMENTS = ['):js.index('const ACH = new Map')]
    assert SHIPPED_IDS['eggs'] <= set(re.findall(r"\bid: '([\w-]+)'", eggs))
    assert SHIPPED_IDS['ach'] <= set(re.findall(r"\bid: '([\w-]+)'", ach))


# How many achievements each group had when this was last checked. A group's badge is earned by completing it, so a
# group that grows would take the badge away from everyone who had it: list its earlier membership in BADGE_EARLIER
# (web/src/49-ranks.js), then update this count.
GROUP_SIZES = {'EXPLORER': 7, 'FAMOUS WORLDS': 8, 'SCIENCE': 7, 'MAP AND TOOLS': 9, 'EASTER EGGS': 13, 'WARDROBE': 7,
               'SKY WATCH': 8, 'TWO SUNS': 2, 'PREDICTIONS': 6, 'DAILY SKY': 2, 'TOURS': 4, 'SOLAR SYSTEM': 8, 'SECRET': 8,
               'THE FINAL MISSION': 1}


def test_badges_once_earned_stay_earned():
    """A group that gains achievements keeps its old membership in BADGE_EARLIER, so nobody loses a badge."""
    js = (WEB / 'src' / '48-gallery.js').read_text(encoding='utf-8')
    ach = js[js.index('const ACHIEVEMENTS = ['):js.index('// Difficulty, shown by the trophy')]
    members = collections.defaultdict(set)
    for a, b, i in re.findall(r"""\bg: (?:'([^']+)'|"([^"]+)"), id: '([\w-]+)'""", ach):
        members[a or b].add(i)
    ranks = (WEB / 'src' / '49-ranks.js').read_text(encoding='utf-8')
    earlier = ranks[ranks.index('const BADGE_EARLIER = {'):ranks.index('const earnedBadges')]
    listed = dict(re.findall(r"'([A-Z ]+)': \[\[([^\]]+)\]\]", earlier))
    for group, ids in listed.items():                          # an earlier membership is real and smaller
        old = set(re.findall(r"'([\w-]+)'", ids))
        assert old < members[group], group
    for group, n in GROUP_SIZES.items():
        assert len(members[group]) == n or group in listed, (
            f'{group} now has {len(members[group])} achievements, not {n}: list its earlier ones in BADGE_EARLIER')


def test_achievement_metadata_names_only_real_open_achievements():
    """KF-013: the chains and sibling lists name real achievements, never a secret one (no spoilers)."""
    js = (WEB / 'src' / '48-gallery.js').read_text(encoding='utf-8')
    ach = js[js.index('const ACHIEVEMENTS = ['):js.index('// Difficulty, shown by the trophy')]
    ids = set(re.findall(r"\bid: '([\w-]+)'", ach))
    secret = set(re.findall(r"\bid: '([\w-]+)'[^\n]*secret: true", ach))
    meta = (WEB / 'src' / '48e-achievement-meta.js').read_text(encoding='utf-8')
    lists = meta[meta.index('const ACH_CHAINS'):meta.index('// id -> {')]
    named = set(re.findall(r"'([\w-]+)'", lists))
    assert named and named <= ids, named - ids
    assert not named & secret, named & secret
    assert secret and 'star-gazer' not in secret   # TRUE STAR GAZER is visible from day 1


def test_legends_use_real_open_achievements_once():
    """LS-001: every legend star is a real achievement, never a secret one, in one legend only; lines join real stars."""
    js = (WEB / 'src' / '48-gallery.js').read_text(encoding='utf-8')
    ach = js[js.index('const ACHIEVEMENTS = ['):js.index('// Difficulty, shown by the trophy')]
    ids = set(re.findall(r"\bid: '([\w-]+)'", ach))
    secret = set(re.findall(r"\bid: '([\w-]+)'[^\n]*secret: true", ach))
    legends = (WEB / 'src' / '49k-legends.js').read_text(encoding='utf-8')
    legends = legends[:legends.index('const LEGEND_BODY')]   # the figures' shapes follow; only LEGENDS here
    blocks = legends.split("{ id: '")[1:]
    assert len(blocks) == 3
    used = []
    for block in blocks:
        stars = re.findall(r"\['([\w-]+)', [\d.]+, [\d.]+, -?[\d.]+, '", block)
        lines = [tuple(map(int, m)) for m in re.findall(r'\[(\d+), (\d+)\]', block.split('lines:')[1])]
        assert stars and lines and all(i < len(stars) and j < len(stars) for i, j in lines)
        used += stars
    assert set(used) <= ids and not set(used) & secret, (set(used) - ids, set(used) & secret)
    assert len(used) == len(set(used))
    assert 'star-gazer' in used   # the Explorer's star


def test_release_dates_read_as_transmission_dates():
    """The antenna turns each release's date ('21 Oct 2026') into a transmission date: keep that exact form."""
    js = (WEB / 'src' / '00-version.js').read_text(encoding='utf-8')
    dates = re.findall(r"^  \{ v: '[\d.]+', date: '([^']*)'", js, re.MULTILINE)
    assert len(dates) == js.count("{ v: '") and dates
    months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    for d in dates:
        assert re.fullmatch(r'\d{1,2} [A-Z][a-z]{2} \d{4}', d) and d.split()[1] in months, d


def test_outside_systems_use_their_kepler_names(data):
    """NASA files some Kepler discoveries under KIC or 2MASS numbers; the map shows their Kepler names, keeps the
    catalogue names as aliases (old links, searches and saved progress) and keeps all of the system's planets."""
    names = {s[0] for s in data['stars']}
    assert 'Kepler-451' in names and '2MASS J19383260+4603591' not in names
    assert not any(n.startswith(('KIC ', '2MASS ')) for n in names)
    assert data['aliases']['2mass j19383260+4603591'] == 'Kepler-451'
    assert all(target in names for target in data['aliases'].values())
    col = {c: i for i, c in enumerate(data['columns'])}
    k451 = next(s for s in data['stars'] if s[0] == 'Kepler-451')
    assert k451[col['np']] == 3   # b (Kepler, 2015), c and d (2022)


def test_kepler_worlds_outside_the_koi_list(data):
    """Planets Kepler found that never were KOIs (export_starmap.py `extra`): Kepler-16, the "Tatooine", and
    the other planets around two stars are on the map with their real Kepler IDs."""
    col = {c: i for i, c in enumerate(data['columns'])}
    extra = {s[col['name']]: s for s in data['stars'] if s[col['kois']] == 0}
    assert {'Kepler-16', 'Kepler-34', 'Kepler-35', 'Kepler-38', 'Kepler-47'} <= set(extra)
    assert extra['Kepler-16'][col['kepid']] == 12644769
    two_suns = [s for s in data['stars'] if s[col['tags']] & data['tags']['twosuns']]
    assert len(two_suns) >= 12
    assert len({s[col['kepid']] for s in data['stars']}) == len(data['stars'])     # no star twice


def test_resolutions():
    """data/resolutions.js (export_starmap.py): NASA's rulings on candidates, dated when first seen."""
    text = (WEB / 'data' / 'resolutions.js').read_text(encoding='utf-8')
    rec = json.loads(text[text.index('{'):text.rindex('}') + 1])
    assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', rec['since'])
    for koi, (ruling, date) in rec['resolved'].items():
        assert re.fullmatch(r'K\d{5}\.\d{2}', koi) and ruling in {'confirmed', 'false positive'}
        assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', date) and date >= rec['since']


def test_version_agrees_everywhere():
    """The version in web/src/00-version.js tops CHANGELOG.md and is stamped on index.html's own links."""

    v = re.search(r"^  \{ v: '(\d+\.\d+\.\d+(?:\.\d+)*)'", (WEB / 'src' / '00-version.js').read_text(encoding='utf-8'), re.MULTILINE)[1]
    log = (WEB.parent / 'CHANGELOG.md').read_text(encoding='utf-8')
    assert re.search(r'^## \[(\d+\.\d+\.\d+(?:\.\d+)*)\]', log, re.MULTILINE)[1] == v, 'add the version to CHANGELOG.md'
    html = (WEB / 'index.html').read_text(encoding='utf-8')
    assert f'src="starmap.js?v={v}"' in html and f'href="style.css?v={v}"' in html, 'run scripts/starmap/build_web.py'


def test_every_easter_egg_has_fun_facts():
    """Each found card in the Galleria shows FUN FACTS and WHY IT'S HERE (web/src/48c-egg-facts.js)."""
    eggs = set(re.findall(r"\{ id: '([\w-]+)', name:", (WEB / 'src' / '48-gallery.js').read_text(encoding='utf-8')))
    facts = (WEB / 'src' / '48c-egg-facts.js').read_text(encoding='utf-8')
    have = set(re.findall(r"^  (?:'([\w-]+)'|(\w+)): \{$", facts, re.MULTILINE))
    have = {a or b for a, b in have}
    assert eggs and eggs == have, (eggs - have, have - eggs)


def test_the_night_sky_has_a_real_constellation_for_every_chapter():
    """AS-002 (web/data/sky.js, make_constellations.py): every achievement group except the final mission is a real
    constellation with at least as many stars of its own as the group has achievements; no star holds two."""
    text = (WEB / 'data' / 'sky.js').read_text(encoding='utf-8')
    sky = json.loads(text[text.index('=') + 1:text.rindex(';')])
    js = (WEB / 'src' / '48-gallery.js').read_text(encoding='utf-8')
    ach = js[js.index('const ACHIEVEMENTS = ['):js.index('// Difficulty, shown by the trophy')]
    groups = collections.Counter(re.findall(r"""\bg: (?:'([^']+)'|"([^"]+)")""", ach))
    groups = collections.Counter({a or b: n for (a, b), n in groups.items()})
    assert set(groups) - set(sky['figures']) == {'THE FINAL MISSION'}
    owned = collections.Counter()
    for group, fig in sky['figures'].items():
        own = [s for s in fig['stars'] if not s.get('shared')]
        assert len(own) >= groups[group], (group, len(own), groups[group])
        assert all(0 <= s['x'] <= 1 and 0 <= s['y'] <= 1 for s in fig['stars'])
        assert all(0 <= i < len(fig['stars']) and 0 <= j < len(fig['stars']) for i, j in fig['lines'])
        owned.update(s['hip'] for s in own)
    assert max(owned.values()) == 1
    assert 'd3-celestial' in sky['credit'] and 'd3-celestial' in (WEB / 'index.html').read_text(encoding='utf-8')


def test_installable_app_files():
    """The installable app (49o-app.js): the manifest names its icons, which exist at their sizes; the service worker
    caches only this site's own files and is network-first (a release is never held back)."""
    from PIL import Image
    manifest = json.loads((WEB / 'manifest.webmanifest').read_text(encoding='utf-8'))
    assert manifest['start_url'] == './' and manifest['display'] == 'standalone'
    for icon in manifest['icons']:
        size = int(icon['sizes'].split('x')[0])
        assert Image.open(WEB / icon['src']).size == (size, size), icon
    assert any(i['purpose'] == 'maskable' for i in manifest['icons'])
    assert Image.open(WEB / 'icons' / 'apple-touch-icon.png').size == (180, 180)
    sw = (WEB / 'sw.js').read_text(encoding='utf-8')
    assert 'fetch(req).then' in sw and 'self.location.origin' in sw   # network first, same origin only
    for path in re.findall(r"'([\w./-]+\.(?:html|css|js|png|webmanifest))'", sw):
        assert (WEB / path).exists(), path
    html = (WEB / 'index.html').read_text(encoding='utf-8')
    assert 'rel="manifest" href="manifest.webmanifest"' in html and 'apple-touch-icon' in html
