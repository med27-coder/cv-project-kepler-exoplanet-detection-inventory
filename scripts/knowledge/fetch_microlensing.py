"""The NASA Exoplanet Archive's microlensing planets, as data for the Nomad study: knowledge/generated/microlensing.json (OS-7).

    .venv\\Scripts\\python scripts\\knowledge\\fetch_microlensing.py [--cached]

Every planet in the archive's composite table (`pscomppars`) found by gravitational microlensing: its name, host,
discovery year and facility, the discovery paper, and the measured mass, orbit, host mass and distance. Counts by
facility and by year are kept for the study's inventory (docs/star-gazer/NOMAD_FEASIBILITY_STUDY.md).

What this is not, stated in the file itself: these are planets bound to a host star. The archive does not list
free-floating planets, the study's positives, and it holds no light curves and no non-planet events (the study's
negatives). Nothing here is shown on the map until the study decides.
"""

import argparse
import csv
import io
import json
import re
import sys
import urllib.parse
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'knowledge' / 'generated' / 'microlensing.json'
CACHE = ROOT / 'build' / 'nasa' / 'microlensing.json'
TAP = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync'
QUERY = ("select pl_name,hostname,disc_year,disc_facility,disc_refname,pl_bmasse,pl_orbsmax,st_mass,sy_dist,sy_pnum "
         "from pscomppars where discoverymethod='Microlensing'")
REF = re.compile(r'refstr=\S+\s+href=(\S+)[^>]*>(.*?)</a>', re.DOTALL)
NOT_THIS = ('Planets bound to a host star, found by microlensing. The archive does not list free-floating planets '
            '(the Nomad study\'s positives), and holds no light curves and no non-planet events (its negatives).')


def download() -> tuple[str, list[dict]]:
    url = TAP + '?' + urllib.parse.urlencode({'query': QUERY, 'format': 'csv'})
    with urllib.request.urlopen(url, timeout=300) as r:   # a fixed https address
        return date.today().isoformat(), list(csv.DictReader(io.StringIO(r.read().decode('utf-8'))))


def number(cell: str, digits: int) -> float | None:
    return round(float(cell), digits) if cell not in ('', None) else None


def build(rows: list[dict], retrieved: str) -> dict:
    planets = []
    for r in sorted(rows, key=lambda r: (int(r['disc_year']), r['pl_name'])):
        m = REF.search(r['disc_refname'] or '')
        planets.append([r['pl_name'], r['hostname'], int(r['disc_year']), r['disc_facility'],
                        m.group(2).strip() if m else None, m.group(1) if m else None,
                        number(r['pl_bmasse'], 2), number(r['pl_orbsmax'], 3), number(r['st_mass'], 3),
                        number(r['sy_dist'], 0), int(r['sy_pnum'])])
    return {
        'source': 'nasa-exoplanet-archive', 'table': 'pscomppars', 'query': QUERY, 'retrieved': retrieved,
        'what_this_is_not': NOT_THIS,
        'columns': ['name', 'host', 'year', 'facility', 'paper', 'paper_url', 'mass_earth', 'orbit_au',
                    'host_mass_sun', 'distance_pc', 'planets_in_system'],
        'count': len(planets),
        'by_facility': dict(Counter(p[3] for p in planets).most_common()),
        'by_year': dict(sorted(Counter(str(p[2]) for p in planets).items())),
        'planets': planets,
    }


def dumps(doc: dict) -> str:
    head = {k: v for k, v in doc.items() if k != 'planets'}
    rows = ',\n'.join(json.dumps(p, ensure_ascii=False) for p in doc['planets'])
    return json.dumps(head, ensure_ascii=False, indent=1)[:-2] + ',\n "planets": [\n' + rows + '\n]}\n'


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--cached', action='store_true', help='reuse the table in build/nasa/ if it is there')
    args = p.parse_args()
    if args.cached and CACHE.exists():
        saved = json.loads(CACHE.read_text(encoding='utf-8'))
        retrieved, rows = saved['retrieved'], saved['rows']
    else:
        retrieved, rows = download()
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        CACHE.write_text(json.dumps({'retrieved': retrieved, 'rows': rows}), encoding='utf-8')
    if not rows:
        sys.exit('The archive returned no microlensing planets: not overwriting the file.')
    doc = build(rows, retrieved)
    OUT.write_text(dumps(doc), encoding='utf-8', newline='\n')
    top = ', '.join(f'{k} {v}' for k, v in list(doc['by_facility'].items())[:4])
    print(f'{OUT.relative_to(ROOT)}: {doc["count"]} microlensing planets ({top}); read {retrieved}.')


if __name__ == '__main__':
    main()
