"""How old is the map's data? Fails when the last successful refresh is too long ago.

    python scripts/data/data_age.py                  # report; fail if older than 45 days
    python scripts/data/data_age.py --max-days 60

Reads the date export_starmap.py stamps into web/data/systems.js ("exported") and the date the Research Journal
counts NASA's rulings from (web/data/journal.js, "since"). The monthly refresh normally keeps the export under
about 35 days old; the weekly nasa-schema workflow runs this so a refresh that fails, or stops being scheduled
(GitHub pauses schedules in a quiet repository), is noticed within a week. Standard library only.
"""
from __future__ import annotations

import argparse
import datetime as dt
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SYSTEMS = ROOT / 'web' / 'data' / 'systems.js'
JOURNAL = ROOT / 'web' / 'data' / 'journal.js'


def stamp(path: Path, key: str) -> dt.date:
    with path.open(encoding='utf-8') as f:
        head = f.read(4096)
    m = re.search(rf'"{key}":"(\d{{4}}-\d{{2}}-\d{{2}})"', head)
    if not m:
        sys.exit(f'{path.relative_to(ROOT)} has no "{key}" date near its start.')
    return dt.date.fromisoformat(m.group(1))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--max-days', type=int, default=45, help='fail when the export is older (default 45)')
    parser.add_argument('--today', type=dt.date.fromisoformat, default=dt.date.today(), help=argparse.SUPPRESS)
    args = parser.parse_args()
    exported, since = stamp(SYSTEMS, 'exported'), stamp(JOURNAL, 'since')
    age = (args.today - exported).days
    print(f'Map data exported {exported} ({age} days ago); NASA rulings counted since {since}.')
    if age > args.max_days:
        sys.exit(f'STALE: the map data is {age} days old (limit {args.max_days}). The monthly refresh '
                 '(data-refresh workflow) has not succeeded since; check its runs.')


if __name__ == '__main__':
    main()
