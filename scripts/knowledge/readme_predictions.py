"""The README's "open predictions" box, kept current by the monthly refresh.

    .venv\\Scripts\\python scripts\\knowledge\\readme_predictions.py           # rewrite the box
    .venv\\Scripts\\python scripts\\knowledge\\readme_predictions.py --check   # fail if it is out of date (CI)

Reads web/data/journal.js (export_journal.py) and rewrites the lines between the README's
<!-- predictions:start --> and <!-- predictions:end --> markers: how many candidates each model scored and when,
its record on NASA's rulings so far, zero included, and the date of the map's data (web/data/systems.js). It writes README.md and, where it exists, the README's
template (build/readme/README.template.md, git-ignored, so only in a local checkout).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
JOURNAL = ROOT / 'web' / 'data' / 'journal.js'
SYSTEMS = ROOT / 'web' / 'data' / 'systems.js'
READMES = [ROOT / 'README.md', ROOT / 'build' / 'readme' / 'README.template.md']
BLOCK = re.compile(r'(<!-- predictions:start -->\n).*?(<!-- predictions:end -->)', re.DOTALL)
SITE = 'https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/'


def journal() -> dict:
    m = re.search(r'window\.STARMAP_JOURNAL = (\{.*\});\s*$', JOURNAL.read_text(encoding='utf-8'), re.DOTALL)
    if not m:
        sys.exit(f'{JOURNAL} is not the journal export: run scripts/knowledge/export_journal.py.')
    return json.loads(m.group(1))


def exported() -> dt.date:
    """The date the map's data was last exported from NASA's archive (export_starmap.py stamps it)."""
    with SYSTEMS.open(encoding='utf-8') as f:
        m = re.search(r'"exported":"(\d{4}-\d{2}-\d{2})"', f.read(4096))
    if not m:
        sys.exit(f'{SYSTEMS} has no "exported" date: run scripts/starmap/export_starmap.py.')
    return dt.date.fromisoformat(m.group(1))


def nice(d: dt.date) -> str:
    return f'{d.day} {d:%B %Y}'


def record(model: dict) -> str:
    right, wrong = model['right'], model['wrong']
    return f'{right} right, {wrong} wrong' if right + wrong else 'none settled yet'


def box(j: dict, data_date: dt.date) -> str:
    date = nice(dt.date.fromisoformat(j['since']))
    sg, co = j['models']['star-gazer'], j['models']['colossus']
    settled = sum(1 for d in j['debates'] if d[6])
    return (
        '| Star Gazer\'s open predictions | |\n'
        '|:---|:---|\n'
        f'| Candidates scored | **{sg["scored"]:,}** by Star Gazer, {co["scored"]:,} by Colossus (experimental), on {date} |\n'
        f'| NASA rulings since then | **{j["ruled"]:,}** |\n'
        f'| Star Gazer\'s record | {record(sg)} |\n'
        f'| Colossus\'s record | {record(co)} |\n'
        f'| Debates between the two | {len(j["debates"])}, {settled} settled |\n'
        f'| Data from NASA\'s archive as of | {nice(data_date)} |\n'
        '\n'
        f'<sub>Updated by the monthly data refresh from NASA\'s archive. Every prediction, with its date, is in the '
        f'Research Journal ([the map]({SITE}), Galleria, RESEARCH tab).</sub>\n'
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--check', action='store_true', help='fail if a README box is out of date')
    args = parser.parse_args()
    new = box(journal(), exported())
    stale = []
    for path in READMES:
        if not path.exists():
            continue
        text = path.read_text(encoding='utf-8')
        if not BLOCK.search(text):
            sys.exit(f'{path} has no <!-- predictions:start --> ... <!-- predictions:end --> block.')
        updated = BLOCK.sub(lambda m: m.group(1) + new + m.group(2), text, count=1)
        if updated == text:
            continue
        if args.check:
            stale.append(path.name)
        else:
            path.write_text(updated, encoding='utf-8', newline='\n')
            print(f'{path.relative_to(ROOT)} updated')
    if stale:
        sys.exit(f'Out of date: {", ".join(stale)}. Run scripts/knowledge/readme_predictions.py.')


if __name__ == '__main__':
    main()
