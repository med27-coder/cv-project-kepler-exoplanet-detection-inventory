"""The observatory's notes on the world cards (OD-001): web/data/knowledge/ is what knowledge/ says, nothing more."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'web' / 'data' / 'knowledge'
# The knowledge rule (knowledge/README.md): generated text never says these without an approved source.
FORBIDDEN = re.compile(r'\bhabitable\b|contains life|scientists believe', re.IGNORECASE)


def chunks() -> list[dict]:
    out = []
    for f in sorted(OUT.glob('*.js')):
        m = re.search(r'window\.STARMAP_KNOWLEDGE\((\d+),(.*)\);\s*$', f.read_text(encoding='utf-8'), re.DOTALL)
        assert m, f
        out.append(json.loads(m.group(2)))
    return out


def test_knowledge_for_the_page_is_up_to_date():
    done = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'knowledge' / 'export_knowledge_web.py'), '--check'],
                          capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stdout + done.stderr


def test_every_line_has_known_sources_and_keeps_the_rule():
    worlds = 0
    for body in chunks():
        for name, e in body['worlds'].items():
            worlds += 1
            assert e['src'] and set(e['src']) <= set(body['sources']), name
            text = ' '.join([*(r for _, r in e.get('why', [])), *(t for _, t in e.get('sg', [])), e.get('co', '')])
            assert not FORBIDDEN.search(text), (name, text)
        for name, url in body['sources'].values():
            assert not url or url.startswith('https://'), (name, url)
    assert worlds > 4000   # every planet and candidate the map draws


def test_timelines_are_dated_and_every_paper_is_named():
    """OD-002/003: every event has a date and a known kind; every paper or table it names is in the chunk's refs."""
    events = 0
    for body in chunks():
        for name, e in body['worlds'].items():
            for ev in e.get('tl', []):
                events += 1
                assert ev[0] in 'dkmsp' and re.fullmatch(r'\d{4}(-\d{2}(-\d{2})?)?', ev[1]), (name, ev)
                assert ev[0] == 'p' or ev[2] in body['refs'], (name, ev)
            for line in e.get('ms', []):
                assert all(r in body['refs'] for r in line[1:]), (name, line)
        for rname, url in body['refs'].values():
            assert rname and (not url or url.startswith('https://')), (rname, url)
    assert events > 20000


def test_a_known_history_kepler_442_b():
    """Torres et al. 2015 announced it and NASA uses its radius; Morton et al. 2016 measured it larger."""
    world = next(b['worlds']['Kepler-442 b'] for b in chunks() if 'Kepler-442 b' in b['worlds'])
    assert ['d', '2015', 'TORRES_ET_AL__2015'] in world['tl']
    assert any(ev[0] == 'm' and ev[2] == 'TORRES_ET_AL__2015' and ev[5] == 1 for ev in world['tl'])
    assert any('disagree' in line[0] and 'MORTON_ET_AL__2016' in line for line in world['ms'])


def test_discovery_credit_names_who_found_each_world():
    """Credit where it is due: each confirmed world with a NASA record names its discovery facility and method,
    its paper is a known reference, and the chunk says when NASA's table was read."""
    credited = 0
    for body in chunks():
        for name, e in body['worlds'].items():
            if 'cr' not in e:
                continue
            credited += 1
            method, facility, *_, paper = e['cr']
            assert len(e['cr']) == 7 and method and facility, (name, e['cr'])
            assert paper is None or paper in body['refs'], (name, paper)
            assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', body['retrieved']), body.get('retrieved')
    assert credited > 2500
    world = next(b['worlds']['Kepler-186 f'] for b in chunks() if 'Kepler-186 f' in b['worlds'])
    assert world['cr'][:2] == ['Transit', 'Kepler'] and world['cr'][6] == 'QUINTANA_ET_AL__2014'


