"""The knowledge report for the monthly data refresh: what NASA's new data changed on the map.

    python scripts/knowledge/knowledge_report.py                    # the working tree's web/data against HEAD
    python scripts/knowledge/knowledge_report.py --before v1.9.9    # against any git ref
    python scripts/knowledge/knowledge_report.py --out body.md      # the pull request's text, report included
    python scripts/knowledge/knowledge_report.py --revisions        # also record each change (knowledge/revisions/)

Run after export_starmap.py and run_foundations.py (.github/workflows/data-refresh.yml). It reports, from the
exported and generated files only: NASA's new rulings on candidates (and whether Star Gazer and Colossus had called
each one right), each model's record over every settled call, newly confirmed planets, new systems, planets or
systems no longer in the data, values that changed by more than CHANGE, the debates opened and settled, the worlds
newly given a significance class, the reviewed facts added, and the World Coverage Dashboard (KF-010). With
--revisions it also records every changed value, before and after, with its source and why (KF-012), in
knowledge/revisions/YYYY-MM.json (append only). It changes nothing else: a person reads it in the pull request
before merging (docs/plans/KNOWLEDGE_AND_RESEARCHERS.md, sections 2 and 10).
"""

import argparse
import datetime as dt
import json
import subprocess
from pathlib import Path

import kb

ROOT = Path(__file__).resolve().parents[2]
DATA = 'web/data'
CHANGE = 0.05            # a value counts as changed past 5%
WATCHED = {'radius': "radius (Earth's)", 'period': 'period (days)', 'insol': 'starlight (Earth = 1)',
           'teq': 'temperature (K)'}
LIST_AT_MOST = 25
# every value a revision records, and which ones a Kepler planet's (KOI's) row in the KOI table supplies
REVISED = {'status': 'status', 'radius': "radius (Earth's)", 'period': 'period (days)', 'teq': 'temperature (K)',
           'insol': 'starlight (Earth = 1)', 'mass': "mass (Earth's)", 'year': 'discovery year', 'ecc': 'eccentricity'}
FROM_KOI_TABLE = {'status', 'radius', 'period', 'teq'}
INTRO = """Automated monthly refresh of the star map data from NASA's Exoplanet Archive, Gaia (Berger et al. 2020)
and JPL Horizons, plus the prediction scoreboard. Review the changes and the knowledge report below, then merge
to publish them.
"""


def parse_js_json(text: str, call: str) -> dict:
    """The JSON object inside a generated data file (`window.X = {...};` or `window.X(n, {...});`)."""
    if call == 'details':
        start = text.index(',', text.index('STARMAP_DETAILS(')) + 1
        return json.loads(text[start:text.rindex(')')])
    start = text.index('=', text.index('STARMAP_RESOLUTIONS')) + 1
    return json.loads(text[start:text.rindex(';')])


def git_show(ref: str, path: str) -> str | None:
    out = subprocess.run(['git', 'show', f'{ref}:{path}'], cwd=ROOT, capture_output=True, text=True,
                         encoding='utf-8', check=False)
    return out.stdout if out.returncode == 0 else None


def git_list(ref: str, folder: str) -> list[str]:
    out = subprocess.run(['git', 'ls-tree', '--name-only', f'{ref}:{folder}'], cwd=ROOT, capture_output=True,
                         text=True, check=False)
    return [f'{folder}/{n}' for n in out.stdout.split() if n.endswith('.js')] if out.returncode == 0 else []


def load(ref: str | None) -> tuple[dict, dict]:
    """(systems, rulings) from a git ref, or from the working tree when ref is None."""
    systems: dict = {}
    if ref is None:
        files = {f'{DATA}/details/{p.name}': p.read_text(encoding='utf-8')
                 for p in sorted((ROOT / DATA / 'details').glob('*.js'))}
        res = (ROOT / DATA / 'resolutions.js').read_text(encoding='utf-8')
    else:
        files = {f: git_show(ref, f) or '' for f in git_list(ref, f'{DATA}/details')}
        res = git_show(ref, f'{DATA}/resolutions.js') or ''
    for text in files.values():
        if text:
            systems.update(parse_js_json(text, 'details'))
    rulings = parse_js_json(res, 'resolutions').get('resolved', {}) if res else {}
    return systems, rulings


def planets(systems: dict) -> dict:
    """{planet name: planet with its system}."""
    return {p['name']: {**p, 'system': s} for s, d in systems.items() for p in d.get('planets', [])}


