"""Knowledge Foundations (knowledge/, scripts/knowledge/kb.py, engines.py, run_foundations.py): the schemas,
provenance rules, journal, debates and engines, and a run that rolls back instead of leaving a broken store."""

import datetime as dt
import importlib
import json
import shutil
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / 'knowledge'


@pytest.fixture
def mods(monkeypatch):
    monkeypatch.syspath_prepend(str(ROOT / 'scripts' / 'knowledge'))
    return (importlib.import_module('kb'), importlib.import_module('engines'),
            importlib.import_module('run_foundations'))


def world(name, radius, insol, period, system=None, **kw):
    return {'name': name, 'system': system or name.rsplit(' ', 1)[0], 'status': 'confirmed', 'radius': radius,
            'insol': insol, 'period': period, **kw}


def fact(n, source='nasa-exoplanet-archive', status='approved', confidence='high', **kw):
    return {'id': f'F-sunny-b-{n}', 'fact': f'Fact number {n}.', 'source_id': source, 'confidence': confidence,
            'review_status': status, 'added_date': '2026-11-28', 'last_reviewed': '2026-11-28', **kw}


def store(tmp_path, kb, doc=None):
    """A copy of the real schemas and sources, with one world's record."""
    root = tmp_path / 'knowledge'
    for f in ('schema', 'sources'):
        shutil.copytree(STORE / f, root / f)
    if doc is not None:
        kb.write_json(root / 'planet-knowledge' / f"{kb.slug(doc['planetId'])}.json", doc)
    return root


def record(kb, facts):
    doc = {**kb.new_planet('Sunny b', 'Sunny'), 'summary': facts}
    doc['sources'] = sorted({f['source_id'] for f in facts})
    doc['confidenceScore'] = kb.confidence_score(doc)
    return doc


# ------------------------------------------------------------------ the store's rules (KF-001 to KF-003)

def test_the_repository_store_is_sound(mods):
    kb, engines, run = mods
    planets = engines.everything(run.load_systems(run.DATA / 'details'))
    assert kb.check(planet_names={p['name'] for p in planets}) == []


def test_the_generated_knowledge_matches_the_maps_data(mods):
    """After a data refresh, run_foundations.py must run too (data-refresh.yml does)."""
    kb, engines, run = mods
    planets = engines.everything(run.load_systems(run.DATA / 'details'))
    notes = kb.read_json(STORE / 'generated' / 'notes.json')
    assert set(notes) == {p['name'] for p in planets}, 'stale: run scripts/knowledge/run_foundations.py'


def test_a_sound_record_passes(mods, tmp_path):
    kb = mods[0]
    doc = record(kb, [fact(1), fact(2, confidence='medium')])
    assert doc['confidenceScore'] == 80.0
    assert kb.check(store(tmp_path, kb, doc)) == []


@pytest.mark.parametrize('bad, expect', [
    (fact(1, source='nowhere'), 'unknown source'),
    (fact(1, source='batalha-2013', last_reviewed=None), 'no review date'),
    ({k: v for k, v in fact(1).items() if k != 'source_id'}, "'source_id' is a required property"),
    (fact(1, status='published'), "is not one of"),
])
def test_facts_without_provenance_are_refused(mods, tmp_path, bad, expect):
    kb = mods[0]
    doc = record(kb, [bad]) if 'source_id' in bad else {**kb.new_planet('Sunny b', 'Sunny'), 'summary': [bad]}
    assert any(expect in p for p in kb.check(store(tmp_path, kb, doc)))


def test_a_suggestion_is_never_an_approved_fact(mods, tmp_path):
    kb = mods[0]
    root = store(tmp_path, kb)
    sources = json.loads((root / 'sources' / 'registry.json').read_text(encoding='utf-8'))
    sources.append({'id': 'a-forum', 'source_name': 'A forum', 'source_type': 'forum', 'source_url': None,
                    'trust_level': 'suggestion', 'last_reviewed': None, 'status': 'active'})
    kb.write_json(root / 'sources' / 'registry.json', sources)
    kb.write_json(root / 'planet-knowledge' / 'sunny-b.json', record(kb, [fact(1, source='a-forum')]))
    assert any('suggestion-only source' in p for p in kb.check(root))
    kb.write_json(root / 'planet-knowledge' / 'sunny-b.json', record(kb, [fact(1, source='a-forum', status='pending')]))
    assert kb.check(root) == []                                     # waiting in the queue is fine


