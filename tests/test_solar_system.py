"""SSR-1 (docs/plans/SOLAR_SYSTEM_RENAISSANCE.md): the Solar System's worlds, a source on every value."""
from __future__ import annotations

import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'knowledge' / 'solar-system' / 'bodies.json'


def _module():
    spec = importlib.util.spec_from_file_location('build_solar_system', ROOT / 'scripts' / 'knowledge' / 'build_solar_system.py')
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_every_world_and_every_value_has_a_source():
    """The committed file passes the builder's own checks: the schema, and every value citing a listed source with
    an https URL and the date it was read."""
    mod = _module()
    data = json.loads(DATA.read_text(encoding='utf-8'))
    assert mod.problems(data) == []
    kinds = [b['type'] for b in data['bodies']]
    assert kinds.count('planet') == 8 and kinds.count('dwarf_planet') == 5 and kinds.count('moon') == 19   # SSR-D2
    assert {b['name'] for b in data['bodies'] if b['type'] == 'moon'} == {m for ms in mod.ROUND_MOONS.values() for m in ms}
    assert all(s['retrieved'] == data['built'] for s in data['sources'].values())


def test_values_agree_with_what_nasa_and_jpl_publish():
    """A few values anyone can check on NASA's and JPL's pages, so a parsing slip cannot pass."""
    bodies = {b['name']: b for b in json.loads(DATA.read_text(encoding='utf-8'))['bodies']}

    def v(name, key):
        return bodies[name]['values'][key]['value']
    assert v('Earth', 'diameter_km') == 12756 and v('Earth', 'mean_temperature_c') == 15
    assert v('Mars', 'surface_gravity_m_s2') == 3.7 and v('Mars', 'orbital_period_d') == 687
    assert v('Europa', 'radius_km') == 1560.8 and abs(v('Titan', 'surface_gravity_m_s2') - 1.354) < 0.01
    assert bodies['Charon']['discovery']['year'] == 1978 and bodies['Pluto']['discovery']['by'] == 'Clyde Tombaugh'
    assert bodies['Neptune']['discovery']['by'] == 'Le Verrier and Galle'
    assert v('Eris', 'diameter_km') == 2400 and bodies['Eris']['values']['diameter_km']['source'] == 'nasa-eris'
    assert bodies['Moon']['values']['mass_kg']['derived'].startswith('GM / G')     # worked out, and says how


def test_a_value_without_a_source_stops_the_build():
    """The advisor notes' rule: no source URL, no import."""
    mod = _module()
    data = json.loads(DATA.read_text(encoding='utf-8'))
    data['bodies'][0]['values']['made_up'] = {'value': 1, 'unit': '', 'source': 'nowhere'}
    data['sources']['nasa-factsheet']['source_url'] = 'http://insecure.example'
    found = ' '.join(mod.problems(data))
    assert "source 'nowhere' is not listed" in found and 'nasa-factsheet' in found


def test_curated_facts_must_be_on_their_page():
    """A curated line passes only if its words are on the NASA page, as whole words ('Galle', not 'Gallery')."""
    mod = _module()
    pages = {k: '<p>nothing here</p>' for k in mod.SOURCES}
    pages['nasa-neptune'] = '<p>1846 Gallery Le Verrier</p>'
    found = mod.check_curated(pages)
    assert "Neptune: 'Galle' is not on" in ' '.join(found)
    assert any('Eris diameter_km' in f for f in found)


def test_moon_pages_are_built_from_the_records():
    """SSR-2: web/data/solar.js is exactly what the builder makes from bodies.json; only moons with NASA's quoted
    lines get a page (the Moon first, then one family at a time), and every line cites a listed source."""
    mod = _module()
    data = json.loads(DATA.read_text(encoding='utf-8'))
    assert (ROOT / 'web' / 'data' / 'solar.js').read_text(encoding='utf-8') == mod.render_web(data)
    pages = {b['name'] for b in data['bodies'] if b.get('features')}
    assert {'Moon', 'Io', 'Europa', 'Ganymede', 'Callisto', 'Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea', 'Titan',
            'Iapetus'} <= pages <= {m for ms in mod.ROUND_MOONS.values() for m in ms}
    moon = next(b for b in data['bodies'] if b['name'] == 'Moon')
    assert all(f['source'] in data['sources'] for f in moon['features'])


def test_a_feature_not_on_its_page_stops_the_build():
    """A quoted line passes only if NASA's page has it word for word."""
    mod = _module()
    pages = {k: '<p>nothing here</p>' for k in mod.SOURCES}
    assert any('Moon' in p and 'is not on' in p for p in mod.check_curated(pages))
