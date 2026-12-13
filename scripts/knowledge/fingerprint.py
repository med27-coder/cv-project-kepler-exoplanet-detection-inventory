"""Snapshot fingerprints (OS-3, docs/plans/OBSERVATORY_SOURCES.md): what each NASA table looked like when the map used it.

    .venv\\Scripts\\python scripts\\knowledge\\fingerprint.py          # fingerprint the downloaded tables, record what changed
    .venv\\Scripts\\python scripts\\knowledge\\fingerprint.py --print  # show the latest fingerprint of each table

The map is built from tables downloaded into data/raw/ (and build/nasa/), which git does not keep. So for every such
table this records, in knowledge/snapshots/YYYY-MM.json, the date it was read, its row count, its columns and a
SHA-256 of its content in a fixed order (sorted by its key, so the same data always gives the same fingerprint).
For the tables the map reads row by row it also keeps one short hash per row in knowledge/snapshots/rows/ and lists
which rows were added, removed or changed since the last fingerprint: with git's history of that file, the change
can always be traced to the month and the rows. A table whose fingerprint is unchanged is recorded as checked.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SNAPSHOTS = ROOT / 'knowledge' / 'snapshots'
RAW = ROOT / 'data' / 'raw'
EXAMPLES = 10   # changed keys listed per kind; the counts are always complete

# id, source id (knowledge/sources/registry.json), file, key columns, keep row hashes?
TABLES = (
    ('koi-cumulative', 'kepler-koi-cumulative', RAW / 'koi_cumulative_full.csv', ('kepoi_name',), True),
    ('pscomppars-kepler', 'nasa-exoplanet-archive', RAW / 'ps_kepler_planets.csv', ('pl_name',), True),
    ('keplernames', 'nasa-exoplanet-archive', RAW / 'keplernames.csv', ('kepler_name',), True),
    ('toi-kepler-field', 'nasa-exoplanet-archive', RAW / 'toi_kepler_field.csv', ('toi',), True),
    ('ps-per-paper', 'nasa-exoplanet-archive', ROOT / 'build' / 'nasa' / 'ps.json', ('pl_name', 'pl_refname'), False),
    ('gaia-berger-2020', 'berger-2020-gaia', RAW / 'berger2020_gaia_kepler.csv', ('kepid',), False),
)


def read_table(path: Path) -> tuple[list[dict], str | None]:
    """Its rows as dicts of strings, and the retrieval date it carries (ps.json keeps one), if any."""
    if path.suffix == '.json':
        data = json.loads(path.read_text(encoding='utf-8'))
        if isinstance(data, dict):
            return [{k: '' if v is None else str(v) for k, v in r.items()} for r in data['rows']], data.get('retrieved')
        return [{k: '' if v is None else str(v) for k, v in r.items()} for r in data], None
    with path.open(encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f)), None


def canonical(rows: list[dict], key: tuple[str, ...]) -> tuple[str, dict[str, str]]:
    """(SHA-256 of the whole table, {row key: short hash of the row}), independent of row and column order."""
    columns = sorted({c for r in rows for c in r})
    lines: dict[str, list[str]] = {}
    for r in rows:
        k = ' | '.join(r.get(c, '') for c in key)
        buf = io.StringIO()
        csv.writer(buf, lineterminator='').writerow([r.get(c, '') for c in columns])
        lines.setdefault(k, []).append(buf.getvalue())
    whole = hashlib.sha256()
    whole.update(('\t'.join(columns) + '\n').encode('utf-8'))
    per_row: dict[str, str] = {}
    for k in sorted(lines):
        for line in sorted(lines[k]):
            whole.update((k + '\t' + line + '\n').encode('utf-8'))
        per_row[k] = hashlib.sha256('\n'.join(sorted(lines[k])).encode('utf-8')).hexdigest()[:12]
    return whole.hexdigest(), per_row


def diff(old: dict[str, str], new: dict[str, str]) -> dict[str, list[str]]:
    return {'added': sorted(new.keys() - old.keys()), 'removed': sorted(old.keys() - new.keys()),
            'changed': sorted(k for k in new.keys() & old.keys() if new[k] != old[k])}


def read_rows_file(path: Path) -> dict[str, str]:
    if not path.exists():
        return {}
    return dict(line.split('\t', 1) for line in path.read_text(encoding='utf-8').splitlines() if '\t' in line)


def latest(table: str, folder: Path = SNAPSHOTS, before: str | None = None) -> dict | None:
    """The table's most recent record (only those with an id before `before`, if given)."""
    for path in sorted(folder.glob('[0-9][0-9][0-9][0-9]-[0-9][0-9].json'), reverse=True):
        for rec in sorted(json.loads(path.read_text(encoding='utf-8')), key=lambda r: r['id'], reverse=True):
            if rec['table'] == table and (before is None or rec['id'] < before):
                return rec
    return None