def test_relationship_graph_links_worlds_on_the_map():
    """OD-006: every related world the graph links to is a world the map can open."""
    names = set()
    for body in chunks():
        names.update(body['worlds'])
    linked = {n for body in chunks() for e in body['worlds'].values() for n in e.get('rel', {}).values()}
    assert linked and len(linked - names) / len(linked) < 0.01, sorted(linked - names)[:10]


TOURS = ROOT / 'web' / 'data' / 'tours.js'


def tours() -> dict:
    text = TOURS.read_text(encoding='utf-8')
    return json.loads(text[text.index('=') + 1:text.rindex(';')])


def test_tours_are_up_to_date():
    done = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'knowledge' / 'export_tours.py'), '--check'],
                          capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stdout + done.stderr


def test_every_tour_stop_is_a_world_of_its_system_on_the_map():
    """OD-007/008: each stop names a system and one of its worlds; a tour states its rule and keeps the knowledge
    rule; the tours that earn their own achievement exist (TOUR_ACH in web/src/49m-tours.js)."""
    systems = {}
    for f in sorted((ROOT / 'web' / 'data' / 'details').glob('*.js')):
        m = re.search(r'window\.STARMAP_DETAILS\((\d+),(.*)\);\s*$', f.read_text(encoding='utf-8'), re.DOTALL)
        for name, s in json.loads(m.group(2)).items():
            systems[name] = {p['name'] for p in s['planets']}
    body = tours()
    ids = [t['id'] for t in body['tours']]
    assert len(ids) == len(set(ids)) and {'changed', 'cousins', 'classics'} <= set(ids)
    js = (ROOT / 'web' / 'src' / '49m-tours.js').read_text(encoding='utf-8')
    assert set(re.findall(r"(\w+): '[\w-]+'", js[js.index('const TOUR_ACH'):js.index('};', js.index('const TOUR_ACH'))])) <= set(ids)
    for t in body['tours']:
        assert t['rule'] and 3 <= len(t['stops']) <= 12, t['id']
        assert len({s[0] for s in t['stops']}) == len(t['stops']), t['id']          # one stop per system
        for system, world, reason in t['stops']:
            assert world in systems.get(system, set()), (t['id'], system, world)
            assert not FORBIDDEN.search(reason), (t['id'], reason)
        assert not FORBIDDEN.search(t['rule']), t['id']
    for cls, n in body['expedition']['plan']:
        pool = body['expedition']['pools'][cls]
        assert len({s for s, _ in pool}) >= n * 4, cls                    # enough for a varied route every day
        assert all(w in systems.get(s, set()) for s, w in pool), cls


JOURNAL = ROOT / 'web' / 'data' / 'journal.js'


def test_journal_is_up_to_date_and_tells_the_true_counts():
    """OD-009: the scoreboard's numbers are the knowledge layer's own: every debate, each model's record from the
    Researcher Journal, and the rulings recorded since the dated predictions."""
    done = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'knowledge' / 'export_journal.py'), '--check'],
                          capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stdout + done.stderr
    text = JOURNAL.read_text(encoding='utf-8')
    j = json.loads(text[text.index('=') + 1:text.rindex(';')])
    debates = json.loads((ROOT / 'knowledge' / 'debates' / 'debates.json').read_text(encoding='utf-8'))
    assert sorted(d[0] for d in j['debates']) == sorted(d['entity_id'] for d in debates)
    assert all(d[1] for d in j['debates'])                                  # every debate opens a system on the map
    assert sum(bool(d[6]) for d in j['debates']) == sum(bool(d['ruling']) for d in debates)
    resolutions = (ROOT / 'web' / 'data' / 'resolutions.js').read_text(encoding='utf-8')
    assert j['ruled'] == len(json.loads(resolutions[resolutions.index('=') + 1:resolutions.rindex(';')])['resolved'])
    for m in j['models'].values():
        assert m['scored'] > 0 and m['right'] >= 0 and m['wrong'] >= 0
    if j['ruled'] == 0:                                                     # nothing settles before NASA rules
        assert j['entryCount'] == 0 and all(m['right'] + m['wrong'] == 0 for m in j['models'].values())


