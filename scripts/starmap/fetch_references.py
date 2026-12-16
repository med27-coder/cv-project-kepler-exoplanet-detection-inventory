"""Download the official reference images the pixel art was drawn from (pixel-art/references/).

    .venv\\Scripts\\python scripts\\starmap\\fetch_references.py

Every image comes from the NASA Image and Video Library (images.nasa.gov), picked by its NASA ID,
and is shrunk to at most 640 pixels wide. NASA media is generally not under copyright in the United
States (https://www.nasa.gov/nasa-brand-center/images-and-media/). Images whose record credits ESA
(Euclid, Mars Express, Solar Orbiter, SOHO, ExoMars) fall under ESA's own licence terms, so they are
only linked in SOURCES.md, not copied into this public repository. JUICE and BepiColombo (ESA) have no picture in NASA's
library, so their sprites follow ESA's published designs and no copy is kept here.

The star map's Galleria shows the real thing next to the pixel art, so smaller copies (480 pixels wide)
also go to web/gallery/, with their credits in web/data/gallery.js.
"""

import io
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'pixel-art' / 'references'
API = 'https://images-api.nasa.gov'
MAX_W = 640
WEB = ROOT / 'web' / 'gallery'
WEB_W = 480   # twice the 240 pixels they're shown at, so they stay sharp on high-density screens
CREDITS = ROOT / 'web' / 'data' / 'gallery.js'

