"""The Tesla Roadster on its orbit around the Sun (HX-2, docs/plans/HUMAN_EXPLORATION.md), from NASA JPL Horizons.

    .venv\\Scripts\\python scripts\\knowledge\\fetch_roadster.py            # positions for today
    .venv\\Scripts\\python scripts\\knowledge\\fetch_roadster.py --date 2026-12-14

Writes web/data/roadster.js (loaded only when the Roadster's easter egg opens): its path since launch, Earth's and
Mars's orbits, where the three are on the date, and JPL's own record of the object: the trajectory solution, the
observations it was fitted to, and its close-approach table with each encounter's uncertainty. Everything comes from
Horizons; nothing is computed beyond distances between Horizons' positions and the count of laps around the Sun.
Telescopes last saw the car in March 2018, so every later position is a prediction, and the page says so.
"""

import argparse
import json
import math
import re
import sys
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'web' / 'data' / 'roadster.js'
HORIZONS = 'https://ssd.jpl.nasa.gov/api/horizons.api'
ROADSTER = '-143205'
LAUNCH = date(2018, 2, 8)   # the first day of JPL's trajectory (it starts 2018-Feb-07 03:00 TDB)
AU_KM = 149_597_870.7
LIGHT_MIN_PER_AU = 8.3167


def horizons(params):
    with urllib.request.urlopen(f'{HORIZONS}?{urllib.parse.urlencode(params)}', timeout=90) as r:   # fixed https host
        return json.load(r).get('result', '')


def vectors(target, start, stop, step):
    """[(iso date, x, y, z)] heliocentric ecliptic J2000, AU."""
    result = horizons({'format': 'json', 'COMMAND': f"'{target}'", 'OBJ_DATA': 'NO', 'MAKE_EPHEM': 'YES',
                       'EPHEM_TYPE': 'VECTORS', 'CENTER': "'500@10'", 'REF_PLANE': 'ECLIPTIC',
                       'START_TIME': f"'{start}'", 'STOP_TIME': f"'{stop}'", 'STEP_SIZE': f"'{step}'",
                       'VEC_TABLE': '1', 'OUT_UNITS': 'AU-D', 'CSV_FORMAT': 'YES'})
    if '$$SOE' not in result:
        raise ValueError(f'Horizons returned no ephemeris for {target}: {result[:300]}')
    rows = []
    for line in result.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines():
        cells = [c.strip() for c in line.split(',')]
        day = datetime.strptime(cells[1].split()[1], '%Y-%b-%d').date().isoformat()
        rows.append((day, *(float(v) for v in cells[2:5])))
    return rows


def record():
    """JPL's notes on the object: its solution, the observations it rests on, and the close-approach table."""
    text = horizons({'format': 'json', 'COMMAND': f"'{ROADSTER}'", 'MAKE_EPHEM': 'NO'})
    fit = re.search(r'based on JPL solution #(\d+), a fit to (\d+)\s+ground-based\s+optical astrometric measurements'
                    r'\s+spanning (\d{4} \w{3} [\d.]+) to (\w+ [\d.]+)', text)
    orbit = re.search(r'perihelion of ([\d.]+) au and aphelion ~?([\d.]+) au', text)
    encounters = [{'date': f'{y}-{m}-{d.split(".")[0].zfill(2)}', 'body': body, 'au': float(ca),
                   'min_au': float(lo), 'max_au': float(hi)}
                  for y, m, d, body, ca, lo, hi in re.findall(
                      r'^\s*(\d{4}) (\w{3}) ([\d.]+) (\w+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)', text, re.MULTILINE)]
    if not (fit and orbit and encounters):
        raise ValueError('The Horizons record for the Roadster has changed shape: check it by hand.')
    months = {m: i for i, m in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct',
                                          'Nov', 'Dec'], 1)}
    for e in encounters:
        y, m, d = e['date'].split('-')
        e['date'] = f'{y}-{months[m]:02d}-{d}'
    year = fit[3][:4]

    def day_of(text):   # "Feb 8.2" or "March 19.1" -> 2018-02-08
        month, d = text.split()
        return f'{year}-{months[month[:3]]:02d}-{int(float(d)):02d}'
    return {'solution': int(fit[1]), 'observations': int(fit[2]),
            'observed_from': day_of(fit[3][5:]), 'observed_to': day_of(fit[4]),
            'perihelion_au': float(orbit[1]), 'aphelion_au': float(orbit[2]), 'encounters': encounters}


def laps(path):
    """Completed laps around the Sun: the unwrapped angle of its path, in whole turns."""
    total, prev = 0.0, None
    for _, x, y, _z in path:
        a = math.atan2(y, x)
        if prev is not None:
            total += (a - prev + math.pi) % (2 * math.pi) - math.pi
        prev = a
    return int(abs(total) // (2 * math.pi))


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--date', type=date.fromisoformat, default=datetime.now(timezone.utc).date())
    day = parser.parse_args().date
    try:
        rec = record()
        path = vectors(ROADSTER, LAUNCH, day, '5 d')
        car = vectors(ROADSTER, day, day + timedelta(days=1), '1 d')[0]
        earth = vectors('399', day - timedelta(days=365), day, '5 d')
        mars = vectors('499', day - timedelta(days=687), day, '5 d')
    except (OSError, ValueError) as e:
        sys.exit(f'Could not read the Roadster from JPL Horizons: {e}')
    now_e, now_m = earth[-1][1:], mars[-1][1:]
    xyz = car[1:]
    flat = lambda rows: [[round(r[1], 3), round(r[2], 3)] for r in rows]   # the page draws the ecliptic plane
    out = {
        'retrieved': day.isoformat(), 'source': 'NASA JPL Horizons, Tesla Roadster (-143205)',
        'link': 'https://ssd.jpl.nasa.gov/horizons/app.html#/', 'launched': '2018-02-06',
        **rec,
        'now': {'date': car[0], 'xy': [round(xyz[0], 4), round(xyz[1], 4)], 'sun_au': round(math.dist(xyz, (0, 0, 0)), 3),
                'earth_au': round(math.dist(xyz, now_e), 3), 'mars_au': round(math.dist(xyz, now_m), 3),
                'earth_km': round(math.dist(xyz, now_e) * AU_KM, -5),
                'light_min': round(math.dist(xyz, now_e) * LIGHT_MIN_PER_AU, 1)},
        'laps': laps(path),
        'path': flat(path), 'earth': flat(earth), 'mars': flat(mars),
        'earth_now': [round(now_e[0], 4), round(now_e[1], 4)], 'mars_now': [round(now_m[0], 4), round(now_m[1], 4)],
    }
    OUT.write_text('// Generated by scripts/knowledge/fetch_roadster.py from NASA JPL Horizons. Do not edit.\n'
                   f'window.STARMAP_ROADSTER = {json.dumps(out, separators=(",", ":"))};\n', encoding='utf-8')
    n = out['now']
    print(f'Saved {OUT.relative_to(ROOT)}: {len(path)} points since launch, {out["laps"]} laps; on {n["date"]} '
          f'{n["sun_au"]} au from the Sun, {n["earth_au"]} au from Earth; {len(rec["encounters"])} encounters')


if __name__ == '__main__':
    main()
