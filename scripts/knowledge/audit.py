"""The scientific audit (KF-011): the map's exported data against a fresh query of NASA's confirmed-planet table.

    .venv\\Scripts\\python scripts\\knowledge\\audit.py              # query NASA now (TAP), write the audit report
    .venv\\Scripts\\python scripts\\knowledge\\audit.py --cached     # use data/raw/ps_kepler_planets.csv instead
    .venv\\Scripts\\python scripts\\knowledge\\audit.py --print      # print the report, write nothing

It compares only what the map takes from that table (docs/star-map/DATA_DICTIONARY.md): for Kepler's own planets
the mass, discovery year, eccentricity and starlight (their radius, period and temperature come from the KOI
table, so a difference there is counted, not judged); for planets found by other methods, every value. It reports
changed values (NASA's value rounded as the export rounds it), missing values (NASA has one, the map has none),
values NASA no longer gives, Kepler planets NASA lists that the map lacks, and confirmed planets on the map that
NASA's table no longer lists. It changes nothing: the monthly refresh brings NASA's values, and a person reads
the report (knowledge/reports/audits/).
"""

import argparse
import datetime as dt
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'starmap'))
import kb
from enrich import load_systems

ROOT = kb.ROOT
DATA = ROOT / 'web' / 'data'
AUDITS = kb.KNOWLEDGE / 'reports' / 'audits'
CACHED = ROOT / 'data' / 'raw' / 'ps_kepler_planets.csv'
# map field: (NASA column, decimals as exported); None decimals = a whole number
FROM_NASA = {'mass': ('pl_bmasse', 2), 'year': ('disc_year', None), 'ecc': ('pl_orbeccen', 3), 'insol': ('pl_insol', 2)}
FROM_KOI = {'radius': ('pl_rade', 2), 'period': ('pl_orbper', 3), 'teq': ('pl_eqt', 0)}
LIST_AT_MOST = 25
MATCH_ARCSEC = 5.0    # a NASA host this close to a map star is that star


def fresh_table() -> pd.DataFrame:
    from export_starmap import PLANETS_URL  # the same query the export uses
    return pd.read_csv(PLANETS_URL)


def stars(path: Path = DATA / 'systems.js') -> dict:
    """{system name: (ra, dec)} from the map's index."""
    text = path.read_text(encoding='utf-8')
    index = json.loads(text[text.index('=', text.index('window.STARMAP')) + 1:text.rindex(';')])
    col = {c: i for i, c in enumerate(index['columns'])}
    return {s[col['name']]: (s[col['ra']], s[col['dec']]) for s in index['stars']}


def _value(row: pd.Series, col: str, decimals: int | None):
    v = row.get(col)
    if v is None or pd.isna(v):
        return None
    if col == 'pl_orbeccen' and not 0 < v < 1:   # the export keeps only a real eccentricity
        return None
    return int(v) if decimals is None else round(float(v), decimals)


def _is_kepler(row: pd.Series) -> bool:
    return 'kepler' in str(row.get('disc_facility', '')).lower() or str(row['hostname']).startswith(('Kepler-', 'KOI-'))


def by_system(table: pd.DataFrame, where: dict) -> tuple[dict, list]:
    """NASA's rows grouped under the map's system whose star is within MATCH_ARCSEC (NASA names hosts differently:
    Kepler-90 is KOI-351 there), and the rows near no star on the map."""
    names = list(where)
    pos = np.radians(np.array([where[n] for n in names], dtype=float))
    groups: dict = {}
    lonely = []
    for _, r in table.iterrows():
        if str(r['hostname']) in where:   # the same name first: a nearby star moves (Kepler-444: 10 arcsec off)
            groups.setdefault(str(r['hostname']), []).append(r)
            continue
        ra, dec = np.radians(float(r['ra'])), np.radians(float(r['dec']))
        sep = np.degrees(np.arccos(np.clip(np.sin(dec) * np.sin(pos[:, 1])
                                           + np.cos(dec) * np.cos(pos[:, 1]) * np.cos(pos[:, 0] - ra), -1, 1))) * 3600
        i = int(np.argmin(sep))
        if sep[i] <= MATCH_ARCSEC:
            groups.setdefault(names[i], []).append(r)
        else:
            lonely.append(r)
    return groups, lonely


def _match(p: dict, rows: list):
    """Pop the NASA row for this planet: by name, else by a period within 1% (as the export matches)."""
    for i, r in enumerate(rows):
        if str(r['pl_name']) == p['name']:
            return rows.pop(i)
    for i, r in enumerate(rows):
        if p.get('period') and pd.notna(r['pl_orbper']) and abs(r['pl_orbper'] - p['period']) <= 0.01 * p['period']:
            return rows.pop(i)
    return None


def _differs(field: str, ours: float, theirs: float) -> bool:
    """Starlight is exported from the KOI table until NASA's value replaces it, so it may differ by rounding."""
    return abs(ours - theirs) > 0.011 * max(1.0, abs(theirs)) if field == 'insol' else ours != theirs