def test_readme_predictions_box_matches_the_journal():
    """The README's open-predictions box (readme_predictions.py) tells the journal's own numbers; the monthly
    refresh rewrites both together."""
    done = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'knowledge' / 'readme_predictions.py'), '--check'],
                          capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stdout + done.stderr
    readme = (ROOT / 'README.md').read_text(encoding='utf-8')
    box = readme[readme.index('<!-- predictions:start -->'):readme.index('<!-- predictions:end -->')]
    text = JOURNAL.read_text(encoding='utf-8')
    j = json.loads(text[text.index('=') + 1:text.rindex(';')])
    assert f"**{j['models']['star-gazer']['scored']:,}** by Star Gazer" in box
    assert f"| NASA rulings since then | **{j['ruled']:,}** |" in box


def test_moons_credit_who_found_them():
    """OS-4: web/data/moons.js holds every moon in JPL's table, each with its year and discoverers, and says where
    and when it was read."""
    text = (ROOT / 'web' / 'data' / 'moons.js').read_text(encoding='utf-8')
    meta = json.loads(text[text.index('Object.assign(') + 14:text.index(', {"planets"')])
    planets = json.loads(text[text.index('{"planets"'):text.rindex('})')] + '}')['planets']
    assert meta['source'] == 'jpl-ssd' and re.fullmatch(r'\d{4}-\d{2}-\d{2}', meta['retrieved'])
    assert all(u.startswith('https://ssd.jpl.nasa.gov/') for u in meta['urls'])
    assert {'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'} <= set(planets)
    assert sum(len(v) for v in planets.values()) > 400
    for planet, moons in planets.items():
        for name, _prov, year, by, radius, density in moons:
            assert name and (year is None) == (name == 'Moon'), (planet, name)
            assert name == 'Moon' or by, (planet, name)
            assert radius is None or radius > 0, (planet, name)
    titan = next(m for m in planets['Saturn'] if m[0] == 'Titan')
    assert titan[2] == 1655 and 'Huygens' in titan[3]


def test_craft_records_come_from_nssdca_without_emails():
    """OS-5: web/data/craft-facts.js holds NASA's NSSDCA record for each craft on the map: its ID, launch date and
    record link, and the team by name, role and affiliation, never an e-mail address."""
    text = (ROOT / 'web' / 'data' / 'craft-facts.js').read_text(encoding='utf-8')
    assert '@' not in text
    data = json.loads(text[text.index('=') + 1:text.rindex(';')])
    assert data['source'] == 'nasa-nssdca' and re.fullmatch(r'\d{4}-\d{2}-\d{2}', data['retrieved'])
    craft = data['craft']
    assert len(craft) >= 14 and {'Voyager 1', 'James Webb Space Telescope'} <= set(craft)
    assert not set(craft) & set(data['no_record'])
    for name, c in craft.items():
        assert re.fullmatch(r'\d{4}-\d{3}[A-Z]+|[A-Z0-9-]+', c['id']), name
        assert c['url'].startswith('https://nssdc.gsfc.nasa.gov/nmc/'), name
        assert c['launched'] is None or re.fullmatch(r'\d{4}-\d{2}-\d{2}', c['launched']), name
        for person in c['people']:
            assert len(person) == 3 and person[0], name


