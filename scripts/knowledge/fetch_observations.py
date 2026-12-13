"""Which missions observed each world on the map, mission by mission: knowledge/generated/observations.json (OS-6).

    .venv\\Scripts\\python scripts\\knowledge\\fetch_observations.py [--cached] [--check]

Three public records, each only for what it actually lists (nothing inferred):
- Kepler: the quarters of Kepler data its pipeline searched for each KOI (`koi_quarters` in NASA's cumulative KOI
  table, data/raw/koi_cumulative_full.csv; a 32-digit bit string, Q1 on the left, leading zeros sometimes lost).
- TESS: for each world the map matches to a TESS Object of Interest, the sectors TESS observed it in, the date the
  TOI was alerted and how many follow-up observations the TESS Follow-up Observing Program lists (ExoFOP-TESS,
  NASA's follow-up archive at IPAC/NExScI). A world with no TOI may still have been seen by TESS: we say nothing.
- Gaia: the star's Gaia DR3 source and RUWE (data/raw/gaia_dr3_ruwe.csv, scripts/data/fetch_gaia_ruwe.py). DR3 is
  a fixed release, so when that file is absent (as in the monthly refresh) the previous values are kept.
"""

import argparse
import csv
import io
import json
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DETAILS = ROOT / 'web' / 'data' / 'details'
RAW = ROOT / 'data' / 'raw'
KOI = RAW / 'koi_cumulative_full.csv'
GAIA = RAW / 'gaia_dr3_ruwe.csv'
OUT = ROOT / 'knowledge' / 'generated' / 'observations.json'
CACHE = ROOT / 'build' / 'exofop' / 'toi.json'
EXOFOP = 'https://exofop.ipac.caltech.edu/tess/download_toi.php?sort=toi&output=csv'
CHUNK = re.compile(r'window\.STARMAP_DETAILS\((\d+),(.*)\);\s*$', re.DOTALL)
FOLLOW_UP = ('Time Series Observations', 'Spectroscopy Observations', 'Imaging Observations')


def map_worlds() -> list[tuple[str, int | None, str | None, str | None]]:
    """(name, star's kepid, KOI, TOI) for every planet and candidate the map draws."""
    out = []
    for f in sorted(DETAILS.glob('*.js')):
        m = CHUNK.search(f.read_text(encoding='utf-8'))
        if not m:
            sys.exit(f'{f} is not a detail chunk: run scripts/starmap/export_starmap.py')
        for system in json.loads(m.group(2)).values():
            for p in system['planets']:
                out.append((p['name'], system.get('kepid'), p.get('koi'), p.get('toi')))
    return out


def kepler_quarters() -> dict[str, list[int]]:
    """KOI -> [first quarter, last quarter, quarters searched], from the KOI table's bit string."""
    out = {}
    with KOI.open(encoding='utf-8', newline='') as f:
        for row in csv.DictReader(f):
            bits = (row.get('koi_quarters') or '').strip()
            if not bits:
                continue
            bits = bits.split('.')[0].zfill(32)   # a number in the CSV can lose its leading zeros
            on = [i + 1 for i, b in enumerate(bits) if b == '1']
            if on:
                out[row['kepoi_name']] = [on[0], on[-1], len(on)]
    return out


def download() -> tuple[str, list[dict]]:
    for attempt in range(3):
        try:
            with urllib.request.urlopen(EXOFOP, timeout=300) as r:   # a fixed https address
                text = r.read().decode('utf-8')
            return date.today().isoformat(), list(csv.DictReader(io.StringIO(text)))
        except OSError as err:
            if attempt == 2:
                raise
            print(f'ExoFOP did not answer ({err}); trying again...')
            time.sleep(20 * (attempt + 1))
    raise AssertionError('unreachable')


