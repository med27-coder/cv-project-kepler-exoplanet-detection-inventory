"""The knowledge store (Knowledge Foundations KF-001 to KF-005, KF-012): load, check and compose knowledge/.

    .venv\\Scripts\\python scripts\\knowledge\\kb.py check            # validate everything under knowledge/
    .venv\\Scripts\\python scripts\\knowledge\\kb.py show "Kepler-22 b"  # one world's composed PlanetKnowledge

Repository files, universe data only (never the players' database). The rules it enforces:
- every record matches its schema in knowledge/schema/;
- every fact, journal entry, revision and debate names a source in knowledge/sources/registry.json;
- a fact from a suggestion-only source (forums, community, players) is never approved; a fact from a source that
  needs review is approved only with a review date;
- ids are unique across the store; a world's file is named after its planet;
- nothing is deleted: records move to deprecated, superseded or archived.
"""

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
KNOWLEDGE = ROOT / 'knowledge'
SCHEMAS = ('source', 'planet', 'journal', 'revision', 'debate', 'snapshot')
SECTIONS = ('summary', 'discoveryStory', 'scientificImportance', 'interestingFacts', 'researchTimeline',
            'starGazerNotes', 'colossusNotes')
CONFIDENCE = {'high': 1.0, 'medium': 0.6, 'low': 0.3}
COLOSSUS_THRESHOLD = 0.5            # as registered (web/src/48d-models.js)
LIVE = ('pending', 'approved', 'needs-research')