def test_observations_list_each_missions_own_record():
    """OS-6: knowledge/generated/observations.json says which missions observed each world, only as each mission's
    record lists it (Kepler's searched quarters, TESS's sectors and follow-up, the star in Gaia DR3), and the cards
    get it."""
    doc = json.loads((ROOT / 'knowledge' / 'generated' / 'observations.json').read_text(encoding='utf-8'))
    registry = {s['id'] for s in json.loads((ROOT / 'knowledge' / 'sources' / 'registry.json').read_text(encoding='utf-8'))}
    assert set(doc['sources'].values()) <= registry and re.fullmatch(r'\d{4}-\d{2}-\d{2}', doc['retrieved'])
    worlds = doc['worlds']
    assert len(worlds) > 4000 and sum('tess' in e for e in worlds.values()) > 50
    for name, e in worlds.items():
        assert set(e) <= {'kepler', 'tess', 'gaia'}, name
        if 'kepler' in e:
            first, last, n = e['kepler']
            assert 1 <= first <= last <= 17 and 1 <= n <= last - first + 1, name
        if 'tess' in e:
            toi, sectors, alerted, *counts = e['tess']
            assert re.fullmatch(r'TOI-\d+\.\d{2}', toi) and all(s > 0 for s in sectors), name
            assert alerted is None or re.fullmatch(r'\d{4}-\d{2}-\d{2}', alerted), name
            assert len(counts) == 3 and all(c >= 0 for c in counts), name
        if 'gaia' in e:
            assert e['gaia'][0].isdigit() and e['gaia'][1] > 0, name   # the id stays a string: too long for JS
    assert worlds['Kepler-186 f']['kepler'] == [1, 17, 17]
    chunk = next((ROOT / 'web' / 'data' / 'knowledge').glob('*.js')).read_text(encoding='utf-8')
    assert '"ob":{' in chunk


def test_microlensing_inventory_says_what_it_is_not():
    """OS-7: the archive's microlensing planets for the Nomad study, with their discovery credit, counts that add up,
    and the file's own warning that these are bound planets, not the study's free-floating positives."""
    doc = json.loads((ROOT / 'knowledge' / 'generated' / 'microlensing.json').read_text(encoding='utf-8'))
    assert doc['source'] == 'nasa-exoplanet-archive' and "discoverymethod='Microlensing'" in doc['query']
    assert 'does not list free-floating planets' in doc['what_this_is_not']
    planets = doc['planets']
    assert doc['count'] == len(planets) > 200
    assert sum(doc['by_facility'].values()) == sum(doc['by_year'].values()) == len(planets)
    assert len({p[0] for p in planets}) == len(planets)
    for p in planets:
        row = dict(zip(doc['columns'], p, strict=True))
        assert row['name'] and row['host'] and row['facility'] and 1990 < row['year'] <= 2100, row['name']
        assert row['paper_url'] is None or row['paper_url'].startswith('https://'), row['name']


def test_discovery_telescopes_data():
    """HX-1: web/data/telescopes.js holds every telescope the page knows, with NASA's counts, a launch from NSSDCA or
    GCAT, and the map's own credit; the page's facility names match the archive's."""
    text = (ROOT / 'web' / 'data' / 'telescopes.js').read_text(encoding='utf-8')
    data = json.loads(text[text.index('{'):text.rindex('}') + 1])
    assert re.fullmatch(r'\d{4}-\d{2}-\d{2}', data['retrieved']) and data['credit_gcat'].startswith('data from GCAT')
    keys = [t['key'] for t in data['telescopes']]
    assert keys[0] == 'kepler' and {'tess', 'gaia', 'hubble', 'jwst', 'cheops', 'corot'} <= set(keys)
    for t in data['telescopes']:
        assert t['archive']['planets'] > 0 and t['url'].startswith('https://')
        assert t['record'] or t['gcat'], f"{t['key']}: no launch record from NSSDCA or GCAT"
    kepler = data['telescopes'][0]
    assert kepler['map']['found'] > 2000 and kepler['record']['id'] == '2009-011A'
    src = (ROOT / 'web' / 'src' / '47i-telescopes.js').read_text(encoding='utf-8')
    sys.path.insert(0, str(ROOT / 'scripts' / 'knowledge'))
    import export_telescopes
    for _, _, _, facility, *_ in export_telescopes.TELESCOPES:
        assert f"'{facility}'" in src, f'47i-telescopes.js does not know the facility {facility}'


