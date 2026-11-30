"""Knowledge Foundations, Sprint 3 (KF-010 to KF-012): the monthly report's models' record, debates and World
Coverage Dashboard; the scientific audit against NASA's table; the revision history."""

import importlib
import shutil
from pathlib import Path

import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / 'knowledge'


@pytest.fixture
def mods(monkeypatch):
    monkeypatch.syspath_prepend(str(ROOT / 'scripts' / 'knowledge'))
    return (importlib.import_module('kb'), importlib.import_module('knowledge_report'),
            importlib.import_module('audit'))


def empty_store(tmp_path):
    root = tmp_path / 'knowledge'
    for f in ('schema', 'sources'):
        shutil.copytree(STORE / f, root / f)
    return root


def fact(n, section_status='approved'):
    return {'id': f'F-sunny-b-{n}', 'fact': f'Fact {n}.', 'source_id': 'batalha-2013', 'confidence': 'high',
            'review_status': section_status, 'added_date': '2026-11-28', 'last_reviewed': '2026-11-28'}


# ------------------------------------------------------------------ KF-010: coverage and the models' record

def test_coverage_counts_only_what_is_in_the_files(mods, tmp_path):
    kb, _, _ = mods
    root = empty_store(tmp_path)
    kb.write_json(root / 'generated' / 'notes.json', {'Sunny b': {'starGazer': {}, 'colossus': {}},
                                                      'Sunny c': {'starGazer': {}}, 'Dim b': {'starGazer': {}}})
    doc = {**kb.new_planet('Sunny b', 'Sunny'), 'discoveryStory': [fact(1)], 'summary': [fact(2, 'pending')]}
    doc.update(sources=['batalha-2013'], confidenceScore=kb.confidence_score(doc), reviewStatus='reviewed',
               lastReviewed='2026-11-28')
    kb.write_json(root / 'planet-knowledge' / 'sunny-b.json', doc)
    rows = {what: (n, total) for what, n, total in kb.coverage(root)}
    assert rows['computed knowledge (similar worlds, significance, notes)'] == (3, 3)
    assert rows["Colossus's computed reviews"] == (1, 3)
    assert rows['an approved discovery story'] == (1, 3)
    assert rows['at least one approved, sourced fact'] == (1, 3)
    assert rows["approved Star Gazer's notes"] == (0, 3)
    assert rows['reviewed by a person'] == (1, 3)
    assert '| reviewed by a person | 1 / 3 | 33% |' in kb.coverage_lines(kb.coverage(root))
    assert not kb.check(root, {'Sunny b', 'Sunny c', 'Dim b'})


def test_the_models_record_comes_from_the_journal(mods, tmp_path):
    kb, report, _ = mods
    root = empty_store(tmp_path)
    p = {'name': 'Kepler-99 b', 'koi': 'K00007.01', 'sg': 0.9, 'sg_planet': True, 'cg': 0.2}
    q = {'name': 'K00008.01', 'koi': 'K00008.01', 'sg': 0.8, 'sg_planet': True}
    entries = kb.journal_entries([p, q], {'K00007.01': ['confirmed', '2026-12-03'],
                                          'K00008.01': ['false positive', '2026-12-03']})
    kb.write_json(root / 'researcher-journal' / '2026-12.json', entries)
    assert kb.model_record(root) == {'star-gazer': {'right': 1, 'wrong': 1}, 'colossus': {'right': 0, 'wrong': 1}}
    know = report.knowledge('HEAD', root)
    text = '\n'.join(report.render_knowledge(know))
    assert 'Star Gazer 1 of 2 right (50%)' in text and 'Colossus 0 of 1 right (0%)' in text
    assert '**World coverage**' in text


