"""HX-2: NASA's NSSDCA record for every explorer beyond Earth orbit -> knowledge/exploration/nssdca.json.

    .venv\\Scripts\\python scripts\\knowledge\\fetch_explorer_records.py            # fetch the records not yet saved
    .venv\\Scripts\\python scripts\\knowledge\\fetch_explorer_records.py --refresh  # fetch every record again

NASA's Space Science Data Coordinated Archive keys its records by COSPAR id, and GCAT gives each craft's COSPAR id
(knowledge/exploration/craft.json), so the two are joined on that identifier, never on a name. A record is kept
only if its launch date agrees with GCAT's; one that disagrees is set aside for a person, and an id the catalogue
answers with an error page for is listed as unanswered,
never guessed (the catalogue errs on some records every time, so they are asked again only with --refresh). Kept per record: its title, launch
date, vehicle, site, mass and funding agencies; no people (the SPACECRAFT page's records, fetch_craft_facts.py,
credit the teams). Trust level auto: NASA's own catalogue. Polite to NASA's server: one record every few seconds,
and records already saved are not asked for again, so an interrupted run resumes.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import fetch_craft_facts as nssdca

SRC = ROOT / 'knowledge' / 'exploration' / 'craft.json'
OUT = ROOT / 'knowledge' / 'exploration' / 'nssdca.json'


def download(cospar: str) -> str:
    """One record's page, asked once (the catalogue's error pages repeat), then a pause polite to NASA's server."""
    with urllib.request.urlopen(nssdca.PAGE.format(cospar), timeout=120) as r:   # fixed https host (NASA)
        page = r.read().decode('utf-8', errors='replace')
    time.sleep(2)
    return page


def wanted() -> dict[str, str]:
    """COSPAR id -> GCAT launch date, for every craft beyond Earth orbit that has one (each id once)."""
    craft = json.loads(SRC.read_text(encoding='utf-8'))['craft']
    out: dict[str, str] = {}
    for c in craft:
        cospar = c['ids'].get('cospar')
        if c['where'] == 'beyond Earth orbit' and cospar and cospar not in out:
            out[cospar] = c['launched'] or ''
    return out


def record(page: str, cospar: str) -> dict | None:
    rec = nssdca.parse(page) if page else None
    if not rec or not rec['title']:
        return None
    f = rec['facts']
    return {'title': rec['title'], 'launched': f.get('Launch Date'), 'vehicle': f.get('Launch Vehicle'),
            'site': f.get('Launch Site'), 'mass': f.get('Mass'), 'agencies': rec['agencies'],
            'url': nssdca.PAGE.format(cospar)}


def main(argv=None) -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--refresh', action='store_true', help='ask for every record again')
    p.add_argument('--limit', type=int, default=0, help='ask for at most this many records (0: all)')
    args = p.parse_args(argv)
    saved = json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() and not args.refresh else {}
    records: dict = saved.get('records', {})
    unanswered: list = saved.get('unanswered', [])
    want = wanted()
    todo = [c for c in want if c not in records and c not in unanswered]
    if args.limit:
        todo = todo[:args.limit]
    for k, cospar in enumerate(todo, 1):
        try:
            rec = record(download(cospar), cospar)   # its errors repeat: asked again on --refresh
        except OSError as e:   # one failure must not lose the rest; it is asked for again next run
            print(f'  {cospar}: {e}')
            continue
        if rec:
            records[cospar] = rec
        else:
            unanswered.append(cospar)
        if k % 25 == 0:
            print(f'  {k} of {len(todo)}')
            write(records, unanswered, want)
    write(records, unanswered, want)


def write(records: dict, unanswered: list, want: dict) -> None:
    mismatched = sorted(c for c, r in records.items() if want.get(c) and r['launched'] != want[c])
    OUT.write_text(json.dumps({
        'source': 'NASA NSSDCA Master Catalog (nssdc.gsfc.nasa.gov/nmc), joined to GCAT by COSPAR id',
        'retrieved': datetime.now(UTC).date().isoformat(),
        'records': dict(sorted(records.items())), 'unanswered': sorted(set(unanswered)),
        'launch_date_differs': mismatched,   # kept for a person to look at; never shown as a match
    }, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'{OUT.relative_to(ROOT).as_posix()}: {len(records)} records, {len(set(unanswered))} ids the catalogue answered with an error page (asked again with --refresh), '
          f'{len(mismatched)} whose launch date differs from GCAT')


if __name__ == '__main__':
    main()
