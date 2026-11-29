"""The Knowledge Foundations run: compute, validate, then swap in or roll back (docs/plans/KNOWLEDGE_FOUNDATIONS.md).

    .venv\\Scripts\\python scripts\\knowledge\\run_foundations.py              # a full run
    .venv\\Scripts\\python scripts\\knowledge\\run_foundations.py --dry-run    # compute and validate, write nothing
    .venv\\Scripts\\python scripts\\knowledge\\run_foundations.py --tests      # also run the knowledge tests

Safe by construction: it builds, compares and reports; it never invents, publishes or rewrites science.
- Stage 1, snapshot: the run id, the time, the commit, a hash of the reviewed knowledge (planet-knowledge/,
  sources/, schema/) and of the map's data.
- Stage 2, jobs, into a staging folder: similar worlds, significance, Star Gazer's and Colossus's notes (generated/),
  the Researcher Journal (append only) and the debates (a settled one is never changed).
- Stage 3, validation: the map's data carries every planet's name, status, radius and period fields, no duplicate names; the
  whole staged store passes kb.check(); the reviewed knowledge is byte for byte unchanged.
- Stage 4, swap in, and with --tests run the knowledge tests; any failure restores the previous files.
Every run writes its report to knowledge/reports/runs/ (a failure report when it rolls back). It never commits:
a person reviews the diff and merges (decision 1). It never touches player progress.
"""

import argparse
import datetime as dt
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import engines as E
import kb
from enrich import load_systems

ROOT = kb.ROOT
DATA = ROOT / 'web' / 'data'
OUTPUTS = ('generated', 'researcher-journal', 'debates')    # the only folders a run writes
REVIEWED = ('planet-knowledge', 'sources', 'schema')        # never written by a run
REQUIRED = ('name', 'status', 'radius', 'period')
TESTS = ('tests/test_knowledge.py', 'tests/test_knowledge_foundations.py', 'tests/test_knowledge_audits.py')


def reviewed_hash(store: Path) -> str:
    """One hash over every reviewed folder: the snapshot a run must leave unchanged."""
    return kb.hashlib.sha256(''.join(kb.tree_hash(store / f) for f in REVIEWED).encode()).hexdigest()


def read_resolutions(path: Path = DATA / 'resolutions.js') -> dict:
    if not path.exists():
        return {}
    text = path.read_text(encoding='utf-8')
    return kb.json.loads(text[text.index('{'):text.rindex('}') + 1]).get('resolved', {})


def data_problems(planets: list[dict]) -> list[str]:
    problems, names = [], set()
    for p in planets:
        missing = [k for k in REQUIRED if k not in p] + [k for k in ('name', 'status') if not p.get(k)]
        if missing:   # a value may be null (NASA has none); the field itself must be in the export
            problems.append(f"{p.get('name') or p.get('koi')}: missing NASA fields {missing}")
        if p.get('name') in names:
            problems.append(f"{p['name']}: duplicate planet name in the map's data")
        names.add(p.get('name'))
    return problems


def compute(planets: list[dict], resolutions: dict, store: Path) -> dict:
    """The generated files' contents, keyed by planet name."""
    confirmed = [p for p in planets if p.get('status') == 'confirmed']
    index, giants = E.Index(confirmed), E.giant_index(confirmed)
    similar, significance, notes = {}, {}, {}
    for p in planets:
        sims = E.similar_by(p, confirmed, 3, index)
        most = E.most_similar(p, confirmed, 5, index)
        if most:
            sims['most'] = most
        if sims:
            similar[p['name']] = sims
        facts = kb.read_json(store / 'planet-knowledge' / f"{kb.slug(p['name'])}.json")
        sig = E.significance(p, confirmed, facts)
        if sig['classification']:
            significance[p['name']] = sig
        entry: dict = {'starGazer': E.star_gazer_notes(p, resolutions)}
        e = E.esi(p)
        if e is not None:
            entry['esi'] = e
        labels = E.giant_class(p)
        if labels:
            entry['giantClass'] = labels
        review = E.colossus_review(p, confirmed, 3, giants)
        if review:
            entry['colossus'] = review
        notes[p['name']] = entry
    return {'similar-worlds.json': similar, 'significance.json': significance, 'notes.json': notes}


def stage(store: Path, staging: Path, planets: list[dict], resolutions: dict, today: str) -> dict:
    """Copy the store into staging and run every job there. Returns counts for the report."""
    shutil.copytree(store, staging, dirs_exist_ok=True)
    generated = compute(planets, resolutions, store)
    for name, data in generated.items():
        kb.write_json(staging / 'generated' / name, data)
    new = kb.journal_entries(planets, resolutions)
    added = 0
    for month in sorted({e['created_at'][:7] for e in new}):
        path = staging / 'researcher-journal' / f'{month}.json'
        old = kb.read_json(path, [])
        merged = kb.merge_journal(old, [e for e in new if e['created_at'].startswith(month)])
        added += len(merged) - len(old)
        kb.write_json(path, merged)
    old_debates = kb.read_json(store / 'debates' / 'debates.json', [])
    debates = kb.debates(planets, resolutions, old_debates)
    kb.write_json(staging / 'debates' / 'debates.json', debates)
    return {'worlds': len(planets), 'with similar worlds': len(generated['similar-worlds.json']),
            'with a significance class': len(generated['significance.json']),
            'Colossus reviews': sum('colossus' in n for n in generated['notes.json'].values()),
            'journal entries added': added, 'debates': len(debates),
            'debates open': sum(not d['resolved'] for d in debates), 'run date': today}