def test_the_report_says_how_colossus_called_each_ruling(mods):
    _, report, _ = mods
    before = ({'Big': {'planets': [{'name': 'KOI-9 b', 'koi': 'K00009.01', 'status': 'candidate', 'radius': 12,
                                    'period': 5, 'sg_planet': False, 'cg': 0.8}]}}, {})
    after = ({'Big': {'planets': [{'name': 'Kepler-9 b', 'koi': 'K00009.01', 'status': 'confirmed', 'radius': 12,
                                   'period': 5}]}}, {'K00009.01': ['confirmed', '2026-12-03']})
    diff = report.compare(before, after)
    assert diff['rulings'][0]['sg_right'] is False and diff['rulings'][0]['cg_right'] is True
    text = report.render(diff)
    assert 'Star Gazer had called 0 of 1 right; Colossus 1 of 1.' in text
    assert 'Star Gazer wrong; Colossus right' in text


def test_the_report_lists_settled_debates(mods):
    _, report, _ = mods
    know = {'opened': ['K00010.01'], 'settled': [('K00011.01', 'colossus', 'confirmed')], 'still_open': 3,
            'significant': [('Kepler-9 b', 'Rare Giant')], 'facts': (0, 2),
            'reclassified': [('Kepler-8 b', 'Rare Giant', 'Unusual Orbit')], 'unclassified': [('K00012.01', 'Interesting Candidate')],
            'record': {'star-gazer': {'right': 0, 'wrong': 0}, 'colossus': {'right': 0, 'wrong': 0}},
            'coverage': [('reviewed by a person', 0, 10)]}
    text = '\n'.join(report.render_knowledge(know))
    assert '1 opened, 1 settled, 3 still open' in text
    assert 'K00011.01: NASA ruled it confirmed; Colossus was right' in text
    assert 'Kepler-9 b: Rare Giant' in text and '+2 approved facts (2 in all)' in text
    assert 'Star Gazer no settled calls yet' in text
    assert 'Kepler-8 b: Rare Giant -> Unusual Orbit' in text and 'K00012.01: was Interesting Candidate' in text


# ------------------------------------------------------------------ KF-012: the revision history

def test_revisions_record_before_and_after_with_their_source(mods, tmp_path):
    kb, report, _ = mods
    before = {'Big': {'planets': [{'name': 'KOI-9 b', 'koi': 'K00009.01', 'status': 'candidate', 'radius': 12.0,
                                   'period': 5.0},
                                  {'name': 'Big c', 'koi': 'Big c', 'status': 'other', 'radius': None, 'period': 90.0,
                                   'mass': 300.0}]}}
    after = {'Big': {'planets': [{'name': 'Kepler-9 b', 'koi': 'K00009.01', 'status': 'confirmed', 'radius': 12.5,
                                  'period': 5.0, 'mass': 410.0},
                                 {'name': 'Big c', 'koi': 'Big c', 'status': 'other', 'radius': None, 'period': 90.0,
                                  'mass': 310.0}]}}
    revs = report.revisions(before, after, '2026-12-03')
    got = {(r['entity_id'], r['field']): (r['before'], r['after'], r['source_id']) for r in revs}
    assert got == {('Kepler-9 b', 'status'): ('candidate', 'confirmed', 'kepler-koi-cumulative'),   # renamed: by KOI
                   ('Kepler-9 b', 'radius'): (12.0, 12.5, 'kepler-koi-cumulative'),
                   ('Kepler-9 b', 'mass'): (None, 410.0, 'nasa-exoplanet-archive'),
                   ('Big c', 'mass'): (300.0, 310.0, 'nasa-exoplanet-archive')}
    assert all(r['status'] == 'applied' and r['why'].startswith("NASA's monthly data") for r in revs)
    root = empty_store(tmp_path)
    assert report.record_revisions(revs, root / 'revisions') == 4
    assert report.record_revisions(revs, root / 'revisions') == 0          # append only: nothing twice
    assert len(kb.read_json(root / 'revisions' / '2026-12.json')) == 4
    assert not kb.check(root, {'Kepler-9 b', 'Big c'})                       # valid against revision.schema.json


def test_unchanged_data_gives_no_revisions(mods):
    _, report, _ = mods
    systems = report.load('HEAD')[0]
    assert report.revisions(systems, systems, '2026-12-03') == []