def test_roadster_data():
    """HX-2: the Roadster's file holds JPL's record (solution, observations, close passes with their ranges), a path
    since launch and today's position, all from Horizons."""
    text = (ROOT / 'web' / 'data' / 'roadster.js').read_text(encoding='utf-8')
    data = json.loads(text[text.index('=') + 1:].strip().rstrip(';'))
    assert data['source'].startswith('NASA JPL Horizons') and data['observations'] > 300
    assert 0.9 < data['perihelion_au'] < data['aphelion_au'] < 1.8
    assert len(data['path']) > 500 and data['laps'] >= 5
    assert 0.9 < data['now']['sun_au'] < 1.8
    assert any(e['body'] == 'Mars' and e['date'] == '2020-10-07' for e in data['encounters'])
    assert all(e['min_au'] <= e['au'] <= e['max_au'] for e in data['encounters'])


def test_explorers_data():
    """HX-2: every explorer beyond Earth orbit, from GCAT: each top-level craft once, what it carried under it, where
    it went in order, and the map's Horizons craft joined only on identifiers."""
    text = (ROOT / 'web' / 'data' / 'explorers.js').read_text(encoding='utf-8')
    data = json.loads(text[text.index('=') + 1:].strip().rstrip(';'))
    explorers = {e['n']: e for e in data['explorers']}
    assert len(explorers) > 300 and len(data['programmes']) > 10 and 'GCAT' in data['credit']
    assert [p for p, *_ in data['programmes'][:2]] == ['US', 'SU']
    assert [w for w, _ in explorers['Voyager 2']['to']][:4] == ['Jupiter', 'Saturn', 'Uranus', 'Neptune']
    assert explorers['Voyager 2']['h'] == 'Voyager 2' and explorers['Voyager 2']['r'].endswith('1977-076A')
    assert ['Huygens', 'Titan', 'Titan lander'] in explorers['Cassini']['c'] and 'Huygens' not in explorers
    assert explorers['Curiosity']['l'][0] == 'Mars' and 'Mars' in explorers['Curiosity']['g']
    assert explorers['Cassini']['l'][3] == 'Deorbited at end of mission'                 # GCAT's words, for SSR-3
    assert explorers['Peregrine Mission One']['l'][3] == 'Lunar lander, missed Moon'   # never shown as a landing
    assert sum(e['n'] == 'Luna-16 VA' for e in data['explorers']) <= 1   # a later phase is not another explorer
    assert all(e['g'] and set(e['g']) <= set(data['groups']) for e in data['explorers'])
    # NASA's NSSDCA records, joined on the COSPAR id; the map's non-egg craft are marked (k) and open the map
    assert data['nasa']['source'].startswith('NASA NSSDCA') and explorers['Voyager 2']['r'].endswith('1977-076A')
    assert 'Titan' in explorers['Voyager 2']['v'][0] and sum('v' in e for e in data['explorers']) > 100
    assert explorers['Pioneer 10']['h'] == 'Pioneer 10' and explorers['Pioneer 10']['k'] == 1
    assert 'k' not in explorers['Voyager 2']


def test_explorer_records_join_on_identifiers():
    """HX-2: every NSSDCA record is keyed by a COSPAR id GCAT gives, and one whose launch date differs from GCAT's is
    never shown; no people's names are kept in it."""
    nasa = json.loads((ROOT / 'knowledge' / 'exploration' / 'nssdca.json').read_text(encoding='utf-8'))
    craft = json.loads((ROOT / 'knowledge' / 'exploration' / 'craft.json').read_text(encoding='utf-8'))['craft']
    cospar = {c['ids'].get('cospar'): c['launched'] for c in craft if c['where'] == 'beyond Earth orbit'}
    assert set(nasa['records']) <= set(cospar) and not set(nasa['records']) & set(nasa['unanswered'])
    for k, r in nasa['records'].items():
        assert r['url'].endswith(k) and 'people' not in r
        assert r['launched'] == cospar[k] or k in nasa['launch_date_differs'], k