def fingerprint(table: str, source: str, path: Path, key: tuple[str, ...], keep_rows: bool,
                folder: Path = SNAPSHOTS, today: str | None = None) -> dict | None:
    """The snapshot record for one table (None if it has not been downloaded); updates its row-hash file."""
    if not path.exists():
        return None
    rows, retrieved = read_table(path)
    date = retrieved or datetime.fromtimestamp(path.stat().st_mtime, UTC).date().isoformat()
    sha, per_row = canonical(rows, key)
    day = today or datetime.now(UTC).date().isoformat()
    rid = f'S-{day}-{table}'
    again = latest(table, folder)
    if again and again['id'] == rid and again['sha256'] == sha:
        return again   # fingerprinted earlier today, same content: keep that record and what it found
    prev = latest(table, folder, before=rid)
    rec = {'id': rid, 'table': table, 'source_id': source,
           'file': path.relative_to(ROOT).as_posix() if path.is_relative_to(ROOT) else path.name,
           'date': day, 'retrieved': date, 'rows': len(rows),
           'columns': sorted({c for r in rows for c in r}), 'key': list(key), 'sha256': sha,
           'previous': prev['sha256'] if prev else None}
    if keep_rows:
        rows_file = folder / 'rows' / f'{table}.tsv'
        old = read_rows_file(rows_file)
        if old and prev:
            d = diff(old, per_row)
            rec['changes'] = {kind: len(keys) for kind, keys in d.items()}
            rec['examples'] = {kind: keys[:EXAMPLES] for kind, keys in d.items() if keys}
        rows_file.parent.mkdir(parents=True, exist_ok=True)
        rows_file.write_text(''.join(f'{k}\t{per_row[k]}\n' for k in sorted(per_row)), encoding='utf-8', newline='\n')
    rec['status'] = 'first' if not prev else 'unchanged' if prev['sha256'] == sha else 'changed'
    return rec


def record(records: list[dict], folder: Path = SNAPSHOTS) -> Path | None:
    """Files the records under their month; one record per table per day (a rerun replaces it)."""
    if not records:
        return None
    path = folder / f"{records[0]['date'][:7]}.json"
    existing = json.loads(path.read_text(encoding='utf-8')) if path.exists() else []
    ids = {r['id'] for r in records}
    kept = [r for r in existing if r['id'] not in ids] + records
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in kept) + '\n]\n',
                    encoding='utf-8', newline='\n')
    return path


def main(argv=None) -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('--print', action='store_true', help='show the latest fingerprint of each table and stop')
    args = p.parse_args(argv)
    if args.print:
        for table, *_ in TABLES:
            rec = latest(table)
            print(f'{table}: ' + ('never fingerprinted' if not rec else
                  f"{rec['rows']} rows, read {rec['retrieved']}, sha256 {rec['sha256'][:16]}..., {rec['status']}"))
        return
    records = []
    for table, source, path, key, keep in TABLES:
        rec = fingerprint(table, source, path, key, keep)
        if rec is None:
            print(f'{table}: not downloaded ({path.relative_to(ROOT).as_posix()}), skipped')
            continue
        records.append(rec)
        ch = rec.get('changes')
        print(f"{table}: {rec['rows']} rows, read {rec['retrieved']}, {rec['status']}"
              + (f" (added {ch['added']}, removed {ch['removed']}, changed {ch['changed']})" if ch else ''))
    saved = record(records)
    if saved:
        print(f"Recorded in {saved.relative_to(ROOT).as_posix()}")


if __name__ == '__main__':
    main()
