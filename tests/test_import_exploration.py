"""The human exploration import (scripts/knowledge/import_exploration.py): GCAT parsing, source IDs that merge only on
identifiers, the image licence rules, the debris events, and the committed output in knowledge/exploration/."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts' / 'knowledge'))
import import_exploration as X

OUT = ROOT / 'knowledge' / 'exploration'


def load(name):
    return json.loads((OUT / name).read_text(encoding='utf-8'))


def test_gcat_dates_numbers_and_designations():
    assert X.iso_date('1977 Sep  5 1748') == ('1977-09-05', False)
    assert X.iso_date('1958 Jan  4?') == ('1958-01-04', True)
    assert X.iso_date('1959 Jan') == ('1959-01', False)
    assert X.iso_date(None) == (None, False)
    assert X.number('2?') == 2.0 and X.number('-115.8') == -115.8 and X.number('?') is None
    assert X.cospar('1977-084A') == '1977-084A' and X.cospar('1957 ALP 2') is None


def image(**kw):
    base = {'id': 'img-1', 'subject': 'gcat:D00578', 'kind': 'hero', 'source_url': 'https://images.nasa.gov/x',
            'owner': 'NASA/JPL-Caltech', 'credit': 'NASA/JPL-Caltech', 'licence': 'us-gov-public-domain',
            'retrieved': '2026-12-13', 'use': 'show', 'copied': True}
    return {**base, **kw}


def test_image_rules_copy_only_what_the_licence_allows():
    craft = {'gcat:D00578'}
    assert X.check_images([image()], craft) == []
    assert any('does not allow' in e for e in X.check_images([image(licence='jaxa-terms')], craft))
    assert X.check_images([image(licence='jaxa-terms', copied=False)], craft) == []        # linked: fine
    assert any('never copied' in e for e in X.check_images([image(kind='mission-patch', restricted='crew-patch')], craft))
    assert any('missing credit' in e for e in X.check_images([image(credit='')], craft))
    assert any('duplicate' in e for e in X.check_images([image(), image()], craft))
    assert any('not a known craft' in e for e in X.check_images([image(subject='gcat:D99999')], craft))
    pixel = image(id='px-1', kind='pixel-art', owner='Kepler Star Map', licence='cc-by', use='show')
    assert any('pixel art needs based_on' in e for e in X.check_images([pixel], craft))
    pixel.update(based_on=['img-1'], facts_from=['gcat'], renderer='draft_craft.py v1', generated='2026-12-13')
    assert X.check_images([image(), pixel], craft) == []


def test_odpo_event_pages_give_the_event_not_the_launch(tmp_path, monkeypatch):
    page = """FENGYUN 1C                                  1999-025A                            25730

SATELLITE DATA

         LAUNCH DATE:         10.07 May 1999

EVENT DATA

      DATE:                   11 Jan 2007                             LOCATION: 35N, 100E (asc)
       TIME:                  2226 GMT                      ASSESSED CAUSE: Deliberate (HVI)
ALTITUDE:                     860 km
"""
    (tmp_path / 'odpo').mkdir()
    (tmp_path / 'odpo' / 'HOOSF_16e.txt').write_text(page, encoding='utf-8')
    monkeypatch.setattr(X, 'RAW', tmp_path)
    ev = X.odpo_events()['1999-025A']
    assert ev == {'name': 'FENGYUN 1C', 'cospar': '1999-025A', 'norad': '25730', 'date': '2007-01-11',
                  'cause': 'Deliberate (HVI)', 'altitude_km': 860.0}


def test_committed_craft_have_source_ids_and_merge_only_on_identifiers():
    craft = load('craft.json')
    assert craft['credit'].startswith('data from GCAT')
    ids = [c['id'] for c in craft['craft']]
    assert len(ids) == len(set(ids)) and all(i == f'gcat:{c["ids"]["gcat"]}' for i, c in zip(ids, craft['craft'], strict=True))
    for c in craft['craft']:
        if 'horizons' in c['ids']:                       # joined to a map craft: only through the NSSDCA = COSPAR id
            assert c['ids']['nssdca'] == c['ids']['cospar']
        assert c['where'] in {'beyond Earth orbit', 'Earth orbit'}
        assert c['where'] == 'beyond Earth orbit' or c['why'], 'an Earth-orbit craft is listed only with its reason'
    by_name = {c['name']: c for c in craft['craft']}
    assert by_name['Voyager 1']['ids'] == {'gcat': 'D00578', 'cospar': '1977-084A', 'norad': '10321',
                                           'nssdca': '1977-084A', 'horizons': '-31'}
    queue = load('review_queue.json')['items']
    queued = {q['map_craft'] for q in queue}
    assert 'Euclid' in queued and not any('horizons' in c['ids'] for c in craft['craft'] if c['name'] == 'Euclid')
    text = (OUT / 'craft.json').read_text(encoding='utf-8')
    assert '@' not in text


def test_debris_is_events_not_objects():
    d = load('debris_events.json')
    events = {e['object']: e for e in d['events']}
    fy = events['gcat:S25730']
    assert fy['tier'] == 'S' and fy['odpo']['date'] == '2007-01-11' and fy['fragments_catalogued'] > 3000
    assert events['gcat:S24946']['odpo']['date'] == events['gcat:S22675']['odpo']['date'] == '2009-02-10'
    assert events['gcat:S13552']['odpo']['date'] == '2021-11-15'
    assert all(e['review'] == 'draft' for e in d['events']), 'the reasons are the map\'s words until a person reviews'
    assert len(d['largest_other_breakups']) == 10
    largest = [e['fragments_catalogued'] for e in d['largest_other_breakups']]
    assert largest == sorted(largest, reverse=True) and largest[0] < fy['fragments_catalogued']
    assert len(json.dumps(d)) < 50_000, 'events, not a fragment list'


def test_every_source_named_is_in_the_registry():
    registry = {s['id'] for s in json.loads((ROOT / 'knowledge' / 'sources' / 'registry.json').read_text(encoding='utf-8'))}
    named = set()
    for name in ('craft.json', 'programmes.json'):
        for rec in next(v for k, v in load(name).items() if isinstance(v, list)):
            named |= set(rec['sources'])
    for e in load('debris_events.json')['events']:
        named |= set(e['sources'])
    assert named <= registry and {'gcat', 'nasa-odpo'} <= named
    manifest = load('manifest.json')
    assert all(len(v['sha256']) == 64 and v['url'].startswith('https://') for v in manifest.values())


def test_schemas_are_the_gate():
    craft = load('craft.json')['craft']
    d = load('debris_events.json')
    assert X.schema_errors(craft, d['events'] + d['largest_other_breakups'], load('images.json')) == []
    voyager = next(c for c in craft if c['name'] == 'Voyager 1')
    bad = [{**voyager, 'mass_kg': -1.0}, {**voyager, 'sources': []}, {**voyager, 'id': 'NASA-000001'},
           {**voyager, 'where': 'Earth orbit', 'why': None}]
    assert len(X.schema_errors(bad, [], [])) >= 4
    event = {**d['events'][0], 'tier': 'C'}
    assert X.schema_errors([], [event], [])
    assert X.schema_errors([], [], [image(licence='whatever')])