def test_duplicates_orphans_and_wrong_names_are_found(mods, tmp_path):
    kb = mods[0]
    doc = record(kb, [fact(1), {**fact(1), 'fact': 'Another.'}, {**fact(2), 'fact': 'Fact number 1.'}])
    root = store(tmp_path, kb, doc)
    problems = kb.check(root, planet_names={'Other b'})
    assert any('duplicate id F-sunny-b-1' in p for p in problems)
    assert any('the same fact twice' in p for p in problems)
    assert any('orphaned record' in p for p in problems)
    (root / 'planet-knowledge' / 'sunny-b.json').rename(root / 'planet-knowledge' / 'wrong.json')
    assert any('file name should be sunny-b.json' in p for p in kb.check(root))


def test_the_summary_fields_must_match_the_facts(mods, tmp_path):
    kb = mods[0]
    doc = {**record(kb, [fact(1)]), 'confidenceScore': 99.0, 'sources': []}
    problems = kb.check(store(tmp_path, kb, doc))
    assert any('confidenceScore should be 100.0' in p for p in problems)
    assert any('"sources" should list exactly' in p for p in problems)


def test_deprecated_facts_are_kept_not_counted(mods):
    kb = mods[0]
    doc = record(kb, [fact(1), fact(2, status='deprecated', confidence='low')])
    assert kb.confidence_score(doc) == 100.0


# ------------------------------------------------------------------ journal and debates (KF-004, KF-005)

CANDIDATES = [
    {'name': 'KOI-1 b', 'koi': 'K00001.01', 'status': 'candidate', 'sg': 0.92, 'sg_planet': True, 'cg': 0.2},
    {'name': 'KOI-2 b', 'koi': 'K00002.01', 'status': 'candidate', 'sg': 0.3, 'sg_planet': False, 'cg': 0.8},
    {'name': 'KOI-3 b', 'koi': 'K00003.01', 'status': 'candidate', 'sg': 0.9, 'sg_planet': True, 'cg': 0.9},
]


def test_rulings_become_journal_entries_once(mods, tmp_path):
    kb = mods[0]
    rulings = {'K00001.01': ['confirmed', '2026-12-03']}
    entries = kb.journal_entries(CANDIDATES, rulings)
    kinds = {(e['entry_type'], e['researcher']) for e in entries}
    assert kinds == {('RECLASSIFICATION', 'archivist'), ('PREDICTION_SETTLEMENT', 'star-gazer'),
                     ('PREDICTION_SETTLEMENT', 'colossus')}
    sg = next(e for e in entries if e['researcher'] == 'star-gazer')
    assert sg['details']['right'] is True and 'called right' in sg['title']
    assert not next(e for e in entries if e['researcher'] == 'colossus')['details']['right']
    edited = [{**entries[0], 'summary': 'A person edited this.'}]
    merged = kb.merge_journal(edited, kb.journal_entries(CANDIDATES, rulings))
    kept = next(e for e in merged if e['id'] == entries[0]['id'])
    assert len(merged) == 3 and kept['summary'] == 'A person edited this.'          # append only
    root = store(tmp_path, kb)
    kb.write_json(root / 'researcher-journal' / '2026-12.json', merged)
    assert kb.check(root) == []
    kb.write_json(root / 'researcher-journal' / '2026-11.json', merged[:1])
    assert any('filed under 2026-11' in p for p in kb.check(root))