def tess_records(rows: list[dict]) -> dict[str, list]:
    """'TOI-1234.01' -> [sectors, date alerted, time-series, spectroscopy, imaging follow-up counts]."""
    out = {}
    for r in rows:
        toi = (r.get('TOI') or '').strip()
        if not toi:
            continue
        sectors = sorted({int(s) for s in re.findall(r'\d+', r.get('Sectors') or '')})
        alerted = (r.get('Date TOI Alerted (UTC)') or '')[:10] or None
        counts = [int(float(r.get(k) or 0)) for k in FOLLOW_UP]
        out[f'TOI-{float(toi):.2f}'] = [sectors, alerted, *counts]
    return out


def gaia_records() -> dict[int, list] | None:
    """kepid -> [Gaia DR3 source id (a string: too long for a JS number), RUWE], or None without the file."""
    if not GAIA.exists():
        return None
    out = {}
    with GAIA.open(encoding='utf-8', newline='') as f:
        for row in csv.DictReader(f):
            if row.get('gaia_source_id') and row.get('ruwe'):
                out[int(float(row['kepid']))] = [str(int(float(row['gaia_source_id']))), round(float(row['ruwe']), 2)]
    return out


def build(worlds, quarters, tess, gaia, previous: dict, retrieved: str) -> dict:
    out = {}
    for name, kepid, koi, toi in worlds:
        e: dict = {}
        if koi and koi in quarters:
            e['kepler'] = quarters[koi]
        if toi and toi in tess:
            e['tess'] = [toi, *tess[toi]]
        if gaia is not None:
            if kepid in gaia:
                e['gaia'] = gaia[kepid]
        elif 'gaia' in previous.get(name, {}):
            e['gaia'] = previous[name]['gaia']
        if e:
            out[name] = e
    return {'sources': {'kepler': 'kepler-koi-cumulative', 'tess': 'exofop-tess', 'gaia': 'gaia-dr3'},
            'retrieved': retrieved, 'exofop_url': EXOFOP, 'worlds': out}


def dumps(doc: dict) -> str:
    body = ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in sorted(doc['worlds'].items()))
    head = {k: v for k, v in doc.items() if k != 'worlds'}
    return json.dumps(head)[:-1] + ', "worlds": {\n' + body + '\n}}\n'


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--cached', action='store_true', help="reuse ExoFOP's table from build/exofop/ if it is there")
    p.add_argument('--check', action='store_true', help='fail if the file would change (reads the cache only)')
    args = p.parse_args()
    if not KOI.exists():
        sys.exit(f'{KOI.relative_to(ROOT)} is missing: run python -c "from kepler_cnn import star_gazer as S; S.load_catalog()"')
    if (args.cached or args.check) and CACHE.exists():
        saved = json.loads(CACHE.read_text(encoding='utf-8'))
        retrieved, rows = saved['retrieved'], saved['rows']
    elif args.check:
        sys.exit('No ExoFOP cache in build/exofop/: run the script once without --check.')
    else:
        retrieved, rows = download()
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        CACHE.write_text(json.dumps({'retrieved': retrieved, 'rows': rows}), encoding='utf-8')
    previous = json.loads(OUT.read_text(encoding='utf-8'))['worlds'] if OUT.exists() else {}
    doc = build(map_worlds(), kepler_quarters(), tess_records(rows), gaia_records(), previous, retrieved)
    text = dumps(doc)
    if args.check:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            sys.exit(f'{OUT.relative_to(ROOT)} is out of date: run scripts/knowledge/fetch_observations.py')
        print(f'{OUT.relative_to(ROOT)} is up to date.')
        return
    OUT.write_text(text, encoding='utf-8', newline='\n')
    w = doc['worlds'].values()
    print(f'{OUT.relative_to(ROOT)}: {len(doc["worlds"])} worlds; Kepler quarters for '
          f'{sum("kepler" in e for e in w)}, TESS for {sum("tess" in e for e in w)}, Gaia DR3 for '
          f'{sum("gaia" in e for e in w)} (ExoFOP read {retrieved}).')


if __name__ == '__main__':
    main()