# ------------------------------------------------------------------ KF-011: the scientific audit

def nasa(name, host, ra, dec, period, **kw):
    row = {'pl_name': name, 'hostname': host, 'ra': ra, 'dec': dec, 'pl_orbper': period, 'pl_bmasse': None,
           'disc_year': None, 'pl_orbeccen': None, 'pl_insol': None, 'pl_rade': None, 'pl_eqt': None,
           'disc_facility': 'Kepler'}
    return {**row, **kw}


def test_the_audit_matches_by_name_position_and_period(mods):
    _, _, audit = mods
    systems = {
        'Kepler-90': {'planets': [{'name': 'Kepler-90 b', 'status': 'confirmed', 'period': 7.008, 'mass': 2.0,
                                   'year': 2013}]},
        'Kepler-444': {'planets': [{'name': 'Kepler-444 b', 'status': 'confirmed', 'period': 3.6, 'insol': 10.0}]},
        'Kepler-5': {'planets': [{'name': 'Kepler-5 b', 'status': 'confirmed', 'period': 3.5, 'ecc': 0.1},
                                 {'name': 'Kepler-5 c', 'status': 'other', 'period': 100.0, 'radius': 11.0},
                                 {'name': 'K00018.02', 'status': 'candidate', 'period': 9.0}]},
        'Kepler-6': {'planets': [{'name': 'Kepler-6 b', 'status': 'confirmed', 'period': 3.2}]},
    }
    where = {'Kepler-90': (284.0, 49.0), 'Kepler-444': (289.7523, 41.6346), 'Kepler-5': (290.0, 44.0),
             'Kepler-6': (291.0, 45.0)}
    table = pd.DataFrame([
        nasa('KOI-351 b', 'KOI-351', 284.0002, 49.0001, 7.0081, pl_bmasse=2.0, disc_year=2013),  # by position, period
        nasa('Kepler-444 b', 'Kepler-444', 289.7528, 41.6319, 3.6, pl_insol=10.004),   # moved 10": by name; rounding
        nasa('Kepler-5 b', 'Kepler-5', 290.0, 44.0, 3.5, pl_orbeccen=0.25, pl_bmasse=600.0),   # changed, missing
        nasa('Kepler-5 c', 'Kepler-5', 290.0, 44.0, 100.0, pl_rade=11.2),                  # another method: all fields
        nasa('Kepler-5 d', 'Kepler-5', 290.0, 44.0, 300.0),                                 # NASA has, map lacks
        nasa('HAT-P-7 b', 'HAT-P-7', 250.0, 10.0, 2.2, disc_facility='HATNet'),             # not Kepler's: ignored
    ])
    diff = audit.compare(systems, table, where)
    assert diff['checked'] == 4
    assert diff['changed'] == [{'planet': 'Kepler-5 b', 'field': 'ecc', 'map': 0.1, 'nasa': 0.25},
                               {'planet': 'Kepler-5 c', 'field': 'radius', 'map': 11.0, 'nasa': 11.2}]
    assert diff['missing'] == [{'planet': 'Kepler-5 b', 'field': 'mass', 'nasa': 600.0}]
    assert diff['not_on_map'] == ['Kepler-5 d (near Kepler-5)']
    assert diff['not_in_nasa'] == ['Kepler-6 b']                                        # a candidate is never listed
    text = audit.render(diff, '2026-12-03', 'a test table')
    assert 'Kepler-5 b: ecc 0.1 on the map, 0.25 at NASA' in text and 'Kepler-6 b' in text
    clean = audit.render({**diff, 'changed': [], 'missing': [], 'not_on_map': [], 'not_in_nasa': []}, 'd', 's')
    assert 'No drift' in clean


def test_the_audit_reads_the_maps_star_positions(mods):
    _, _, audit = mods
    where = audit.stars()
    assert len(where) > 2000 and all(len(v) == 2 for v in list(where.values())[:5])