def compare(before: tuple[dict, dict], after: tuple[dict, dict]) -> dict:
    (sys0, rul0), (sys1, rul1) = before, after
    p0, p1 = planets(sys0), planets(sys1)
    by_koi = {p.get('koi'): p for p in p0.values() if p.get('koi')}
    kois_after = {p.get('koi') for p in p1.values() if p.get('koi')}
    rulings = []
    for koi in sorted(set(rul1) - set(rul0)):
        status, date = rul1[koi][0], rul1[koi][1]
        was = by_koi.get(koi, {})
        sg, cg = was.get('sg_planet'), was.get('cg')
        rulings.append({'koi': koi, 'ruling': status, 'date': date, 'system': was.get('system', ''),
                        'sg_right': None if sg is None else sg == (status == 'confirmed'),
                        'cg_right': None if not isinstance(cg, (int, float))
                        else (cg >= kb.COLOSSUS_THRESHOLD) == (status == 'confirmed')})
    confirmed = sorted(n for n, p in p1.items() if p.get('status') == 'confirmed'
                       and (n not in p0 or p0[n].get('status') != 'confirmed'))
    changed = []
    for n in sorted(set(p0) & set(p1)):
        for k, label in WATCHED.items():
            a, b = p0[n].get(k), p1[n].get(k)
            if isinstance(a, (int, float)) and isinstance(b, (int, float)) and a and abs(b - a) / abs(a) > CHANGE:
                changed.append({'planet': n, 'what': label, 'before': a, 'after': b})
    return {'rulings': rulings, 'confirmed': confirmed,
            'new_systems': sorted(set(sys1) - set(sys0)), 'gone_systems': sorted(set(sys0) - set(sys1)),
            'gone_planets': sorted(n for n in set(p0) - set(p1) if p0[n]['system'] in sys1
                                   and p0[n].get('koi') not in kois_after),   # renamed on confirmation: not gone
            'changed': changed}


def revisions(before: dict, after: dict, today: str) -> list[dict]:
    """KF-012: one applied revision per changed value (NASA's values are auto-trusted), matched by KOI id when
    there is one, since a planet is renamed when NASA confirms it."""
    def keyed(systems: dict) -> dict:
        return {p.get('koi') or n: p for n, p in planets(systems).items()}
    k0, k1 = keyed(before), keyed(after)
    out = []
    for key in sorted(set(k0) & set(k1)):
        a, b = k0[key], k1[key]
        is_koi = bool(b.get('koi')) and b.get('status') != 'other'
        for field, label in REVISED.items():
            if a.get(field) == b.get(field):
                continue
            out.append({'id': f"R-{today}-{kb.slug(b['name'])}-{kb.slug(field)}", 'entity_id': b['name'],
                        'field': field, 'before': a.get(field), 'after': b.get(field), 'date': today,
                        'why': f"NASA's monthly data: {label} updated",
                        'source_id': 'kepler-koi-cumulative' if is_koi and field in FROM_KOI_TABLE
                        else 'nasa-exoplanet-archive', 'status': 'applied'})
    return out


def record_revisions(new: list[dict], folder: Path = kb.KNOWLEDGE / 'revisions') -> int:
    """Append to the month's file; a revision already recorded is never rewritten. Returns how many were added."""
    added = 0
    for month in sorted({r['date'][:7] for r in new}):
        path = folder / f'{month}.json'
        old = kb.read_json(path, [])
        ids = {r['id'] for r in old}
        fresh = [r for r in new if r['date'].startswith(month) and r['id'] not in ids]
        if fresh:
            kb.write_json(path, sorted(old + fresh, key=lambda r: r['id']))
            added += len(fresh)
    return added


def _json_at(ref: str | None, path: str, default):
    if ref is None:
        return kb.read_json(ROOT / path, default)
    text = git_show(ref, path)
    return json.loads(text) if text else default


def _approved_facts(docs: list[dict]) -> int:
    return sum(f['review_status'] == 'approved' for d in docs for s in kb.SECTIONS for f in d.get(s, []))


def knowledge(ref: str, root: Path = kb.KNOWLEDGE) -> dict:
    """What changed in knowledge/ between the ref and the working tree (run after run_foundations.py)."""
    d0, d1 = _json_at(ref, 'knowledge/debates/debates.json', []), kb.read_json(root / 'debates' / 'debates.json', [])
    s0 = _json_at(ref, 'knowledge/generated/significance.json', {})
    s1 = kb.read_json(root / 'generated' / 'significance.json', {})
    ids0, open0 = {d['id'] for d in d0}, {d['id'] for d in d0 if not d['resolved']}
    out = subprocess.run(['git', 'ls-tree', '--name-only', f'{ref}:knowledge/planet-knowledge'], cwd=ROOT,
                         capture_output=True, text=True, check=False)
    names = out.stdout.split() if out.returncode == 0 else []
    return {'opened': sorted(d['entity_id'] for d in d1 if d['id'] not in ids0),
            'settled': [(d['entity_id'], d['winner'], d['ruling']) for d in d1 if d['resolved'] and d['id'] in open0],
            'still_open': sum(not d['resolved'] for d in d1),
            'significant': sorted((n, v['classification']) for n, v in s1.items() if n not in s0),
            'reclassified': sorted((n, s0[n]['classification'], v['classification']) for n, v in s1.items()
                                   if n in s0 and s0[n]['classification'] != v['classification']),
            'unclassified': sorted((n, v['classification']) for n, v in s0.items() if n not in s1),
            'facts': (_approved_facts([_json_at(ref, f'knowledge/planet-knowledge/{n}', {}) for n in names]),
                      _approved_facts([kb.read_json(p) for p in kb.planet_files(root)])),
            'record': kb.model_record(root), 'coverage': kb.coverage(root)}