def slug(name: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def validator(name: str, root: Path = KNOWLEDGE) -> Draft202012Validator:
    schema = json.loads((root / 'schema' / f'{name}.schema.json').read_text(encoding='utf-8'))
    return Draft202012Validator(schema, format_checker=FormatChecker())


def read_json(path: Path, default: Any = None) -> Any:
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else default


def write_json(path: Path, data) -> None:
    """Stable, diff-friendly JSON: a dict of records is written one record per line."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, dict) and data and all(isinstance(v, dict) for v in data.values()):
        body = ',\n'.join(f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False, sort_keys=True)}'
                          for k, v in sorted(data.items()))
        text = '{\n' + body + '\n}\n'
    else:
        text = json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + '\n'
    path.write_text(text, encoding='utf-8', newline='\n')


def load_sources(root: Path = KNOWLEDGE) -> dict:
    return {s['id']: s for s in read_json(root / 'sources' / 'registry.json', [])}


def planet_files(root: Path = KNOWLEDGE) -> list[Path]:
    return sorted((root / 'planet-knowledge').glob('*.json'))


def month_files(folder: Path) -> list[Path]:
    return sorted(folder.glob('[0-9][0-9][0-9][0-9]-[0-9][0-9].json'))


def new_planet(planet_id: str, system: str) -> dict:
    """An empty PlanetKnowledge record (knowledge/templates/planet.json): no facts until a person writes them."""
    return {'planetId': planet_id, 'system': system, **{s: [] for s in SECTIONS}, 'sources': [],
            'confidenceScore': None, 'reviewStatus': 'draft', 'lastReviewed': None, 'revisionCount': 0}


def confidence_score(doc: dict) -> float | None:
    """0 to 100: the mean confidence of the approved facts, or None when there are none."""
    marks = [CONFIDENCE[f['confidence']] for s in SECTIONS for f in doc.get(s, []) if f['review_status'] == 'approved']
    return round(100 * sum(marks) / len(marks), 1) if marks else None


def _errors(v: Draft202012Validator, record, where: str) -> list[str]:
    return [f'{where}: {e.message} (at {"/".join(map(str, e.absolute_path)) or "top"})'
            for e in sorted(v.iter_errors(record), key=lambda e: list(map(str, e.absolute_path)))]


def check(root: Path = KNOWLEDGE, planet_names: set | None = None) -> list[str]:
    """Every problem in the store, as readable lines; an empty list means it is sound."""
    problems: list[str] = []
    v = {name: validator(name, root) for name in SCHEMAS}
    raw_sources = read_json(root / 'sources' / 'registry.json', [])
    sources: dict = {}
    for s in raw_sources:
        problems += _errors(v['source'], s, f"source {s.get('id')}")
        if s.get('id') in sources:
            problems.append(f"source {s['id']}: duplicate id")
        sources[s.get('id')] = s
    seen: set = set()

    def unique(rid, where):
        if rid in seen:
            problems.append(f'{where}: duplicate id {rid}')
        seen.add(rid)

    def known_source(sid, where):
        if sid not in sources:
            problems.append(f'{where}: unknown source {sid!r}')
            return None
        return sources[sid]

    for path in planet_files(root):
        doc = read_json(path)
        where = f'planet-knowledge/{path.name}'
        problems += _errors(v['planet'], doc, where)
        if not isinstance(doc, dict) or 'planetId' not in doc:
            continue
        if path.stem != slug(doc['planetId']):
            problems.append(f"{where}: file name should be {slug(doc['planetId'])}.json")
        if planet_names is not None and doc['planetId'] not in planet_names:
            problems.append(f"{where}: {doc['planetId']!r} is not a planet on the map (orphaned record)")
        texts: set = set()
        for section in SECTIONS:
            for f in doc.get(section, []):
                fw = f"{where} {f.get('id')}"
                unique(f.get('id'), fw)
                src = known_source(f.get('source_id'), fw)
                if src and f.get('review_status') == 'approved':
                    if src['trust_level'] == 'suggestion':
                        problems.append(f'{fw}: a suggestion-only source can never support an approved fact')
                    if src['trust_level'] == 'review' and not f.get('last_reviewed'):
                        problems.append(f'{fw}: approved from a source that needs review, but no review date')
                if f.get('review_status') in LIVE:
                    key = (section, f.get('fact', '').strip().lower())
                    if key in texts:
                        problems.append(f'{fw}: the same fact twice in {section}')
                    texts.add(key)
        cited = {f.get('source_id') for s in SECTIONS for f in doc.get(s, [])}
        if set(doc.get('sources', [])) != cited:
            problems.append(f'{where}: "sources" should list exactly the sources its facts cite {sorted(cited)}')
        if doc.get('confidenceScore') != confidence_score(doc):
            problems.append(f'{where}: confidenceScore should be {confidence_score(doc)}')
        if doc.get('reviewStatus') == 'reviewed' and not doc.get('lastReviewed'):
            problems.append(f'{where}: reviewed without a lastReviewed date')
    for folder, schema in (('researcher-journal', 'journal'), ('revisions', 'revision'), ('snapshots', 'snapshot')):
        for path in month_files(root / folder):
            for rec in read_json(path, []):
                where = f"{folder}/{path.name} {rec.get('id')}"
                problems += _errors(v[schema], rec, where)
                unique(rec.get('id'), where)
                src = known_source(rec.get('source_id'), where)
                date = rec.get('created_at') or rec.get('date') or ''
                if not date.startswith(path.stem):
                    problems.append(f'{where}: dated {date}, filed under {path.stem}')
                if schema == 'journal' and rec.get('published') and src and src['trust_level'] != 'auto':
                    problems.append(f'{where}: published from a source that needs review')
    for rec in read_json(root / 'debates' / 'debates.json', []):
        where = f"debates {rec.get('id')}"
        problems += _errors(v['debate'], rec, where)
        unique(rec.get('id'), where)
        known_source(rec.get('source_id'), where)
        if rec.get('resolved') != (rec.get('winner') is not None or rec.get('ruling') is not None):
            problems.append(f'{where}: resolved must match having a ruling')
    return problems


def call(score: float, threshold: float) -> str:
    return 'planet' if score >= threshold else 'not a planet'


def journal_entries(planets: list[dict], resolutions: dict) -> list[dict]:
    """KF-004: the journal entries NASA's rulings imply (RECLASSIFICATION by the archivist; PREDICTION_SETTLEMENT by
    Star Gazer and, on giants, Colossus). The same data always gives the same ids, so re-running adds nothing."""
    by_koi = {p.get('koi'): p for p in planets}
    out = []
    for koi, (ruling, date) in sorted(resolutions.items()):
        p = by_koi.get(koi)
        name = p['name'] if p else koi
        base = {'entity_type': 'candidate', 'entity_id': koi, 'confidence': 'high', 'created_at': date,
                'published': True, 'status': 'active'}
        out.append({**base, 'id': f'J-{date}-{slug(koi)}-reclassification', 'entry_type': 'RECLASSIFICATION',
                    'researcher': 'archivist', 'source_id': 'kepler-koi-cumulative',
                    'title': f'{name}: NASA rules it {ruling}',
                    'summary': f'NASA changed {koi} from candidate to {ruling}.',
                    'details': {'before': 'candidate', 'after': ruling}})
        for who, field, threshold, source in (('star-gazer', 'sg', 0.5, 'star-gazer-v3'),
                                              ('colossus', 'cg', COLOSSUS_THRESHOLD, 'colossus')):
            score = (p or {}).get(field)
            if not isinstance(score, (int, float)):
                continue
            if field == 'sg':   # Star Gazer's own threshold decision, as exported
                mine = 'planet' if (p or {}).get('sg_planet') else 'not a planet'
            else:
                mine = call(score, threshold)
            right = (mine == 'planet') == (ruling == 'confirmed')
            out.append({**base, 'id': f'J-{date}-{slug(koi)}-{who}-settlement', 'entry_type': 'PREDICTION_SETTLEMENT',
                        'researcher': who, 'source_id': source,
                        'title': f"{name}: {'called right' if right else 'called wrong'}",
                        'summary': f'Scored {score:.0%} ({mine}); NASA ruled it {ruling}.',
                        'details': {'score': score, 'call': mine, 'ruling': ruling, 'right': right}})
    return out


def merge_journal(existing: list[dict], new: list[dict]) -> list[dict]:
    """Append only: an entry already in the journal is never rewritten or removed."""
    ids = {e['id'] for e in existing}
    return sorted(existing + [e for e in new if e['id'] not in ids], key=lambda e: (e['created_at'], e['id']))


def debates(planets: list[dict], resolutions: dict, existing: list[dict]) -> list[dict]:
    """KF-005: a debate for every candidate where Star Gazer's and Colossus's calls differ; NASA's ruling settles
    it. A settled debate is never reopened or changed."""
    out = {d['entity_id']: d for d in existing}
    for p in planets:
        koi, sg, cg = p.get('koi'), p.get('sg'), p.get('cg')
        if not isinstance(sg, (int, float)) or not isinstance(cg, (int, float)):
            continue
        sg_call = 'planet' if p.get('sg_planet') else 'not a planet'
        cg_call = call(cg, COLOSSUS_THRESHOLD)
        if sg_call == cg_call or (koi in out and out[koi]['resolved']):
            continue
        d = out.get(koi) or {'id': f'D-{slug(str(koi))}', 'entity_id': koi, 'winner': None, 'resolved': False,
                             'resolved_at': None, 'ruling': None, 'source_id': 'kepler-koi-cumulative'}
        d['star_gazer_position'] = {'call': sg_call, 'score': sg}
        d['colossus_position'] = {'call': cg_call, 'score': cg}
        out[koi] = d
    for koi, d in out.items():
        if not d['resolved'] and koi in resolutions:
            ruling, date = resolutions[koi]
            planet = ruling == 'confirmed'
            d.update(resolved=True, resolved_at=date, ruling=ruling,
                     winner='star-gazer' if (d['star_gazer_position']['call'] == 'planet') == planet else 'colossus')
    return sorted(out.values(), key=lambda d: d['id'])


def compose(planet_id: str, system: str, root: Path = KNOWLEDGE) -> dict:
    """The whole PlanetKnowledge record: the reviewed file (or an empty one) with the generated parts joined."""
    doc = read_json(root / 'planet-knowledge' / f'{slug(planet_id)}.json') or new_planet(planet_id, system)
    gen = root / 'generated'
    similar = (read_json(gen / 'similar-worlds.json', {}) or {}).get(planet_id, {})
    sig = (read_json(gen / 'significance.json', {}) or {}).get(planet_id)
    notes = (read_json(gen / 'notes.json', {}) or {}).get(planet_id, {})
    doc = {**doc, 'similarWorlds': similar, 'generatedNotes': notes}
    if sig:
        doc['significance'] = sig
    return doc


def _approved(doc: dict, section: str) -> bool:
    return any(f['review_status'] == 'approved' for f in doc.get(section, []))


def coverage(root: Path = KNOWLEDGE, worlds: int | None = None) -> list[tuple[str, int, int]]:
    """The World Coverage Dashboard: (what, how many worlds, out of) for every planet and candidate on the map.
    Counted from the files only, so the numbers are what is really there."""
    notes = read_json(root / 'generated' / 'notes.json', {})
    total = worlds if worlds is not None else len(notes)
    docs = [read_json(p) for p in planet_files(root)]
    return [('computed knowledge (similar worlds, significance, notes)', len(notes), total),
            ("numbers from NASA's archives", total, total),
            ("Star Gazer's computed notes", sum('starGazer' in n for n in notes.values()), total),
            ("Colossus's computed reviews", sum('colossus' in n for n in notes.values()), total),
            ('a knowledge record started', len(docs), total),
            ('at least one approved, sourced fact', sum(any(_approved(d, s) for s in SECTIONS) for d in docs), total),
            ('an approved discovery story', sum(_approved(d, 'discoveryStory') for d in docs), total),
            ("approved Star Gazer's notes", sum(_approved(d, 'starGazerNotes') for d in docs), total),
            ("approved Colossus's notes", sum(_approved(d, 'colossusNotes') for d in docs), total),
            ('reviewed by a person', sum(d.get('reviewStatus') == 'reviewed' for d in docs), total)]


def coverage_lines(rows: list[tuple[str, int, int]]) -> list[str]:
    return ['| Worlds with | Count | Share |', '|---|---|---|'] + [
        f'| {what} | {n:,} / {total:,} | {(n / total if total else 0):.0%} |' for what, n, total in rows]


def model_record(root: Path = KNOWLEDGE) -> dict:
    """{model: {'right': n, 'wrong': n}} from every settled prediction in the Researcher Journal (all months)."""
    out = {m: {'right': 0, 'wrong': 0} for m in ('star-gazer', 'colossus')}
    for path in month_files(root / 'researcher-journal'):
        for e in read_json(path, []):
            if e.get('entry_type') == 'PREDICTION_SETTLEMENT' and e.get('researcher') in out:
                out[e['researcher']]['right' if e['details']['right'] else 'wrong'] += 1
    return out


def tree_hash(folder: Path) -> str:
    """One hash over every file under a folder (names and contents): the run's snapshot of reviewed knowledge."""
    h = hashlib.sha256()
    if folder.exists():
        for f in sorted(p for p in folder.rglob('*') if p.is_file()):
            h.update(f.relative_to(folder).as_posix().encode())
            h.update(f.read_bytes())
    return h.hexdigest()


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest='cmd', required=True)
    sub.add_parser('check', help='validate everything under knowledge/')
    sub.add_parser('coverage', help='the World Coverage Dashboard: how many worlds have each kind of knowledge')
    show = sub.add_parser('show', help="print one world's composed record")
    show.add_argument('planet')
    show.add_argument('--system', default='')
    args = parser.parse_args(argv)
    if args.cmd == 'check':
        problems = check()
        print('\n'.join(problems) if problems else 'knowledge/ is sound.')
        sys.exit(1 if problems else 0)
    if args.cmd == 'coverage':
        print('\n'.join(coverage_lines(coverage())))
        return
    print(json.dumps(compose(args.planet, args.system), indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