def swap(staging: Path, store: Path, backup: Path) -> None:
    for name in OUTPUTS:
        if (store / name).exists():
            shutil.copytree(store / name, backup / name)
            shutil.rmtree(store / name)
        if (staging / name).exists():
            shutil.copytree(staging / name, store / name)


def restore(store: Path, backup: Path) -> None:
    for name in OUTPUTS:
        if (store / name).exists():
            shutil.rmtree(store / name)
        if (backup / name).exists():
            shutil.copytree(backup / name, store / name)


def git_sha() -> str:
    try:
        return subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT, capture_output=True, text=True,
                              check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return 'unknown'


def report(store: Path, run_id: str, snap: dict, ok: bool, lines: list[str], counts: dict, review: list[str],
           cover: list[str] | None = None) -> Path:
    path = store / 'reports' / 'runs' / f"{run_id}{'' if ok else '-FAILED'}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    out = [f'# {run_id}: {"done" if ok else "ROLLED BACK"}', '',
           (f"Commit {snap['commit']}, started {snap['started']}. Reviewed knowledge hash {snap['reviewed'][:12]}, "
            f"map data hash {snap['data'][:12]}."), '']
    if counts:
        out += ['## What it computed', '', '| | |', '|---|---|'] + [f'| {k} | {v} |' for k, v in counts.items()] + ['']
    if cover:
        out += ['## World coverage', ''] + cover + ['']
    out += ['## Problems' if not ok else '## Checks', ''] + [f'- {x}' for x in lines or ['all passed']] + ['']
    if review:
        out += ['## For a person to review', ''] + [f'- {x}' for x in review] + ['']
    out += ['Nothing here was published or committed; nothing in planet-knowledge/ or sources/ was changed.', '']
    path.write_text('\n'.join(out), encoding='utf-8', newline='\n')
    return path


def run(store: Path = kb.KNOWLEDGE, data: Path = DATA, dry_run: bool = False, tests: bool = False,
        now: dt.datetime | None = None) -> tuple[bool, Path | None]:
    now = now or dt.datetime.now(dt.timezone.utc)
    run_id = f"KF-{now:%Y%m%dT%H%M%SZ}"
    snap = {'commit': git_sha(), 'started': now.isoformat(timespec='seconds'),
            'reviewed': reviewed_hash(store), 'data': kb.tree_hash(data)}
    planets = E.everything(load_systems(data / 'details'))
    resolutions = read_resolutions(data / 'resolutions.js')
    problems = data_problems(planets)
    counts: dict = {}
    with tempfile.TemporaryDirectory() as tmp:
        staging, backup = Path(tmp) / 'staging', Path(tmp) / 'backup'
        if not problems:
            counts = stage(store, staging, planets, resolutions, now.date().isoformat())
            problems = kb.check(staging, {p['name'] for p in planets})
            if reviewed_hash(staging) != snap['reviewed']:
                problems.append('a job changed reviewed knowledge')
        still_open = [d for d in kb.read_json(staging / 'debates' / 'debates.json', []) if not d['resolved']]
        review = [f"{d['entity_id']}: Star Gazer says {d['star_gazer_position']['call']}, Colossus says "
                  f"{d['colossus_position']['call']} (open debate)"
                  for d in still_open[:25]]
        if len(still_open) > 25:
            review.append(f'... and {len(still_open) - 25} more open debates (knowledge/debates/debates.json)')
        if dry_run:
            for line in problems or ['dry run: all checks passed, nothing written']:
                print(line)
            print(counts)
            return not problems, None
        if not problems:
            swap(staging, store, backup)
            if tests:
                result = subprocess.run([sys.executable, '-m', 'pytest', '-q', *TESTS], check=False, cwd=ROOT)
                if result.returncode != 0:
                    restore(store, backup)
                    problems.append('the knowledge tests failed: the previous files were restored')
        cover = kb.coverage_lines(kb.coverage(staging, len(planets))) if counts else None
        path = report(store, run_id, snap, not problems, problems, counts, review, cover)
    return not problems, path


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--dry-run', action='store_true', help='compute and validate, write nothing')
    parser.add_argument('--tests', action='store_true', help='run the knowledge tests after swapping in')
    args = parser.parse_args(argv)
    ok, path = run(dry_run=args.dry_run, tests=args.tests)
    if path:
        print(f"{'Done' if ok else 'Rolled back'}: {path.relative_to(ROOT)}")
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