def test_debates_open_and_settle_once(mods, tmp_path):
    kb = mods[0]
    open_ = kb.debates(CANDIDATES, {}, [])
    assert [d['entity_id'] for d in open_] == ['K00001.01', 'K00002.01']              # KOI-3: they agree
    assert not any(d['resolved'] for d in open_)
    settled = kb.debates(CANDIDATES, {'K00002.01': ['false positive', '2026-12-03']}, open_)
    d2 = next(d for d in settled if d['entity_id'] == 'K00002.01')
    assert d2['resolved'] and d2['winner'] == 'star-gazer' and d2['resolved_at'] == '2026-12-03'
    flipped = [{**c, 'sg': 0.99, 'sg_planet': True} if c['koi'] == 'K00002.01' else c for c in CANDIDATES]
    again = kb.debates(flipped, {}, settled)
    assert next(d for d in again if d['entity_id'] == 'K00002.01') == d2            # settled stays settled
    root = store(tmp_path, kb)
    kb.write_json(root / 'debates' / 'debates.json', again)
    assert kb.check(root) == []


# ------------------------------------------------------------------ the engines (KF-006 to KF-009)

def test_similar_worlds_by_each_value(mods):
    engines = mods[1]
    me = world('Me b', 1.0, 1.0, 365, teff=5700, mass=1.0, mass_kind='measured')
    others = [world('Twin b', 1.05, 5, 30, teff=4000), world('Year b', 3, 0.1, 360, teff=6500),
              world('Sib c', 1.0, 1.0, 365, system='Me', teff=5700), world('Heavy b', 9, 9, 9, mass=1.1, mass_kind='measured', teff=5000),
              world('Bound b', 9, 9, 9, mass=1.0, mass_kind='upper limit', teff=5000),
              world('Guess b', 9, 9, 9, mass=1.0, mass_kind='estimated', teff=3000),
              world('Star1 b', 9, 9, 9, system='Star1', teff=5710), world('Star1 c', 9, 9, 9, system='Star1', teff=5710)]
    sims = engines.similar_by(me, others, n=2)
    assert sims['radius'][0] == 'Twin b' and 'Sib c' not in sims['radius']          # never its own system
    assert sims['orbit'][0] == 'Year b'
    assert sims['mass'] == ['Heavy b']                          # measured masses only (no estimate, no bound)
    assert sims['star'] == ['Star1 b', 'Heavy b']                                    # one planet per star
    assert engines.most_similar(me, others, n=1) == ['Sib c']


def test_esi_and_significance(mods):
    engines = mods[1]
    assert engines.esi({'radius': 1.0, 'insol': 1.0}) == 1.0
    analog = world('Analog b', 1.1, 0.9, 300, year=2015)
    sig = engines.significance(analog, [analog])
    assert sig['classification'] == 'Earth Analog' and 'Earth Similarity Index' in sig['reason']
    early = world('Early b', 12, 1000, 3, year=2009)
    assert engines.significance(early, [early])['classification'] == 'Historic Discovery'
    cold = world('Cold b', 10, 0.3, 400)
    assert 'only 1 of the 2 confirmed giants' in engines.significance(cold, [cold, early])['reason']
    fast = world('Fast b', 1.5, 3000, 0.5)
    assert engines.significance(fast, [fast])['classification'] == 'Unusual Orbit'
    plain = world('Plain b', 3, 50, 20, year=2016)
    assert engines.significance(plain, [plain]) == {'score': 0, 'classification': None, 'reason': None, 'all': []}
    landmark = {'scientificImportance': [fact(1, tag='landmark')]}
    assert engines.significance(plain, [plain], landmark)['classification'] == 'Research Landmark'
    pending = {'scientificImportance': [fact(1, tag='landmark', status='pending')]}
    assert engines.significance(plain, [plain], pending)['classification'] is None   # only approved facts count


def test_notes_speak_only_from_data(mods):
    engines = mods[1]
    p = world('Calm b', 1.1, 1.2, 200, year=2014, koi='K00009.01', sg=0.97, sg_planet=True)
    notes = engines.star_gazer_notes(p)
    assert notes['explorer']['text'].startswith('This world receives a similar amount of starlight to Earth')
    assert 'Confirmed in 2014' in notes['discovery']['text']
    cand = {**p, 'status': 'candidate'}
    assert 'NASA has not ruled yet' in engines.star_gazer_notes(cand)['historical']['text']
    ruled = engines.star_gazer_notes(cand, {'K00009.01': ['false positive', '2026-12-03']})
    assert 'I called it wrong' in ruled['historical']['text']
    for note in notes.values():
        assert note['sources'] and not any(w in note['text'].lower() for w in ('habitable', 'life', 'believe'))


