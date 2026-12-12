"""Each confirmed planet's research history from NASA: knowledge/generated/history.json (OD-002).

    .venv\\Scripts\\python scripts\\knowledge\\fetch_history.py            # query NASA, write the history
    .venv\\Scripts\\python scripts\\knowledge\\fetch_history.py --cached   # reuse the last download (build/nasa/)

The NASA Exoplanet Archive's Planetary Systems table (`ps`) keeps one row per published solution: each paper's (or
KOI catalogue's) values for a planet, with its reference, publication date and whether NASA uses it today
(default_flag). The map itself reads only the composite table, one row per planet. This keeps, for every confirmed
planet on the map, its discovery (year and paper) and every solution in date order, with its radius, mass, period
and temperature and their error bars, and the reference (name and ADS link). Each world's discovery credit too: the method, facility, telescope,
instrument and the discovery paper, so the map credits who found it. Trust level auto: it is NASA's archive.
"""
from __future__ import annotations

import argparse
import csv
import html
import io
import json
import re
import sys
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_knowledge_web import chunk_of_planet, details

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / 'build' / 'nasa'
OUT = ROOT / 'knowledge' / 'generated' / 'history.json'
TAP = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync'
COLUMNS = ('pl_name,default_flag,pl_refname,pl_pubdate,releasedate,disc_year,disc_refname,pl_rade,pl_radeerr1,'
           'pl_radeerr2,pl_bmasse,pl_bmasseerr1,pl_bmasseerr2,pl_bmassprov,pl_orbper,pl_eqt,'
           'discoverymethod,disc_facility,disc_telescope,disc_instrument,disc_locale,disc_pubdate')
# Discovery credit, as NASA records it: the method, facility, telescope, instrument, where it observed from
# (Space or Ground) and the discovery paper's publication month. The same on every row of a planet.
CREDIT = ('discoverymethod', 'disc_facility', 'disc_telescope', 'disc_instrument', 'disc_locale', 'disc_pubdate')
REF = re.compile(r'refstr=(\S+)\s+href=(\S+)[^>]*>(.*?)</a>', re.DOTALL)


def query(where: str) -> list[dict]:
    url = TAP + '?' + urllib.parse.urlencode({'query': f'select {COLUMNS} from ps where {where}', 'format': 'csv'})
    with urllib.request.urlopen(url, timeout=300) as r:   # a fixed https address
        return list(csv.DictReader(io.StringIO(r.read().decode('utf-8'))))


def download(names: set[str]) -> list[dict]:
    """Every solution for Kepler's discoveries, then by name for map planets another facility announced first."""
    rows = query("disc_facility='Kepler'")
    missing = sorted(names - {r['pl_name'] for r in rows})
    for i in range(0, len(missing), 80):
        quoted = ','.join("'" + n.replace("'", "''") + "'" for n in missing[i:i + 80])
        rows += query(f'pl_name in ({quoted})')
    return rows


def ref(cell: str) -> tuple[str, str, str]:
    """('TORRES_ET_AL_2015', 'Torres et al. 2015', 'https://ui.adsabs...') from the archive's HTML link."""
    m = REF.search(cell or '')
    if not m:
        return '', '', ''
    url = m.group(2) if m.group(2).startswith('https://') else ''
    return m.group(1), ' '.join(html.unescape(m.group(3)).split()), url


def num(v: str, digits: int = 3) -> float | None:
    try:
        return round(float(v), digits)
    except ValueError:
        return None


def build(rows: list[dict], names: set[str], retrieved: str) -> dict:
    refs: dict[str, list[str]] = {}
    worlds: dict[str, dict] = {}
    for r in rows:
        name = r['pl_name']
        if name not in names:
            continue
        rid, rname, url = ref(r['pl_refname'])
        if not rid:
            continue
        refs[rid] = [rname, url]
        w = worlds.setdefault(name, {'solutions': []})
        did, dname, durl = ref(r['disc_refname'])
        if did:
            refs[did] = [dname, durl]
            w['discovered'] = [int(r['disc_year']) if r['disc_year'] else None, did]
        if any(r.get(c) for c in CREDIT):
            w['credit'] = [r.get(c) or None for c in CREDIT]
        date = (r['pl_pubdate'] or r['releasedate'] or '')[:7]   # 'YYYY-MM': the archive mixes precisions
        w['solutions'].append({
            'ref': rid, 'date': date, 'nasa_uses': r['default_flag'] == '1', 'catalog': 'KOI_TABLE' in rid,
            'radius': [num(r['pl_rade']), num(r['pl_radeerr1']), num(r['pl_radeerr2'])],
            'mass': [num(r['pl_bmasse']), num(r['pl_bmasseerr1']), num(r['pl_bmasseerr2']), r['pl_bmassprov'] or None],
            'period': num(r['pl_orbper'], 5), 'teq': num(r['pl_eqt'], 0)})
    for w in worlds.values():
        w['solutions'].sort(key=lambda s: (s['date'], s['ref']))
    return {'source': 'nasa-exoplanet-archive', 'table': 'ps (Planetary Systems)', 'retrieved': retrieved, 'refs': dict(sorted(refs.items())),
            'worlds': dict(sorted(worlds.items()))}


def dumps(history: dict) -> str:
    """JSON with one reference and one world per line, so a monthly refresh's diff shows what changed."""
    def block(d: dict) -> str:
        return '{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}'
                                  for k, v in d.items()) + '\n}'
    return (f'{{"source": {json.dumps(history["source"])}, "table": {json.dumps(history["table"])}, '
            f'"retrieved": {json.dumps(history["retrieved"])},\n'
            f'"refs": {block(history["refs"])},\n"worlds": {block(history["worlds"])}}}\n')


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--cached', action='store_true', help='reuse build/nasa/ps.json instead of querying NASA')
    args = p.parse_args()
    planets = chunk_of_planet()
    names = {n for n, d in details().items() if d.get('status') in ('confirmed', 'other') and n in planets}
    cache = CACHE / 'ps.json'
    if args.cached:
        saved = json.loads(cache.read_text(encoding='utf-8'))
        rows, retrieved = saved['rows'], saved['retrieved']
    else:
        rows, retrieved = download(names), date.today().isoformat()
        CACHE.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps({'retrieved': retrieved, 'rows': rows}), encoding='utf-8')
    history = build(rows, names, retrieved)
    OUT.write_text(dumps(history), encoding='utf-8', newline='\n')
    found = len(history['worlds'])
    print(f'{OUT.relative_to(ROOT)}: {found} of {len(names)} confirmed map planets, '
          f'{sum(len(w["solutions"]) for w in history["worlds"].values())} solutions, {len(history["refs"])} references.')
    if found < len(names):
        print(f'  not in the ps table under the map\'s name: {len(names) - found} (the audit lists such names)')


if __name__ == '__main__':
    main()