def _record(name: str, r: dict) -> str:
    n = r['right'] + r['wrong']
    return f"{name} {r['right']} of {n} right ({r['right'] / n:.0%})" if n else f'{name} no settled calls yet'


def render_knowledge(k: dict) -> list[str]:
    out = [("**The models' record** (every call NASA has settled, from the Researcher Journal): "
            f"{_record('Star Gazer', k['record']['star-gazer'])}; {_record('Colossus', k['record']['colossus'])}."), '']
    if k['opened'] or k['settled']:
        out += [(f"**Debates:** {len(k['opened'])} opened, {len(k['settled'])} settled, {k['still_open']} still open "
                 '(candidates where Star Gazer and Colossus disagree).'), '']
        if k['settled']:
            out += _list([f"{e}: NASA ruled it {r}; {'Star Gazer' if w == 'star-gazer' else 'Colossus'} was right"
                          for e, w, r in k['settled']]) + ['']
    if k['significant']:
        out += [f"**Worlds newly given a significance class: {len(k['significant'])}**", '']
        out += _list([f'{n}: {c}' for n, c in k['significant']]) + ['']
    if k.get('reclassified'):
        out += [f"**Worlds whose significance class changed: {len(k['reclassified'])}**", '']
        out += _list([f'{n}: {a} -> {b}' for n, a, b in k['reclassified']]) + ['']
    if k.get('unclassified'):
        out += [f"**Worlds no longer given a significance class: {len(k['unclassified'])}**", '']
        out += _list([f'{n}: was {c}' for n, c in k['unclassified']]) + ['']
    before, after = k['facts']
    if after != before:
        out += [f'**Reviewed knowledge:** {after - before:+d} approved facts ({after} in all).', '']
    return out + ['**World coverage**', ''] + kb.coverage_lines(k['coverage']) + ['']


def _list(items: list[str]) -> list[str]:
    shown = [f'- {i}' for i in items[:LIST_AT_MOST]]
    return shown + ([f'- ... and {len(items) - LIST_AT_MOST} more'] if len(items) > LIST_AT_MOST else [])


def render(diff: dict, know: dict | None = None) -> str:
    out = ['## Knowledge report', '']
    if not any(diff.values()):
        out += ['No changes to planets, systems or rulings this month.', '']
        return '\n'.join(out + (render_knowledge(know) if know else []))
    r = diff['rulings']
    if r:
        judged = [x for x in r if x['sg_right'] is not None]
        giants = [x for x in r if x.get('cg_right') is not None]
        out += [(f"**NASA ruled on {len(r)} candidate(s)** (these settle the players' calls on them). Star Gazer had "
                 f"called {sum(x['sg_right'] for x in judged)} of {len(judged)} right"
                 + (f"; Colossus {sum(x['cg_right'] for x in giants)} of {len(giants)}." if giants else '.')), '']
        out += _list([f"{x['koi']} ({x['system'] or 'system unknown'}): {x['ruling']}, first seen {x['date']}"
                      + ('' if x['sg_right'] is None else f"; Star Gazer {'right' if x['sg_right'] else 'wrong'}")
                      + ('' if x.get('cg_right') is None else f"; Colossus {'right' if x['cg_right'] else 'wrong'}")
                      for x in r]) + ['']
    if diff['confirmed']:
        out += [f"**Newly confirmed planets: {len(diff['confirmed'])}**", ''] + _list(diff['confirmed']) + ['']
    if diff['new_systems']:
        out += [f"**New systems on the map: {len(diff['new_systems'])}**", ''] + _list(diff['new_systems']) + ['']
    if diff['gone_systems'] or diff['gone_planets']:
        out += ['**No longer in the data** (check why before merging: a rename, or NASA dropped it):', '']
        out += _list([f'system {s}' for s in diff['gone_systems']] + [f'planet {p}' for p in diff['gone_planets']]) + ['']
    if diff['changed']:
        out += [f"**Values that changed by more than {CHANGE:.0%}: {len(diff['changed'])}**", '']
        out += _list([f"{c['planet']}: {c['what']} {c['before']:g} -> {c['after']:g}" for c in diff['changed']]) + ['']
    out += render_knowledge(know) if know else []
    out += ['Generated by `scripts/knowledge/knowledge_report.py` from the exported data; it changes nothing.', '']
    return '\n'.join(out)


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--before', default='HEAD', help='the git ref to compare against (default HEAD)')
    parser.add_argument('--out', type=Path, help='write the pull request text (intro and report) here')
    parser.add_argument('--revisions', action='store_true', help='record every changed value in knowledge/revisions/')
    args = parser.parse_args(argv)
    before, after = load(args.before), load(None)
    report = render(compare(before, after), knowledge(args.before))
    if args.revisions:
        n = record_revisions(revisions(before[0], after[0], dt.date.today().isoformat()))
        print(f'Recorded {n} revision(s) in knowledge/revisions/')
    if args.out:
        args.out.write_text(INTRO + '\n' + report, encoding='utf-8')
        print(f'Wrote {args.out}')
    else:
        print(report)


if __name__ == '__main__':
    main()
