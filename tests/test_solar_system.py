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
    assert pages == {m for ms in mod.ROUND_MOONS.values() for m in ms}   # all 19 have a page (SSR-2a to 2e)
    moon = next(b for b in data['bodies'] if b['name'] == 'Moon')
    assert all(f['source'] in data['sources'] for f in moon['features'])


def test_a_feature_not_on_its_page_stops_the_build():
    """A quoted line passes only if NASA's page has it word for word."""
    mod = _module()
    pages = {k: '<p>nothing here</p>' for k in mod.SOURCES}
    assert any('Moon' in p and 'is not on' in p for p in mod.check_curated(pages))


def test_outer_solar_system_is_sourced_and_labelled():
    """SSR-5: the three regions are NASA's words; the two unsettled finds are labelled TENTATIVE and CANDIDATE, dated,
    and quoted from their studies; a line missing from its page, or a study's dates, stops the build."""
    mod = _module()
    assert list(mod.OUTER_REGIONS) == ['Kuiper Belt', 'scattered disk', 'detached objects']
    assert all(src == 'nasa-kuiper' for lines in mod.OUTER_REGIONS.values() for *_, src in lines)
    labels = {name: (status, dates) for name, status, dates, _, _ in mod.OUTER_TENTATIVE}
    assert labels['2017 OF201'][0] == 'CANDIDATE' and labels['A second Kuiper Belt?'][0] == 'TENTATIVE'
    assert all(any(y in dates for y in ('2024', '2025', '2026')) for _, dates in labels.values())   # dated
    assert all(mod.SOURCES[src][1] == 'paper' for *_, src in mod.OUTER_TENTATIVE)
    pages = {k: '<p>nothing here</p>' for k in mod.SOURCES}
    found = ' '.join(mod.check_curated(pages))
    assert 'scattered disk' in found and '2017 OF201' in found and "'21 May 2025' is not on" in found
    assert 'Haumea' in found                                            # the dwarf planets' moons are checked too
    data = json.loads(DATA.read_text(encoding='utf-8'))
    web = mod.render_web(data)
    assert '"dwarf_moons"' in web and 'Dysnomia' in web and '"status":"CANDIDATE"' in web


def test_craft_on_the_way_are_sourced_and_eggs_stay_hidden():
    """SSR-7: each craft still travelling to a world is quoted from its mission page or has its date labels checked
    there; an egg craft names a real easter egg (48-gallery.js), so the page can keep it ??? until found."""
    mod = _module()
    assert {m[0] for m in mod.NEXT_MISSIONS} == {'Europa Clipper', 'JUICE', 'Dragonfly'}
    for craft, egg, worlds, arrives, lines, plain, needles, src in mod.NEXT_MISSIONS:
        assert worlds and arrives and src in mod.SOURCES
        assert lines or (plain and needles), craft                     # quoted, or a plain line backed by the page
        if egg:
            assert f"id: '{egg}'" in (ROOT / 'web' / 'src' / '48-gallery.js').read_text(encoding='utf-8'), egg
    found = ' '.join(mod.check_curated({k: '<p>nothing here</p>' for k in mod.SOURCES}))
    assert 'Europa Clipper' in found and "'Arrival Late 2034' is not on" in found


def test_moon_names_fit_the_saved_progress_pattern():
    """The moons opened are saved as names matching one pattern, kept in two places (48-gallery.js's mergeProgress and
    the account database's check_journeys): both must carry the same one, and every moon with a page must fit it, or
    opening that moon would never be saved."""
    import re
    pattern = '^[A-Za-z]{2,20}$'
    assert f'/{pattern}/.test(v)' in (ROOT / 'web' / 'src' / '48-gallery.js').read_text(encoding='utf-8')
    assert f"!~ '{pattern}'" in (ROOT / 'supabase' / 'migrations' / '20261216180000_progress_journeys.sql').read_text(encoding='utf-8')
    text = (ROOT / 'web' / 'data' / 'solar.js').read_text(encoding='utf-8')
    solar = json.loads(text[text.index('{'):text.rindex('}') + 1])
    assert solar['moons'] and all(re.fullmatch(pattern, name) for name in solar['moons'])