# (folder, file name, NASA ID, what it shows)
PICKS = [
    ('spacecraft', 'kepler', 'PIA11825', 'Kepler, artist concept'),
    ('spacecraft', 'jwst', 'GSFC_20171208_Archive_e000355', 'Webb: the real mirror and sunshield, in the clean room'),
    ('spacecraft', 'voyager', 'PIA17049', 'Voyager, artist concept'),
    ('spacecraft', 'new-horizons', 'PIA21943', 'New Horizons at Arrokoth, artist concept'),
    ('spacecraft', 'parker-solar-probe', 'KSC-20180419-PH_KLS01_0009', 'Parker Solar Probe before launch'),
    ('spacecraft', 'juno', 'PIA13746', 'Juno, artist concept'),
    ('spacecraft', 'europa-clipper', 'PIA26433', 'Europa Clipper, artist concept'),
    ('spacecraft', 'soho', 'PIA18170', 'SOHO, artist concept'),
    ('spacecraft', 'euclid', 'PIA16692', 'Euclid, artist concept'),
    ('spacecraft', 'solar-orbiter', 'KSC-20200108-PH-ESA01_0001', 'Solar Orbiter before launch'),
    ('spacecraft', 'lucy', 'KSC-20210819-PH-GEB01_0026', 'Lucy in the clean room, with one of its round solar arrays (2021)'),
    ('spacecraft', 'psyche', 'PIA23875', 'Psyche, artist concept'),
    ('spacecraft', 'osiris-apex', 'GSFC_20171208_Archive_e000397', 'OSIRIS-REx (now OSIRIS-APEX) in testing'),
    ('spacecraft', 'mars-reconnaissance-orbiter', 'PIA04758', 'Mars Reconnaissance Orbiter, artist concept'),
    ('spacecraft', 'mars-odyssey', 'PIA04244', 'Mars Odyssey, artist concept'),
    ('spacecraft', 'mars-express', 'PIA04802', 'Mars Express, artist concept'),
    ('spacecraft', 'trace-gas-orbiter', 'PIA21139', 'ExoMars Trace Gas Orbiter, artist concept'),
    ('spacecraft', 'curiosity', 'PIA19808', 'Curiosity selfie on Mars'),
    ('spacecraft', 'perseverance', 'PIA24542', 'Perseverance selfie with Ingenuity'),
    ('spacecraft', 'zhurong', 'PIA24914', 'Zhurong and its lander on Utopia Planitia, photographed by NASA\'s Mars Reconnaissance Orbiter (2021)'),
    ('spacecraft', 'lunokhod', 'PIA12967', "Luna 17 on Mare Imbrium (the arrow), the lander Lunokhod 1 drove off, seen by NASA's Lunar Reconnaissance Orbiter (2010)"),
    ('spacecraft', 'change-4', '01_m1303619844lr_closC5A1C', "Chang'e 4 (big arrow) and Yutu-2 (small arrow) in Von Karman crater, seen by NASA's Lunar Reconnaissance Orbiter (2019)"),
    ('spacecraft', 'mer-rover', 'PIA04413', 'A Mars Exploration Rover, Spirit\'s and Opportunity\'s design (artist concept)'),
    ('spacecraft', 'opportunity-rover', 'PIA18079', 'Opportunity\'s self-portrait just after the wind cleaned its solar panels (2014)'),
    ('spacecraft', 'hubble', 'S109E5882', 'The Hubble Space Telescope over Earth, seen from Space Shuttle Columbia (2002)'),
    ('spacecraft', 'iss', 'iss056e201248', 'The ISS photographed from a departing Soyuz (2018)'),
    # Real photos in natural colour where one exists (not artist montages or false-colour ultraviolet).
    # The Earth from the Moon: the references for the Earth in Lunokhod 1's sky (47h-moon.js)
    ('solar-system', 'earthrise-lro', 'GSFC_20171208_Archive_e000496', "The Earth over the Moon's horizon, from NASA's Lunar Reconnaissance Orbiter (2015)"),
    ('solar-system', 'earthrise-apollo17', 'as17-152-23272', 'A crescent Earth rising over the Moon, from Apollo 17 in lunar orbit (1972)'),
    ('solar-system', 'earthrise-apollo16', 'as16-113-18289', "The Earth over the lunar horizon, from Apollo 16's lunar module Orion (1972)"),
    ('solar-system', 'solar-system-montage', 'PIA10969', 'The Sun and its eight planets in one picture (NASA/JPL montage of real images, 2008)'),
    ('solar-system', 'pale-blue-dot', 'PIA23645', ('The "Pale Blue Dot": Earth as a speck in a sunbeam (right of centre), '
                                                   'photographed by Voyager 1 from 6 billion km in 1990 (reprocessed 2020)')),
    ('solar-system', 'sun', 'GSFC_20171208_Archive_e000923', 'The Sun in visible light with a giant sunspot (SDO, 2014)'),
    ('solar-system', 'mercury', 'PIA02418', 'Mercury, most of a hemisphere, as Mariner 10 left it (1974)'),
    ('solar-system', 'venus', 'PIA23791', 'Venus and its clouds (Mariner 10, 1974, reprocessed)'),
    ('solar-system', 'earth', 'epic-view-of-africa-and-europe-from-a-million-miles-away_19927967400_o',
     'Earth, Africa and Europe, from 1.5 million km (DSCOVR EPIC, 2015)'),
    ('solar-system', 'moon', 'GSFC_20171208_Archive_e000868', 'The full Moon'),
    ('solar-system', 'mars', 'PIA04304', 'Mars, a global colour mosaic from the Viking orbiters'),
    ('solar-system', 'jupiter', 'PIA04866', 'Jupiter and the Great Red Spot (Cassini, 2000)'),
    # Jupiter's four large moons: the references for their pixel art (make_moon_art.py, SSR-2b); not in the Galleria
    ('moons', 'io', 'PIA02308', 'Io in true colour, the whole disc (Galileo)'),
    ('moons', 'europa', 'PIA01295', 'Europa, the whole disc in natural colour (left) and enhanced colour (Galileo)'),
    ('moons', 'ganymede', 'PIA00716', 'Ganymede in colour, the whole disc (Galileo)'),
    ('moons', 'callisto', 'PIA03456', 'Callisto in colour, the whole disc (Galileo)'),
    # Saturn's seven round moons (SSR-2c), all from Cassini
    ('moons', 'mimas', 'PIA12570', 'Mimas and its giant Herschel crater, the whole disc (Cassini)'),
    ('moons', 'enceladus', 'PIA07800', 'Enceladus and its tiger stripes, nearly the whole disc (Cassini)'),
    ('moons', 'tethys', 'PIA07738', 'Tethys in full view (Cassini)'),
    ('moons', 'dione', 'PIA07746', 'Dione in full view (Cassini)'),
    ('moons', 'rhea', 'PIA06578', 'Rhea in natural colour (Cassini)'),
    ('moons', 'titan', 'PIA14602', "Titan's hazy orange disc in natural colour (Cassini)"),
    ('moons', 'iapetus', 'PIA08384', "Iapetus, its bright side and the dark Cassini Regio (Cassini)"),
    # Uranus's five (SSR-2d), all from Voyager 2 in January 1986, and Triton and Charon (SSR-2e)
    ('moons', 'miranda', 'PIA18185', "Miranda's icy face (Voyager 2, 1986)"),
    ('moons', 'ariel', 'ARC-1986-A86-7036', "Ariel, a mosaic of Voyager 2's four sharpest pictures, its whole sunlit side (1986)"),
    ('moons', 'umbriel', 'PIA00040', 'Umbriel at closest approach, its southern hemisphere (Voyager 2, 1986)'),
    ('moons', 'titania', 'PIA00036', 'Titania, a high-resolution colour composite (Voyager 2, 1986)'),
    ('moons', 'oberon', 'PIA00034', 'Oberon at closest approach (Voyager 2, 1986)'),
    ('moons', 'triton', 'PIA02212', 'Triton, the whole disc in colour (Voyager 2, 1989)'),
    ('moons', 'charon', 'PIA19968', 'Charon in enhanced colour (New Horizons, 2015)'),
    ('solar-system', 'saturn', 'PIA14922', 'Saturn with its moon Titan in front (Cassini, 2012)'),
    ('solar-system', 'uranus', 'PIA18182', 'Uranus (Voyager 2, 1986)'),
    ('solar-system', 'neptune', 'PIA01492', 'Neptune and its Great Dark Spot (Voyager 2, 1989)'),
    ('solar-system', 'pluto', 'PIA19952', 'Pluto by New Horizons (enhanced colour), heart and all'),
    ('solar-system', 'ceres', 'PIA21906', 'Ceres from NASA\'s Dawn spacecraft (2017)'),
    ('solar-system', 'eris', 'PIA17307', 'Eris and its moon Dysnomia (artist concept: no spacecraft has visited)'),
    # A star's life, for the rank emblems (docs/star-map/STAR_GAZER_MISSION.md); concept references, not on the site yet.
    ('stars', '1-nebula', 'PIA03515', 'Stellar nursery: dust pillars in the Carina Nebula (Spitzer, infrared)'),
    ('stars', '2-protostar', 'PIA18928', 'A protostar flaring as it grows, in Orion (Spitzer)'),
    ('stars', '4-red-giant', 'PIA09070', 'Mira, a red giant shedding a 13-light-year tail (GALEX ultraviolet)'),
    ('stars', '5-planetary-nebula', 'PIA15817', "The Helix: a Sun-like star's cast-off layers (Spitzer)"),
    ('stars', '6-white-dwarf', 'PIA22084', 'A white dwarf, what the Sun will become (artist concept)'),
    ('stars', '7-supernova', 'PIA06908', "Kepler's Supernova Remnant: the star Johannes Kepler saw explode in 1604 (Chandra)"),
    ('stars', '8-neutron-star', 'PIA21085', 'A pulsar: a spinning neutron star sweeping beams (artist concept)'),
    ('stars', '9-black-hole', 'PIA16695', 'A black hole with its glowing disk and jet (artist concept)'),
    ('concepts', 'comet-neowise', 'NHQ202007180001', 'Comet NEOWISE in July 2020, with the space station streaking past (for the passing comets)'),
    ('concepts', 'comet-lovejoy-iss', 'iss030e015491', 'Comet Lovejoy from the space station, December 2011: a long, gently curved dust tail (for the passing comets)'),
    ('concepts', 'comet-hale-bopp', 'sts084-389-024', "Comet Hale-Bopp over Earth's limb, seen from the Space Shuttle in 1997 (for the passing comets)"),
    ('concepts', 'asteroid-eros', 'PIA02900', 'Asteroid Eros up close, NEAR Shoemaker (for the passing asteroids)'),
    # The Martian easter egg (a fan reference to Andy Weir's novel and the 2015 film): real NASA work on farming Mars.
    # No film stills (the studio's copyright); these are NASA's own pictures, shown as references in the Galleria.
    ('martian', 'martian-gardens', 'KSC-20160815-PH_DNG01_0003', "Martian Gardens: crops grown in simulated Martian soil (NASA Kennedy and Florida Tech, 2016)"),
    ('martian', 'mars-habitat', 'PIA23302', 'First humans on Mars: astronauts and habitats (artist concept)'),
    ('martian', 'acidalia', 'PIA02000', 'Acidalia and Chryse Plains, where the novel puts the Ares 3 base (Mars Global Surveyor)'),
    ('martian', 'pathfinder', 'PIA00621', 'Mars Pathfinder and Sojourner in 1997, the lander the story uses to phone home'),
    ('martian', 'veggie', 'KSC-20171017-PH_ISS01_0001', "Lettuce and mustard greens growing in Veggie, the space station's plant chamber: a real greenhouse in space (2017)"),
    # Trophies (docs/plans/TROPHIES_AND_DATA.md): the universe cup, the nebula tier, and unique trophies.
    ('trophies', 'universe-deep-field', 'GSFC_20171208_Archive_e001651', 'Hubble eXtreme Deep Field: thousands of galaxies in a speck of sky'),
    ('trophies', 'universe-cmb', 'PIA16874', 'The oldest light in the universe, the cosmic microwave background (Planck)'),
    ('trophies', 'universe-milky-way', 'PIA10748', 'Our Milky Way from outside, with its central bar (artist concept)'),
    ('trophies', 'universe-andromeda', 'PIA04921', 'The Andromeda galaxy in ultraviolet (GALEX)'),
    ('trophies', 'nebula-eagle', 'PIA25433', 'The Eagle Nebula, home of the Pillars of Creation (WISE, infrared)'),
    ('trophies', 'moon-ida-dactyl', 'PIA00069', 'Asteroid Ida and its moon Dactyl, the first asteroid moon found (Galileo, 1993)'),
    ('trophies', 'red-dwarf-flare', 'GSFC_20171208_Archive_e002073', 'A red dwarf unleashing a giant flare (artist concept)'),
    ('trophies', 'red-dwarf-trappist', 'PIA22096', 'TRAPPIST-1, a red dwarf and its seven worlds, to scale with Jupiter\'s moons'),
    ('trophies', 'brown-dwarf', 'PIA21752', 'A brown dwarf, too small to be a star, with banded weather (artist concept)'),
    ('trophies', 'two-suns-kepler-16', 'PIA14724', 'Kepler-16 b, where the sun sets twice (artist concept)'),
]
# Part of the picture to keep, as fractions (left, top, right, bottom): NASA's Venus is a pair, the plain view on the
# left and a contrast-enhanced copy on the right.
CROP = {'venus': (0, 0, 0.49, 1)}
WEB_FOLDERS = {'spacecraft', 'solar-system', 'martian'}   # the Galleria's photos; 'stars' are concept references only
EXTRA = [   # not in the NASA library search: (folder, file, URL, credit, what it shows)
    ('solar-system', 'earth-blue-marble',
     'https://web.archive.org/web/20250707001811id_/https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57752/land_shallow_topo_2048.jpg',   # Visible Earth retired: the Internet Archive's copy
     'NASA Goddard Space Flight Center / Visible Earth', 'Blue Marble map, the source of the pixel Earth'),
]


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def save_image(data, path, width=MAX_W, quality=85, crop=None):
    img = Image.open(io.BytesIO(data)).convert('RGB')
    if crop:
        img = img.crop(tuple(round(f * (img.width if k % 2 == 0 else img.height)) for k, f in enumerate(crop)))
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, quality=quality, optimize=True)