def test_colossus_speaks_on_giants_and_odd_systems_only(mods):
    engines = mods[1]
    hot = world('Hot b', 13, 900, 3, mass=200, mass_kind='measured')
    puffy = world('Puffy b', 14, 50, 50, mass=40, mass_kind='measured')
    assert engines.giant_class(hot) == ['gas giant', 'hot Jupiter']
    assert engines.giant_class(puffy) == ['gas giant', 'warm Jupiter', 'puffy world']
    assert engines.giant_class(world('Small b', 2, 1, 10)) == []
    review = engines.colossus_review(hot, [hot, puffy])
    assert review['text'].startswith("This planet is 3.4 x Neptune's size") and review['comparable'] == ['Puffy b']
    assert engines.colossus_review(world('Small b', 2, 1, 10), []) is None
    assert 'circles two stars' in engines.colossus_review({**world('Twin b', 2, 1, 10), 'circumbinary': True}, [])['text']


# ------------------------------------------------------------------ the run: snapshot, validate, swap or roll back

def details(tmp_path, planets):
    folder = tmp_path / 'data' / 'details'
    folder.mkdir(parents=True)
    chunk = {'Sunny': {'teff': 5772.0, 'srad': 1.0, 'planets': planets}}
    (folder / '00.js').write_text('window.STARMAP_DETAILS(0,' + json.dumps(chunk) + ');\n', encoding='utf-8')
    return folder.parent


NOW = dt.datetime(2026, 12, 1, 3, 0, tzinfo=dt.timezone.utc)
GOOD = [{'name': 'Sunny b', 'koi': 'K00001.01', 'status': 'confirmed', 'radius': 1.0, 'period': 365.0, 'insol': 1.0},
        {'name': 'Sunny c', 'koi': 'K00001.02', 'status': 'confirmed', 'radius': 11.0, 'period': 300.0, 'insol': 0.2}]


def test_a_run_writes_generated_files_and_a_report(mods, tmp_path):
    kb, _, run = mods
    root = store(tmp_path, kb, record(kb, [fact(1)]))
    before = kb.tree_hash(root / 'planet-knowledge')
    ok, report = run.run(root, details(tmp_path, GOOD), now=NOW)
    assert ok and report.name == 'KF-20261201T030000Z.md'
    sig = json.loads((root / 'generated' / 'significance.json').read_text(encoding='utf-8'))
    assert sig['Sunny b']['classification'] == 'Earth Analog'
    notes = json.loads((root / 'generated' / 'notes.json').read_text(encoding='utf-8'))
    assert 'colossus' in notes['Sunny c'] and 'colossus' not in notes['Sunny b']
    assert kb.tree_hash(root / 'planet-knowledge') == before                       # reviewed knowledge untouched
    assert kb.compose('Sunny b', 'Sunny', root)['summary'][0]['fact'] == 'Fact number 1.'
    assert 'done' in report.read_text(encoding='utf-8')


def test_a_bad_run_rolls_back(mods, tmp_path):
    kb, _, run = mods
    root = store(tmp_path, kb)
    assert run.run(root, details(tmp_path, GOOD), now=NOW)[0]
    good = kb.tree_hash(root / 'generated')
    broken = tmp_path / 'broken'
    broken.mkdir()
    ok, report = run.run(root, details(broken, [*GOOD, {'name': 'Sunny b', 'status': 'confirmed'}]), now=NOW)
    assert not ok and report.name.endswith('-FAILED.md')
    text = report.read_text(encoding='utf-8')
    assert 'ROLLED BACK' in text and 'duplicate planet name' in text and "missing NASA fields ['radius', 'period']" in text
    assert kb.tree_hash(root / 'generated') == good                                  # the last good files stay


def test_a_dry_run_writes_nothing(mods, tmp_path):
    kb, _, run = mods
    root = store(tmp_path, kb)
    ok, report = run.run(root, details(tmp_path, GOOD), dry_run=True, now=NOW)
    assert ok and report is None and not (root / 'generated').exists() and not (root / 'reports').exists()