def compare(systems: dict, table: pd.DataFrame, where: dict) -> dict:
    groups, lonely = by_system(table, where)
    out: dict = {'changed': [], 'missing': [], 'dropped': [], 'koi_differs': 0, 'not_on_map': [], 'not_in_nasa': [],
                 'checked': 0}
    for system, d in sorted(systems.items()):
        rows = list(groups.get(system, []))
        for p in d.get('planets', []):
            if p.get('status') not in ('confirmed', 'other'):
                continue
            row = _match(p, rows)
            name = p['name']
            if row is None:
                out['not_in_nasa'].append(name)
                continue
            out['checked'] += 1
            own = p.get('status') == 'other'   # found by another method: every value comes from NASA's table
            for field, (col, dec) in {**FROM_NASA, **(FROM_KOI if own else {})}.items():
                theirs, ours = _value(row, col, dec), p.get(field)
                if theirs is not None and ours is None:
                    out['missing'].append({'planet': name, 'field': field, 'nasa': theirs})
                elif theirs is None and ours is not None and field != 'insol':   # unmatched: the KOI's starlight
                    out['dropped'].append({'planet': name, 'field': field, 'map': ours})
                elif theirs is not None and ours is not None and _differs(field, ours, theirs):
                    out['changed'].append({'planet': name, 'field': field, 'map': ours, 'nasa': theirs})
            if not own:
                out['koi_differs'] += any(_value(row, c, dd) not in (None, p.get(f)) for f, (c, dd) in FROM_KOI.items())
        out['not_on_map'] += [f"{r['pl_name']} (near {system})" for r in rows if _is_kepler(r)]
    out['not_on_map'] += [f"{r['pl_name']} (near no star on the map)" for r in lonely if _is_kepler(r)]
    out['not_on_map'].sort()
    out['not_in_nasa'].sort()
    return out


def _list(items: list[str]) -> list[str]:
    shown = [f'- {i}' for i in items[:LIST_AT_MOST]]
    return shown + ([f'- ... and {len(items) - LIST_AT_MOST} more'] if len(items) > LIST_AT_MOST else [])


def render(diff: dict, today: str, source: str) -> str:
    out = [f'# Scientific audit, {today}', '',
           (f"The map's data (web/data/) against NASA's confirmed-planet table ({source}): {diff['checked']:,} "
            'planets matched by star position, then by name or period.'), '']
    clean = not any(diff[k] for k in ('changed', 'missing', 'dropped', 'not_on_map', 'not_in_nasa'))
    if clean:
        out += ["No drift: every value the map takes from NASA's table matches it.", '']
    sections = [('changed', 'Values that differ from NASA now',
                 lambda x: f"{x['planet']}: {x['field']} {x['map']:g} on the map, {x['nasa']:g} at NASA"),
                ('missing', 'Missing on the map (NASA has a value)', lambda x: f"{x['planet']}: {x['field']} {x['nasa']:g}"),
                ('dropped', 'Values NASA no longer gives', lambda x: f"{x['planet']}: {x['field']} {x['map']:g} on the map")]
    for key, title, line in sections:
        if diff[key]:
            out += [f'## {title}: {len(diff[key])}', ''] + _list([line(x) for x in diff[key]]) + ['']
    if diff['not_on_map']:
        out += [f"## Kepler planets in NASA's table that the map lacks: {len(diff['not_on_map'])}", '',
                '(a new confirmation, or a host the export could not match to a Kepler star)', '']
        out += _list(diff['not_on_map']) + ['']
    if diff['not_in_nasa']:
        out += [f"## Confirmed on the map, not in NASA's table under that name: {len(diff['not_in_nasa'])}", '',
                '(a rename, or NASA retracted it: check before the next refresh)', ''] + _list(diff['not_in_nasa']) + ['']
    out += [(f"For information: {diff['koi_differs']:,} of Kepler's planets have a radius, period or temperature in the "
             "KOI table (which the map uses) that differs from NASA's composite value. That is expected: they are two "
             'different fits.'), '',
            'Generated by `scripts/knowledge/audit.py`; it changes nothing.', '']
    return '\n'.join(out)


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--cached', action='store_true', help=f'use {CACHED.relative_to(ROOT)} instead of a fresh query')
    parser.add_argument('--print', action='store_true', help='print the report, write nothing')
    args = parser.parse_args(argv)
    table = pd.read_csv(CACHED) if args.cached else fresh_table()
    today = dt.date.today().isoformat()
    report = render(compare(load_systems(DATA / 'details'), table, stars()), today,
                    'the cached download' if args.cached else 'queried just now')
    if args.print:
        print(report)
        return
    AUDITS.mkdir(parents=True, exist_ok=True)
    path = AUDITS / f'AUDIT-{today}.md'
    path.write_text(report, encoding='utf-8', newline='\n')
    print(f'Wrote {path.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