def main():
    # --only a,b: download just these images (the rest keep their files; every record is still read, so the
    # credits table and the gallery list stay whole)
    only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
    rows, gallery = [], {}
    for folder, name, nasa_id, what in PICKS:
        meta = json.loads(get(f'{API}/search?nasa_id={urllib.parse.quote(nasa_id)}'))['collection']['items'][0]['data'][0]
        assets = [a['href'] for a in json.loads(get(f'{API}/asset/{urllib.parse.quote(nasa_id)}'))['collection']['items']]
        pick = next((a for suffix in ('~medium.jpg', '~large.jpg', '~orig.jpg') for a in assets if a.endswith(suffix)),
                    None) or next(a for a in assets if a.lower().endswith(('.jpg', '.png')))
        credit = meta.get('secondary_creator') or meta.get('photographer') or f"NASA {meta.get('center', '')}".strip()
        # Hubble images filed under GSFC name ESA only in the description's "Credit:" line (e.g. "NASA, ESA, ...").
        credit_line = re.search(r'Credits?:\s*([^<\n]{0,240})', meta.get('description', ''))
        if credit_line and re.search(r'\bESA\b', credit_line.group(1)) and 'ESA' not in credit:
            credit = f'{credit} ({credit_line.group(1).strip().rstrip(";,. ")})'
        path = OUT / folder / f'{name}.jpg'
        if 'ESA' in credit:   # ESA's licence, not NASA's: link only
            path.unlink(missing_ok=True)
            (WEB / f'{name}.jpg').unlink(missing_ok=True)
            rows.append(('(link only)', what, f"[{nasa_id}](https://images.nasa.gov/details/{nasa_id})",
                         credit, meta.get('date_created', '')[:10]))
            gallery[name] = {'img': None, 'credit': credit, 'link': f'https://images.nasa.gov/details/{nasa_id}', 'what': what}
            print(f'{name}: ESA credit, linked only')
            continue
        fetch = only is None or name in only
        data = get(pick.replace('http://', 'https://')) if fetch else b''
        if fetch:
            save_image(data, path, crop=CROP.get(name))
        if folder not in WEB_FOLDERS:
            rows.append((f'{folder}/{name}.jpg', what, f"[{nasa_id}](https://images.nasa.gov/details/{nasa_id})",
                         credit, meta.get('date_created', '')[:10]))
            print(f'{folder}/{name}.jpg  <- {nasa_id}')
            continue
        if fetch:
            save_image(data, WEB / f'{name}.jpg', WEB_W, 74, crop=CROP.get(name))
        gallery[name] = {'img': f'gallery/{name}.jpg', 'credit': credit,
                         'link': f'https://images.nasa.gov/details/{nasa_id}', 'what': what}
        rows.append((f'{folder}/{name}.jpg', what, f"[{nasa_id}](https://images.nasa.gov/details/{nasa_id})",
                     credit, meta.get('date_created', '')[:10]))
        print(f'{folder}/{name}.jpg  <- {nasa_id}')
    for folder, name, url, credit, what in EXTRA:
        if only is None or name in only:
            save_image(get(url), OUT / folder / f'{name}.jpg')
        label = 'Visible Earth, archived copy' if 'web.archive.org' in url else 'Visible Earth'
        rows.append((f'{folder}/{name}.jpg', what, f'[{label}]({url})', credit, ''))
        print(f'{folder}/{name}.jpg  <- {url}')
    CREDITS.write_text('// Generated by scripts/starmap/fetch_references.py. Do not edit by hand.\n'
                       f'window.STARMAP_GALLERY = {json.dumps(gallery, indent=1, ensure_ascii=False)};\n', encoding='utf-8')
    table = '\n'.join(f"| {f if f.startswith('(') else f'`{f}`'} | {w} | {s} | {c} | {d} |" for f, w, s, c, d in rows)
    (OUT / 'SOURCES.md').write_text(
        '# Reference images: sources\n\n'
        'Official images used as references for the pixel art, shrunk to at most 640 pixels wide. Made by\n'
        '`scripts/starmap/fetch_references.py`; follow each link for the full-size original and its record.\n'
        'NASA media is generally not under copyright in the United States\n'
        '([NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)); credit NASA and any\n'
        'partner named below. Using them does not imply NASA endorsement of this project. Images credited to\n'
        "ESA are under ESA's own terms, so they are linked here, not copied.\n\n"
        '| File | What it shows | Source | Credit | Date |\n|---|---|---|---|---|\n' + table + '\n\n'
        'JUICE and BepiColombo (ESA) have no image in the NASA library; their sprites follow ESA\'s published\n'
        'designs ([JUICE](https://www.esa.int/missions/about-us/directorates/science/juice),\n'
        '[BepiColombo](https://www.esa.int/missions/about-us/directorates/science/bepicolombo)).\n\n'
        '## Star data for the night sky\n\n'
        '`web/data/sky.js` (generated by `scripts/starmap/make_constellations.py`): constellation stick figures, star\n'
        'positions, magnitudes and names from [d3-celestial](https://github.com/ofrohn/d3-celestial) 0.7.35 by Olaf Frohn,\n'
        'BSD 3-Clause licence (Copyright (c) 2015, Olaf Frohn). Credited in the page footer and on the NIGHT SKY tab.\n',
        encoding='utf-8')


if __name__ == '__main__':
    main()
