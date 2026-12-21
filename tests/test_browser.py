"""The star map in a real browser (headless Chromium via Playwright).

Serves web/ on a local port and drives the actual page, with its Content Security Policy in force.
Skipped when Playwright or its Chromium isn't installed:

    pip install playwright && python -m playwright install chromium
"""

import functools
import http.server
import json
import re
import threading
import time
from pathlib import Path

import pytest

WEB = Path(__file__).resolve().parents[1] / 'web'
HARNESS = Path(__file__).resolve().parent / 'browser' / 'harness.js'
sync_api = pytest.importorskip('playwright.sync_api')


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


@pytest.fixture(scope='module')
def site():
    handler = functools.partial(QuietHandler, directory=str(WEB))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f'http://127.0.0.1:{server.server_address[1]}/index.html'
    server.shutdown()


@pytest.fixture(scope='module')
def browser():
    with sync_api.sync_playwright() as p:
        try:
            b = p.chromium.launch()
        except Exception as e:   # noqa: BLE001 - Chromium not downloaded: skip, don't fail
            pytest.skip(f'Chromium not available: {e}')
        yield b
        b.close()


@pytest.fixture(autouse=True)
def close_pages(request):
    """Close each test's pages when it ends: left open, every page's animation keeps running in the one shared
    browser, and late tests with tight waits (the camp's tilt, the suggestions) start timing out."""
    yield
    if 'browser' in request.fixturenames:
        for context in list(request.getfixturevalue('browser').contexts):
            context.close()


PIXEL_PNG = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'
                          '1f15c4890000000d49444154789c6360000000000500010d0a2db40000000049454e44ae426082')


def blank_image(route):
    route.fulfill(status=200, content_type='image/png', body=PIXEL_PNG)


def open_page(browser, url, errors, init_script=None):
    page = browser.new_page(viewport={'width': 1280, 'height': 1000})
    # A fixed afternoon, so time-of-day achievements (NIGHT SHIFT after midnight, anniversaries) don't depend on
    # when the tests run (a CI run crossing midnight UTC once earned an extra one).
    page.clock.set_system_time('2026-10-14T15:00:00')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.route('**/alasky.cds.unistra.fr/**', blank_image)   # no third-party calls in tests
    if init_script:
        page.add_init_script(init_script)
    page.goto(url)
    page.wait_for_load_state('load')
    return page


def test_galleria_photos_fit_and_slider_stays(browser, site):
    """Galleria photos: sharp copies (480 wide), tall ones shrink to fit, the planet strip shows whole planets, and
    earning PHOTO FINISH (which redraws the Galleria) leaves the slider on the pixel art."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {kepler: '2026-10-14', sun: '2026-10-14'},"
                  " ach: {}, systems: [], toured: true}))")
    page.reload()
    page.click('#open-gallery')
    page.click('.egg-card[data-egg="kepler"]')
    page.wait_for_function("() => document.querySelector('.morph canvas').width >= 480")
    box = page.locator('.morph canvas').bounding_box()
    assert box['height'] <= 284 and box['width'] <= 244                                       # tall photo shrinks
    page.fill('.morph input', '100')
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('photo-finish')")
    assert page.input_value('.morph input') == '100'
    page.click('#gallery-close')
    page.click('#open-gallery')
    page.click('.egg-card[data-egg="sun"]')
    assert page.eval_on_selector('.planet-strip img', "i => getComputedStyle(i).objectFit") == 'contain'
    assert not errors, errors


def test_fun_facts_shuffle_each_time_a_card_opens(browser, site):
    """A found card's FUN FACTS come in a fresh random order each time it opens (always the same facts), and a
    redraw while it is open (earning PHOTO FINISH) keeps the order."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {kepler: '2026-10-14'},"
                  " ach: {}, systems: [], toured: true}))")
    page.reload()
    page.click('#open-gallery')
    facts = "() => [...document.querySelectorAll('#pane-eggs ul.facts li')].map(li => li.textContent)"
    orders = set()
    for _ in range(12):   # 3 facts, 6 orders: twelve openings all alike would be a 1 in 362 million chance
        page.click('.egg-card[data-egg="kepler"]')
        orders.add(tuple(page.evaluate(facts)))
        page.click('.egg-top .back')
    assert len({frozenset(o) for o in orders}) == 1 and len(next(iter(orders))) == 3   # the same three facts
    assert len(orders) > 1                                                               # in more than one order
    page.click('.egg-card[data-egg="kepler"]')
    before = page.evaluate(facts)
    page.fill('.morph input', '100')
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('photo-finish')")
    page.wait_for_timeout(300)
    assert page.evaluate(facts) == before                                                # a redraw keeps the order
    assert not errors, errors


def test_universe_sectors_and_lost_astronaut(browser, site):
    """UNIVERSE swaps the map for the zoom-out ladder; ◀ ▶ and the arrow keys step through seven sectors (COSMIC
    ZOOM; the Solar System first, SSR-5); a flare drifts by (forced with ?astronaut) and catching it is LOST IN ORBIT."""
    errors = []
    page = open_page(browser, site + '?astronaut', errors)
    page.click('#universe')
    assert page.locator('#uni-title').inner_text() == 'SCALE 2 / 7 · THE SOLAR SYSTEM'
    assert 'Sedna swings from 76 to about 1,200 AU' in page.locator('#uni-facts').inner_text()
    assert page.locator('#uni-purpose').inner_text().startswith('ATLAS · ')          # what the screen is for
    assert page.locator('#uni-address [aria-current]').inner_text() == 'THE SUN'      # the cosmic address
    page.click('#uni-address button[data-scale="2"]')
    assert 'OUR NEIGHBOURHOOD' in page.locator('#uni-title').inner_text()
    page.click('#uni-address button[data-scale="3"]')
    assert 'THE MILKY WAY' in page.locator('#uni-title').inner_text()
    page.click('#uni-address button[data-scale="1"]')
    page.focus('#universe-view')                                      # the keys below step from the view
    assert page.locator('#map').is_hidden() and page.locator('#universe-view').is_visible()
    lit = "() => { const c = document.getElementById('universe-view'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n; }"
    page.wait_for_function(f"({lit})() > 100")
    for _ in range(5):
        page.keyboard.press('ArrowRight')                             # focus is on the universe view
    assert page.locator('#uni-title').inner_text().endswith('THE OBSERVABLE UNIVERSE')
    assert page.locator('#uni-out').is_disabled()
    for _ in range(6):
        page.click('#uni-in')
    assert page.locator('#map').is_visible()                            # sector 1 is the map itself
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('cosmic-zoom')")
    page.click('#uni-out')
    page.wait_for_function("() => { const f = document.getElementById('universe-view').dataset.flare;"
                           " return Boolean(f) && +f.split(',')[0] > 12 && +f.split(',')[0] < 180; }")   # drifted onto the canvas
    x, y = map(int, page.get_attribute('#universe-view', 'data-flare').split(','))
    box = page.locator('#universe-view').bounding_box()
    page.mouse.click(box['x'] + x * box['width'] / 192, box['y'] + y * box['height'] / 192)
    page.wait_for_selector('.toast:has-text("LOST IN ORBIT")')
    assert 'lost-in-orbit' in page.evaluate("localStorage.getItem('starmap.progress.v1')")
    page.click('#universe')                                             # and back to the map
    assert page.locator('#map').is_visible() and page.locator('#uni-nav').is_hidden()
    assert not errors, errors


def test_phone_controls_fit_on_screen(browser, site):
    """On a 375-pixel phone every visible button sits inside the screen (the system tools once ran off the edge)."""
    errors = []
    page = browser.new_page(viewport={'width': 375, 'height': 740}, is_mobile=True, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(site)
    page.fill('#query', 'Kepler-90')
    page.press('#query', 'Enter')
    page.wait_for_selector('#sys-tools:not([hidden])')
    outside = page.evaluate("""() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.closest('dialog'))
        .filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).map(b => b.id || b.textContent)""")
    assert outside == [], outside
    page.click('#sys-in', timeout=3000)                               # and it can be tapped
    assert not errors, errors


def test_phone_shows_what_was_picked(browser, site):
    """Navigation Sprint 1 on a phone (docs/plans/NAVIGATION_FINDINGS.md): a pick brings the system into view
    (NAV-002) and MAP ↑ goes back up; the map's controls are at least 24 px (NAV-010); the page does not jump while
    it loads, the spotlight chips being in index.html from the start (NAV-014)."""
    errors = []
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page.add_init_script("""window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries())
        if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });""")
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(site)
    page.wait_for_function("() => !document.getElementById('loading')")
    page.wait_for_timeout(500)
    assert page.evaluate('window.__cls') < 0.05                       # NAV-014 (0.099 on a desktop before, more here)
    assert page.locator('#chips button[data-name]').count() == 14
    small = page.evaluate("""() => ['zoom-in', 'zoom-out', 'fps'].map(id => document.getElementById(id).getBoundingClientRect())
        .filter(r => r.width < 24 || r.height < 24).length""")
    assert small == 0                                                  # NAV-010
    in_view = "() => { const r = document.getElementById('sys-title').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }"
    assert not page.evaluate(in_view)                                  # the system panel starts below the map
    page.locator('#chips button[data-name="Kepler-90"]').tap()
    page.wait_for_function(in_view, timeout=3000)                     # NAV-002: the pick comes into view
    assert 'KEPLER-90' in page.locator('#sys-title').inner_text()
    page.locator('#sys-map').tap()
    page.wait_for_function("() => { const r = document.getElementById('map').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }", timeout=3000)
    assert page.evaluate('document.activeElement.id') == 'map'
    box = page.locator('#map').bounding_box()
    page.touchscreen.tap(box['x'] + box['width'] * 0.55, box['y'] + box['height'] * 0.5)   # a star on the map
    page.wait_for_function(in_view, timeout=3000)
    assert not errors, errors


def test_first_visit_fonts_do_not_shift_the_page(browser, site):
    """NAV-014 on a first visit: over a real network the pixel fonts used to arrive after the first paint and move
    the whole page (0.47 on a wide screen); index.html preloads them. Every request waits 0.1 s, as on the web."""
    page = browser.new_page(viewport={'width': 1280, 'height': 1000})   # a new context: nothing cached
    page.add_init_script("""window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries())
        if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });""")

    def slow(route):
        time.sleep(0.1)
        route.continue_()
    page.route('**/*', slow)
    page.goto(site)
    page.wait_for_function("() => !document.getElementById('loading')", timeout=60000)
    page.wait_for_timeout(1500)
    assert page.evaluate('window.__cls') < 0.05
    page.context.close()


def test_back_and_forward_stay_on_the_map(browser, site):
    """NAV-001, NAV-006, NAV-013: each new place is a history entry, so Back and Forward walk the systems and pages
    seen (an open profile closes first) and Back to the first page is the start screen, not another site; a zoom
    replaces the entry; NO SIGNAL has its own address; "Kepler-22 b" opens that planet's profile."""
    errors = []
    page = open_page(browser, site, errors)
    page.wait_for_function("() => !document.getElementById('loading')")
    title = page.locator('#sys-title')

    def shows(text):
        page.wait_for_function("t => document.getElementById('sys-title').textContent === t", arg=text, timeout=5000)

    def search(q):
        page.fill('#query', q)
        page.press('#query', 'Enter')

    page.click('#chips .chip[data-name="Kepler-10"]')
    shows('KEPLER-10')
    search('Kepler-90')
    shows('KEPLER-90')
    page.wait_for_timeout(300)
    length = page.evaluate('history.length')
    page.click('#sys-in')
    page.wait_for_timeout(600)
    assert page.evaluate('history.length') == length                  # a zoom replaces, never pushes
    search('Mars')
    page.wait_for_selector('#planet-view[open]', timeout=3000)
    page.go_back()
    shows('KEPLER-90')
    page.wait_for_selector('#planet-view[open]', state='detached', timeout=3000)
    page.go_back()
    shows('KEPLER-10')
    page.go_forward()
    shows('KEPLER-90')
    page.go_back()
    page.go_back()
    shows('PICK A STAR')
    assert page.url.startswith(site.rsplit('/', 1)[0])                # still on the map
    search('nothing-here-at-all')
    shows('NO SIGNAL')
    assert page.evaluate('decodeURIComponent(location.hash)') == '#nothing-here-at-all'
    search('Kepler-22 b')
    page.wait_for_selector('#planet-view[open]', timeout=5000)
    assert 'KEPLER-22 B' in page.locator('#planet-view-title').inner_text().upper()
    page.wait_for_function("""() => location.hash.startsWith('#Kepler-22?')
        && new URLSearchParams(location.hash.split('?')[1]).get('planet') === 'Kepler-22 b'""", timeout=3000)
    page.go_back()
    shows('NO SIGNAL')
    assert title.inner_text() == 'NO SIGNAL'
    page.go_forward()
    page.wait_for_selector('#planet-view[open]', timeout=5000)        # Forward reopens the planet
    page.reload()
    page.wait_for_selector('#planet-view[open]', timeout=5000)        # and so does a refresh
    assert 'KEPLER-22 B' in page.locator('#planet-view-title').inner_text().upper()
    page.goto(site + '#Kepler-22?planet=Kepler-22%20z')                # a planet the system lacks: just the system
    shows('KEPLER-22')
    page.goto(site + '#%E0%A4%A')                                      # a broken escape: ignored, nothing breaks
    page.wait_for_timeout(300)
    assert not errors, errors


def test_wide_screen_keeps_its_place_and_skip_links(browser, site):
    """On a wide screen a pick does not scroll (the map and system sit side by side); the first Tab stops are the
    skip links to the map and the system view (NAV-009)."""
    errors = []
    page = open_page(browser, site, errors)
    page.wait_for_function("() => !document.getElementById('loading')")
    assert not page.locator('#sys-map').is_visible()
    page.keyboard.press('Tab')                                         # a fresh page: the first stop
    assert page.evaluate('document.activeElement.textContent') == 'Skip to the map'
    assert page.locator('.skip-links .skip').first.is_visible()
    page.keyboard.press('Enter')
    assert page.evaluate('document.activeElement.id') == 'map'
    page.reload()
    page.wait_for_function("() => !document.getElementById('loading')")
    page.keyboard.press('Tab')
    page.keyboard.press('Tab')
    page.keyboard.press('Enter')
    assert page.evaluate('document.activeElement.id') == 'system'
    page.evaluate('scrollTo(0, 0)')
    page.locator('#chips button[data-name="Kepler-22"]').click()
    page.wait_for_timeout(500)
    assert page.evaluate('scrollY') == 0
    assert not errors, errors


def test_planets_found_by_name(browser, site):
    """NAV-004: a planet's name opens the Solar System with its profile, as a moon's name does; Earth stays home and
    Pluto stays an easter egg."""
    errors = []
    page = open_page(browser, site, errors)
    page.wait_for_function("() => !document.getElementById('loading')")
    for query, name in (('Mars', 'MARS'), ('the planet neptune', 'NEPTUNE'), ('JUPITER', 'JUPITER')):
        page.fill('#query', query)
        page.press('#query', 'Enter')
        page.wait_for_selector('#planet-view[open]', timeout=3000)
        assert page.locator('#sys-title').inner_text() == 'THE SOLAR SYSTEM'
        assert name in page.locator('#planet-view').inner_text().upper()
        page.wait_for_function("n => decodeURIComponent(location.hash) === '#Sun?planet=' + n",
                               arg=name.capitalize(), timeout=3000)
        page.keyboard.press('Escape')
        page.wait_for_selector('#planet-view[open]', state='detached', timeout=3000)
    assert page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1') || '{}').eggs?.sun") is None   # not found by a planet
    page.fill('#query', 'Pluto')
    page.press('#query', 'Enter')
    page.wait_for_timeout(600)
    assert page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1')).eggs.pluto") is not None
    assert not errors, errors


def test_loading_screen_and_lost_in_orbit(browser, site):
    """The loading screen goes once the page is ready; the empty system view is LOST IN ORBIT, with a button that
    jumps to a random system."""
    errors = []
    page = open_page(browser, site, errors)
    page.wait_for_function("() => !document.getElementById('loading')")
    page.wait_for_timeout(300)
    lit = page.evaluate("""() => { const c = document.getElementById('system'), d = c.getContext('2d')
        .getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 120 && d[i + 2] < 120) n++; return n; }""")
    assert lit > 20                                                     # the orange visor and LOST IN ORBIT
    page.click('#info [data-random]')
    page.wait_for_function("() => document.getElementById('sys-title').textContent !== 'PICK A STAR'")
    page.fill('#query', 'nothing-here-at-all')
    page.press('#query', 'Enter')
    assert page.locator('#info [data-random]').count() == 1            # NO SIGNAL offers the jump too
    assert not errors, errors


def test_dwarf_planets_and_dwarf_king(browser, site):
    """Each of the five dwarf planets opens its close-up when named; finding all five earns DWARF KING."""
    errors = []
    page = open_page(browser, site, errors)
    for name in ['Ceres', 'haumea', 'MAKEMAKE', 'the eris', 'Pluto']:
        page.fill('#query', name)
        page.press('#query', 'Enter')
        page.wait_for_function(f"() => document.getElementById('sys-title').textContent === '{name.split()[-1].upper()}'")
        assert 'DWARF PLANET' in page.locator('#info').inner_text()
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('dwarf-king')")
    page.wait_for_timeout(300)                                          # a few frames of the close-up: no errors
    assert not errors, errors


def test_flight_log(browser, site):
    """SSR-3: a world's profile and a moon's page list the craft GCAT records reaching it, in order; a craft still
    hidden as an egg stays ???; ON THE MAP earns FLIGHT LOG; the link opens EXPLORERS on that world."""
    errors = []
    progress = "() => localStorage.getItem('starmap.progress.v1') || ''"
    page = open_page(browser, site, errors)
    log = page.locator('#planet-view .flight-log')
    page.fill('#query', 'Titan')
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.getElementById('planet-view').dataset.moon === 'Titan'")
    page.wait_for_selector('#planet-view .flight-log li')
    assert 'Huygens' in log.inner_text() and 'Cassini' in log.inner_text()       # carried down to Titan
    page.click('#profile-back')                                                 # Saturn's own log
    page.wait_for_selector('#planet-view .flight-log .flight-list li')
    text = log.inner_text()
    assert 'First to get there: Pioneer 11, 1979-06-07' in text and 'Cassini' in text and 'Deorbited at end of mission' in text
    assert 'Voyager' not in text and '???' in text                              # the Voyagers are still eggs
    page.keyboard.press('Escape')
    page.fill('#query', 'Europa')                                               # GCAT lists it under Jupiter
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.getElementById('planet-view').dataset.moon === 'Europa'")
    page.wait_for_function("() => document.querySelector('#planet-view .flight-log')?.textContent.includes(\"Jupiter's flight log\")")
    page.click('#profile-back')
    page.wait_for_selector('#planet-view .flight-log details')                  # Jupiter's 9 fold away
    page.click('#planet-view .flight-log summary')
    page.click('#planet-view .flight-log [data-flight="Spacecraft"]')          # Pioneer 10 on the SPACECRAFT map
    page.wait_for_function(f"() => ({progress})().includes('flight-log')")
    assert not page.locator('#planet-view').evaluate('d => d.open')
    page.fill('#query', 'the Moon')
    page.press('#query', 'Enter')
    page.wait_for_selector('#planet-view .flight-log details')                  # a long log folds away
    assert 'First to get there: AMS Luna-1, launched 1959-01-02' in log.inner_text()
    page.click('#planet-view [data-flight-world]')
    page.wait_for_selector('.explorers-list li')
    assert page.input_value('.explorers-world') == 'Moon'
    assert not errors, errors


def test_knowledge_links(browser, site):
    """SSR-7: ON THE WAY under a world's flight log lists the craft still travelling there, from each mission's page
    (an egg craft stays ??? until found); a round moon's page links to its planet's other round moons."""
    errors = []
    progress = "() => localStorage.getItem('starmap.progress.v1') || ''"
    page = open_page(browser, site, errors)
    log = page.locator('#planet-view .flight-log')
    on_the_way = "() => document.querySelector('#planet-view .on-the-way') !== null"
    page.fill('#query', 'Titan')
    page.press('#query', 'Enter')
    page.wait_for_function(on_the_way)
    assert "NASA's Dragonfly rotorcraft is to launch no earlier than July 2028 and arrive at Titan in late 2034." in log.inner_text()
    page.click('#planet-view [data-sibling="Rhea"]')                            # a sibling's page, same window
    page.wait_for_function("() => document.getElementById('planet-view').dataset.moon === 'Rhea'")
    assert page.locator('#planet-view [data-sibling="Titan"]').count() == 1
    page.keyboard.press('Escape')
    page.fill('#query', 'Europa')
    page.press('#query', 'Enter')
    page.wait_for_function(on_the_way)
    text = ' '.join(log.inner_text().split())
    assert '???: a craft still to be found, arriving in April 2030.' in text and 'Clipper' not in text   # still an egg
    page.keyboard.press('Escape')
    page.fill('#query', 'JUICE')                                                # find the egg
    page.press('#query', 'Enter')
    page.wait_for_function(f"() => ({progress})().includes('\"juice\"')")
    page.goto(site + '#Sun?planet=Jupiter')
    page.reload()
    page.wait_for_function(on_the_way)
    text = ' '.join(log.inner_text().split())
    assert 'JUICE, arriving in July 2031' in text and 'the first spacecraft to ever orbit a moon in the outer Solar System' in text
    assert 'arriving in April 2030' in text and 'Clipper' not in text
    assert not errors, errors


def test_outer_solar_system(browser, site):
    """SSR-5: the Kuiper Belt, the scattered disk and the detached objects in NASA's words, opening all three earns
    EDGE OF THE SUN; the two unsettled finds are labelled TENTATIVE and CANDIDATE with their dates; Eris, an egg,
    stays ??? until found; a found dwarf planet's profile lists its moons from NASA's page."""
    errors = []
    progress = "() => localStorage.getItem('starmap.progress.v1') || ''"
    page = open_page(browser, site, errors)
    page.fill('#query', 'Sun')
    page.press('#query', 'Enter')
    page.click('#open-outer')                                           # from the Solar System's own page
    page.wait_for_selector('.outer-region li')
    assert page.inner_text('#sys-title').strip() == 'OUTER SOLAR SYSTEM'
    label = page.get_attribute('#system', 'aria-label')                 # the drawing says what it shows
    assert 'Kuiper Belt' in label and 'zoom' not in label
    nasa = page.locator('.outer-region a').first                        # the name a voice command finds starts with the
    assert nasa.inner_text() == 'NASA' and nasa.get_attribute('aria-label').startswith('NASA: ')   # words on screen
    assert 'In 1930, Pluto became the first Kuiper Belt object to be discovered.' in page.inner_text('.outer-region')
    checked = page.inner_text('.outer-tentative')
    assert 'TENTATIVE' in checked and 'CANDIDATE' in checked and '2017 OF201' in checked and '21 May 2025' in checked
    page.click('[data-outer="scattered disk"]')
    assert '??? is an example of an object in the scattered disk' in page.inner_text('.outer-region')
    assert 'edge-of-the-sun' not in page.evaluate(progress)
    page.click('[data-outer="detached objects"]')
    assert 'Sedna is an example of a detached KBO.' in page.inner_text('.outer-region')
    page.wait_for_function(f"() => ({progress})().includes('edge-of-the-sun')")
    page.fill('#query', 'Eris')                                         # found: its name shows
    page.press('#query', 'Enter')
    page.wait_for_function(f"() => ({progress})().includes('\"eris\"')")
    shown = page.inner_text('#sys-title').strip()                       # a page's own title at least, never the zoom help
    assert page.get_attribute('#system', 'aria-label').startswith(f'{shown}: ') and 'zoom' not in page.get_attribute('#system', 'aria-label')
    page.evaluate("document.getElementById('sys-title').textContent = 'A LATER TITLE'")   # set after setScene: it follows
    assert page.get_attribute('#system', 'aria-label').startswith('A LATER TITLE: ')
    page.keyboard.press('Escape')
    page.fill('#query', 'scattered disk')
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.querySelector('.outer-region')?.textContent.includes('Eris is an example')")
    page.fill('#query', 'Haumea')
    page.press('#query', 'Enter')
    page.wait_for_function(f"() => ({progress})().includes('\"haumea\"')")
    page.goto(site + '#Sun?planet=Haumea')                              # its profile: the moons NASA names
    page.wait_for_selector('#planet-view .profile-dossier li')
    assert "Namaka is the inner moon, and Hi'iaka is the outer moon." in page.inner_text('#planet-view')
    assert not errors, errors


def test_moon_eggs(browser, site):
    """The round moons with a page are hidden eggs: a search opens the moon's page from its planet's profile;
    Jupiter's four earn GALILEAN MOONS, Saturn's seven SATURN'S SEVEN, Uranus's five URANUS'S FIVE, all 19 pages
    ROUND MOONS (Charon opens from Pluto); "Europa Clipper" stays the spacecraft."""
    errors = []
    progress = "() => localStorage.getItem('starmap.progress.v1') || ''"
    page = open_page(browser, site, errors)
    view = page.locator('#planet-view')
    for name, planet in [('the Moon', 'EARTH'), ('io', 'JUPITER'), ('Europa', 'JUPITER'), ('GANYMEDE', 'JUPITER'),
                         ('Callisto', 'JUPITER'), ('Mimas', 'SATURN'), ('enceladus', 'SATURN'), ('Tethys', 'SATURN'),
                         ('Dione', 'SATURN'), ('Rhea', 'SATURN'), ('Titan', 'SATURN')]:
        page.keyboard.press('Escape')
        page.fill('#query', name)
        page.press('#query', 'Enter')
        page.wait_for_function(f"() => document.getElementById('planet-view').dataset.moon === '{name.split()[-1].capitalize()}'")
        assert f'MOON OF {planet}' in view.inner_text().upper()
    found = page.evaluate(f"() => JSON.parse(({progress})())")
    assert 'galilean' in found['ach'] and 'saturn-seven' not in found['ach']
    page.keyboard.press('Escape')
    page.fill('#query', 'Iapetus')
    page.press('#query', 'Enter')
    page.wait_for_function(f"() => ({progress})().includes('saturn-seven')")
    for name, planet in [('Miranda', 'URANUS'), ('ariel', 'URANUS'), ('Umbriel', 'URANUS'), ('Titania', 'URANUS'),
                         ('Oberon', 'URANUS'), ('Triton', 'NEPTUNE')]:   # SSR-2d and 2e
        page.keyboard.press('Escape')
        page.fill('#query', name)
        page.press('#query', 'Enter')
        page.wait_for_function(f"() => document.getElementById('planet-view').dataset.moon === '{name.capitalize()}'")
        assert f'MOON OF {planet}' in view.inner_text().upper()
    found = page.evaluate(f"() => JSON.parse(({progress})())")
    assert 'uranus-five' in found['ach'] and 'round-moons' not in found['ach']   # 18 of the 19
    page.keyboard.press('Escape')
    page.fill('#query', 'Charon')                                       # from Pluto's profile
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.getElementById('planet-view').dataset.moon === 'Charon'")
    assert 'MOON OF PLUTO' in view.inner_text().upper() and 'double dwarf planet system' in view.inner_text()
    page.wait_for_function(f"() => ({progress})().includes('round-moons')")
    page.keyboard.press('Escape')
    page.fill('#query', 'Europa Clipper')
    page.press('#query', 'Enter')
    page.wait_for_function(f"() => ({progress})().includes('\"clipper\"')")
    page.click('#open-gallery')
    page.click('.egg-card[data-egg="io"]')                               # the card links NASA's photo, not a copy
    assert page.locator('#pane-eggs a[href="https://images.nasa.gov/details/PIA02308"]').count() == 1
    assert 'VOLCANOES' not in page.locator('#pane-eggs h3').first.inner_text()
    assert not errors, errors


def test_astronaut_wardrobe(browser, site):
    """"astronaut" stays secret until LOST IN ORBIT. Then: the 1st visit brings no outfit, the 2nd always one
    (DRESS-UP DAY); later visits roll at most every 15 minutes (Math.random is scripted here), and the legendary
    cowboy hat earns HOUSTON, WE HAVE A PROBLEM. Owned outfits can be worn from the card."""
    errors = []
    page = open_page(browser, site, errors, init_script="Math.random = () => (window.__rand && window.__rand.length ? window.__rand.shift() : 0.99);")
    page.fill('#query', 'astronaut')
    page.press('#query', 'Enter')
    assert page.locator('#sys-title').inner_text() == 'NO SIGNAL'          # not found yet: no hint
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {}, systems: [], toured: true,"
                  " toasts: false, ach: {'lost-in-orbit': '2026-10-14'}}))")
    page.goto(site)                       # not reload(): NO SIGNAL's own address (#astronaut) would search again
    visit = lambda: (page.fill('#query', 'astronaut'), page.press('#query', 'Enter'))
    visit()
    assert 'glad to see' in page.locator('#info').inner_text()           # 1st visit: nothing yet
    visit()
    assert 'New in the wardrobe' in page.locator('#info').inner_text()   # 2nd visit: always an outfit
    visit()
    assert 'come back in a little while' in page.locator('#info').inner_text()   # too soon to roll again
    page.clock.set_system_time('2026-10-14T15:20:00')                 # past the 15-minute cooldown (set, not run: deterministic)
    page.evaluate("window.__rand = [0.1, 0.99, 0.0]")                   # drop, legendary tier, the cowboy hat
    visit()
    assert 'Texas cowboy hat' in page.locator('#info').inner_text()
    saved = page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1'))")
    assert {'first-outfit', 'houston'} <= set(saved['ach']) and len(saved['outfits']) == 2
    page.click('.outfit-pick[data-outfit=""]')                         # wear the plain suit
    assert page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1')).outfit") == ''
    assert not errors, errors


def test_the_martian(browser, site):
    """The Martian: the farm opens only from "martian man" (and its #martian-man link), the egg is found, and the Galleria
    card shows the NASA references; a full crop earns SPACE FARMER (time fast-forwarded)."""
    errors = []
    page = open_page(browser, site, errors)
    page.fill('#query', 'the martian')                                  # only "martian man" finds it
    page.press('#query', 'Enter')
    assert page.locator('#sys-title').inner_text() == 'NO SIGNAL'
    page.fill('#query', 'Martian Man')
    page.press('#query', 'Enter')
    assert page.locator('#sys-title').inner_text() == 'MARTIAN MAN'
    assert 'martian' in page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1')).eggs")
    page.clock.run_for(61_000)                                          # a whole crop
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('space-farmer')")
    page.click('#open-gallery')
    page.click('.egg-card[data-egg="martian"]')
    page.wait_for_selector('#pane-eggs .planet-strip img')
    assert page.locator('#pane-eggs .planet-strip li').count() == 4
    page.goto(site + '#martian-man')                                    # a shared link opens it too
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'MARTIAN MAN'")
    assert not errors, errors


def test_page_checks(browser, site):
    """The full in-page check list (search, zoom, highlights, system view, easter egg, case files...)."""
    errors = []
    page = open_page(browser, site, errors)
    chunks = page.evaluate('window.STARMAP.chunks')
    for k in range(chunks):   # all details loaded up front, so the checks can run step by step
        page.add_script_tag(url=f'data/details/{k:02d}.js')
    # evaluate() runs through the DevTools protocol, so the page's CSP (no inline scripts) stays on
    page.evaluate(HARNESS.read_text(encoding='utf-8'))
    lines = page.locator('#results').inner_text().splitlines()
    failures = [line for line in lines if line.startswith(('FAIL', 'EXCEPTION'))]
    assert not failures, '\n'.join(failures)
    assert sum(line.startswith('PASS') for line in lines) >= 40
    assert not errors, errors


def test_details_load_on_demand(browser, site):
    """Opening a link loads only that system's details chunk, then draws it."""
    errors, requested = [], []
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requested.append(r.url) if '/data/details/' in r.url else None)
    page.route('**/alasky.cds.unistra.fr/**', blank_image)
    page.goto(site + '#Kepler-90')
    page.wait_for_selector('#info table')
    assert page.locator('#sys-title').inner_text() == 'KEPLER-90'
    assert len(requested) == 1, requested
    assert not errors, errors


def test_no_trails_after_canvas_discard(browser, site):
    """Browsers may wipe off-screen canvases in background tabs; frames must not smear afterwards."""
    errors = []
    capture = """
      window.CANVASES = [];
      const make = document.createElement.bind(document);
      document.createElement = (tag, ...a) => {
        const el = make(tag, ...a);
        if (String(tag).toLowerCase() === 'canvas') window.CANVASES.push(el);
        return el;
      };"""
    page = open_page(browser, site + '#Kepler-90', errors, init_script=capture)
    page.wait_for_selector('#info table')
    page.wait_for_timeout(300)
    corner = page.evaluate("""() => {
      for (const c of window.CANVASES) c.getContext('2d').clearRect(0, 0, c.width, c.height);
      const ctx = document.getElementById('system').getContext('2d');
      ctx.fillStyle = '#ff00ff'; ctx.fillRect(0, 0, 256, 160);   // a stale frame that must not survive
      return new Promise(r => setTimeout(() => r([...ctx.getImageData(2, 2, 1, 1).data]), 300));
    }""")
    assert corner[0] < 40 and corner[2] < 60, corner
    assert not errors, errors


def test_framed_page_shows_only_a_link(browser, site):
    """Clickjacking guard: inside another site's frame the page is replaced by a link out."""
    page = browser.new_page()
    page.set_content(f'<iframe src="{site}" width="800" height="600"></iframe>')
    frame = page.frames[1]
    frame.wait_for_load_state('load')
    assert frame.locator('a[target="_top"]').count() == 1
    assert frame.locator('#map').count() == 0


def test_spacecraft_and_iss_easter_eggs(browser, site):
    errors = []
    page = open_page(browser, site + '#Spacecraft', errors)
    page.wait_for_selector('#info table')
    names = page.locator('#info .table-wrap:not(.other-craft) tbody tr td:nth-child(2)').all_inner_texts()
    assert all(n == '??? · find it by name' for n in names) and len(names) >= 17   # nothing found yet: all hidden
    assert page.locator('#sys-title').inner_text() == 'SPACECRAFT'
    assert not page.locator('#sys-tools').is_hidden()        # zoom / FIT work on the frozen Solar System
    page.click('#sys-fit')
    assert page.locator('canvas.craft-icon').count() == 0          # no pixel art until found
    page.goto(site + '#jwst')                                      # naming one reveals it
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'JAMES WEBB SPACE TELESCOPE'")
    page.wait_for_selector('#info tr.focus')
    assert 'James Webb' in page.locator('#info tr.focus').inner_text()
    page.wait_for_selector('.craft-records details[open]')         # OS-5: its NASA record and team, found only
    records = page.locator('.craft-records').inner_text()
    assert 'Ariane 5' in records and 'THE TEAM, AS NASA LISTS IT' in records and '2021-130A' in records
    assert 'Voyager' not in records                                # craft not found yet stay hidden
    page.goto(site + '#Spacecraft')                                # ...and it stays revealed
    page.wait_for_selector('#info table')
    names = page.locator('#info .table-wrap:not(.other-craft) tbody tr td:nth-child(2)').all_inner_texts()
    assert 'James Webb Space Telescope' in names and names.count('??? · find it by name') == len(names) - 1
    page.goto(site + '#ISS')
    page.wait_for_timeout(200)
    page.evaluate("document.getElementById('query').value = 'space station';"
                  "document.getElementById('search').requestSubmit()")
    assert page.locator('#sys-title').inner_text() == 'INTERNATIONAL SPACE STATION'
    assert page.locator('#sys-tools').is_hidden()             # nothing to zoom on the ISS card
    page.wait_for_timeout(300)                                 # a few animation frames: no errors
    assert not errors, errors


def test_kepler_telescope_and_pluto(browser, site):
    """The Kepler easter egg opens from search and from its sprite on the map; Pluto joins the Sun's table."""
    errors = []
    page = open_page(browser, site + '#Kepler', errors)
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'THE KEPLER SPACE TELESCOPE'")
    assert 'Goodnight Kepler' in page.locator('#info').inner_text()
    assert page.locator('#sys-tools').is_hidden()
    page.goto(site + '#Kepler-90')
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'KEPLER-90'")
    box = page.locator('#map').bounding_box()
    scale = box['width'] / 192                                  # the sprite sits at map pixel (5, 7), 22 x 10
    page.mouse.click(box['x'] + 15 * scale, box['y'] + 11 * scale)
    page.wait_for_function("() => location.hash === '#Kepler'")
    page.goto(site + '#Sun')
    page.wait_for_selector('#info table')
    assert 'Pluto' in page.locator('#info tbody').inner_text()
    assert 'dwarf planet' in page.locator('#info tbody').inner_text()
    page.wait_for_timeout(300)
    assert not errors, errors


def test_galleria_game(browser, site):
    """The Galleria: silhouettes until found; a search unlocks one (pop-up, saved in this browser);
    achievements; reset."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.clear()")
    page.reload()
    page.click('#open-gallery')
    assert page.locator('.egg-card').count() == 65   # 38, the seven launch sites (HX-4), the Roadster (HX-2), the 19 round moons
    assert page.locator('.egg-card.found').count() == 0
    page.click('#gallery-close')
    page.fill('#query', 'lucy')
    page.press('#query', 'Enter')
    page.wait_for_selector('.toast.egg')
    assert 'TROJAN TOUR' in page.locator('.toast.egg').inner_text()
    assert 'lucy' in page.evaluate("localStorage.getItem('starmap.progress.v1')")
    page.click('#open-gallery')
    assert page.locator('.egg-card.found').count() == 1
    page.click('.egg-card[data-egg="lucy"]')
    page.wait_for_selector('.morph canvas')                        # the real photo, with the pixelation slider
    assert 'Lucy' in page.locator('#pane-eggs').inner_text()
    page.click('#gallery-close')
    page.fill('#query', 'Kepler-90')                                # a famous world
    page.press('#query', 'Enter')
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('eight-worlds')")
    page.click('#open-gallery')
    page.click('#tab-ach')
    earned = page.locator('.ach-list li.on').all_inner_texts()
    assert any('CURIOUS MIND' in a for a in earned) and any('EIGHT WORLDS' in a for a in earned)
    page.reload()                                                   # survives a reload (and so a site update)
    page.click('#open-gallery')
    assert page.locator('.egg-card.found').count() == 1
    page.click('#tab-set')
    page.wait_for_function("() => document.getElementById('set-storage').textContent.includes('Saved in this browser')")
    with page.expect_download() as dl:                              # backup file
        page.click('#set-export')
    backup = Path(dl.value.path()).read_text(encoding='utf-8')
    assert '"lucy"' in backup and '"eight-worlds"' in backup
    page.click('#set-reset')
    page.click('#set-reset')                                        # asks twice
    page.click('#tab-eggs')
    assert page.locator('.egg-card.found').count() == 0
    page.click('#tab-set')
    page.set_input_files('#set-import-file', files=[{'name': 'p.json', 'mimeType': 'application/json',
                                                     'buffer': backup.encode()}])
    page.wait_for_function("() => (document.getElementById('set-reset-note').textContent || '').includes('loaded')")
    page.click('#tab-eggs')
    assert page.locator('.egg-card.found').count() == 1               # restored from the file
    assert not errors, errors


def test_rank_header_badges_and_podium(browser, site):
    """The rank (a star's life) shows in the page header; badges and the showcase on the profile; a podium."""
    errors = []
    page = open_page(browser, site, errors)
    ids = ['first-light', 'star-hopper', 'dice', 'ghost', 'oracle', 'link', 'first-rock', 'eight-worlds', 'cousin',
           'eden', 'puff', 'tiny']
    page.evaluate("ids => localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {}, systems: [],"
                  " ach: Object.fromEntries(ids.map(i => [i, '2026-10-14']))}))", ids)
    page.reload()
    page.wait_for_function("() => document.getElementById('rank-name').textContent === 'RED GIANT'")   # 12 achievements
    assert page.locator('#rank-count').inner_text() == '12/95 · 13%'
    page.click('#rank')                                                                           # the profile
    assert page.locator('#pane-profile .profile-shelf canvas[data-badge]').count() == 1           # famous worlds done
    page.click('#tab-ach')
    assert page.locator('#pane-ach .rank-panel').is_visible()
    assert page.locator('.badge-shelf li.on').count() == 1
    assert page.locator('.ach-list canvas[data-trophy="lock"]').count() > 0                      # space locks
    assert page.locator('canvas.constellation').count() >= 8                                      # a constellation per group
    page.click('li[data-ach="eight-worlds"]')                                                     # the hologram
    assert page.locator('#holo').is_visible() and 'EIGHT WORLDS' in page.locator('#holo-data').inner_text()
    page.click('#holo-pin')                                                                       # pin it to the header
    page.click('#holo-close')
    page.click('#tab-profile')
    assert page.locator('#pane-profile .profile-shelf canvas[data-trophy]').count() == 1
    page.click('#gallery-close')
    page.click('button.chip:has-text("next planets")')
    page.wait_for_timeout(300)
    lit = page.evaluate("""() => { const c = document.getElementById('system'), d = c.getContext('2d')
        .getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 300) n++; return n; }""")
    assert lit > 500                                                                              # the podium, not a blank
    assert page.locator('#sys-hint').inner_text() == ''                                          # no stale hint
    assert not errors, errors


def test_final_mission(browser, site):
    """TRUE STAR GAZER: open the last unseen system -> achievement, black hole; a reset afterwards -> white hole."""
    text = (Path(__file__).resolve().parents[1] / 'web' / 'data' / 'systems.js').read_text(encoding='utf-8')
    data = json.loads(text[text.index('{'):text.rindex('}') + 1])
    col = {c: i for i, c in enumerate(data['columns'])}
    seen = ','.join(_base36(s[col['kepid']]) for s in data['stars'] if s[col['name']] != 'Kepler-90')
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("seen => localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {}, ach: {}, systems: [], seen}))", seen)
    page.clock.set_system_time('2026-10-15T00:30:00')   # after midnight: NIGHT SHIFT is earned at the same moment,
    page.reload()                                        # and the TRUE STAR GAZER pop-up must still show
    page.wait_for_selector('#highlights .chip.unseen')                                            # revealed: UNSEEN chip
    page.click('#highlights .chip.unseen')
    assert page.locator('#highlights .chip.unseen').inner_text() == 'unseen (1)'
    page.fill('#query', 'Kepler-90')
    page.press('#query', 'Enter')
    page.wait_for_selector('.toast.legend')
    assert 'the field was only the beginning' in page.locator('.toast.legend').inner_text()
    assert page.locator('#highlights .chip.unseen').inner_text() == 'unseen (0)'                 # updates as you go
    page.wait_for_function("() => document.getElementById('rank-name').textContent.startsWith('BLACK HOLE')")
    page.click('#open-gallery')
    page.click('#tab-set')
    assert page.locator('#set-final').is_visible()                                                # white dwarf option
    page.click('#set-reset')
    page.click('#set-reset')
    page.wait_for_function("() => document.getElementById('rank-name').textContent === 'WHITE HOLE'")   # new game +
    assert not errors, errors


def _base36(n):
    digits, n, out = '0123456789abcdefghijklmnopqrstuvwxyz', int(n), ''
    while n:
        n, r = divmod(n, 36)
        out = digits[r] + out
    return out or '0'


def test_tatooine(browser, site):
    """Searching "tatooine" opens Kepler-16: two stars drawn, the two-suns note, the TATOOINE achievement."""
    errors = []
    page = open_page(browser, site, errors)
    page.fill('#query', 'tatooine')
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'KEPLER-16'")
    page.wait_for_selector('.toast.badge')
    assert 'Two suns' in page.locator('#info').inner_text()
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('tatooine')")
    assert page.locator('#highlights .chip:has-text("two suns")').count() == 1
    page.wait_for_timeout(300)
    assert not errors, errors


def test_predictions(browser, site):
    """Call a candidate; when NASA rules after the call, it is scored (PROPHET) and shown in the tab."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.clear()")
    page.reload()
    page.fill('#query', 'KOI-3444')
    page.press('#query', 'Enter')
    page.wait_for_selector('.call[data-koi="K03444.01"]')
    page.click('.call[data-koi="K03444.01"] button[data-call="planet"]')
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('K03444.01')")
    assert 'first-call' in page.evaluate("localStorage.getItem('starmap.progress.v1')")
    page.fill('#query', 'KOI-1095')                                    # a giant candidate: Colossus's call is kept too
    page.press('#query', 'Enter')
    page.wait_for_selector('.call[data-koi="K01095.01"]')
    page.click('.call[data-koi="K01095.01"] button[data-call="not"]')
    page.wait_for_function(f"() => ({SAVED}.calls || {{}})['K01095.01']")
    assert page.evaluate(SAVED)['calls']['K01095.01'][2:] == ['planet', 'KOI-1095', 'planet']
    ruling = ('window.STARMAP_RESOLUTIONS = {"since": "2026-10-14", '
              '"resolved": {"K03444.01": ["confirmed", "2099-01-01"]}};')   # NASA confirms it, after the call
    page.route('**/data/resolutions.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=ruling))
    page.reload()
    page.wait_for_selector('.toast:has-text("NASA RULED")')
    assert 'you called it' in page.locator('.toast:has-text("NASA RULED")').inner_text()
    page.wait_for_function("() => (localStorage.getItem('starmap.progress.v1') || '').includes('prophet')")
    page.click('#open-gallery')
    page.click('#tab-pred')
    assert re.search(r'\b1\s+CORRECT', page.locator('#pane-pred .dash').inner_text())
    assert not errors, errors


def test_rulings_settle_only_calls_made_before_them(browser, site):
    """NASA's rulings settle calls both ways; a ruling dated before the call never counts; no ruling, still waiting."""
    errors = []
    page = open_page(browser, site, errors)
    calls = {'K03444.01': ['planet', '2026-11-01', 'planet', 'KOI-3444', 'planet'],   # ruled a false positive later: wrong
             'K09998.01': ['not', '2026-11-01', 'not', 'KOI-9998'],         # NASA confirmed it before the call
             'K09999.01': ['planet', '2026-11-01', '', 'KOI-9999']}        # no ruling yet
    page.evaluate("calls => localStorage.setItem('starmap.progress.v1', JSON.stringify({ toured: true, calls }))", calls)
    ruling = ('window.STARMAP_RESOLUTIONS = {"since": "2026-10-14", "resolved": {'
              '"K03444.01": ["false positive", "2099-01-01"], "K09998.01": ["confirmed", "2026-10-20"]}};')
    page.route('**/data/resolutions.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=ruling))
    page.reload()
    page.wait_for_selector('.toast:has-text("NASA RULED")')
    toasts = page.locator('.toast:has-text("NASA RULED")')
    assert 'not this time' in toasts.first.inner_text() and 'K03444.01' in toasts.first.inner_text()
    page.wait_for_timeout(500)
    assert 'K09998.01' not in ' '.join(toasts.all_inner_texts())       # too late to count: no pop-up
    saved = page.evaluate(SAVED)
    assert saved['notified'] == ['K03444.01'] and 'prophet' not in saved.get('ach', {})
    page.click('#open-gallery')
    page.click('#tab-pred')
    assert page.locator('#pane-pred tr.early').inner_text().count('(too late)') == 1
    dash = ' '.join(page.locator('#pane-pred .dash-tile').all_inner_texts()).replace('\n', ' ')
    assert '3 CALLS MADE' in dash and '0 CORRECT' in dash and '1 WAITING FOR NASA' in dash and '1 WRONG' in dash
    assert '2 / 2 AGREED WITH STAR GAZER' in dash and '1 / 1 AGREED WITH COLOSSUS (GIANTS)' in dash
    assert '0 / 1 COLOSSUS RIGHT' in dash
    assert '0 / 1 STAR GAZER RIGHT' in dash and '26359 d AVERAGE WAIT' in dash    # called 1 Nov 2026, ruled 1 Jan 2099
    assert not errors, errors


def test_captains_log(browser, site):
    """The log lists what was found and called, newest first; the timeline keeps the firsts only."""
    errors = []
    page = open_page(browser, site, errors)
    saved = {'toured': True, 'ach': {'first-light': '2026-10-02', 'star-hopper': '2026-10-05', 'no-such': '2026-10-09'},
             'eggs': {'pluto': '2026-10-03'},
             'calls': {'K03444.01': ['planet', '2026-10-04', 'planet', 'KOI-3444']}}
    page.evaluate("s => localStorage.setItem('starmap.progress.v1', JSON.stringify(s))", saved)
    ruling = ('window.STARMAP_RESOLUTIONS = {"since": "2026-10-14", '
              '"resolved": {"K03444.01": ["confirmed", "2026-10-12"]}};')
    page.route('**/data/resolutions.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=ruling))
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-log')
    titles = page.locator('#pane-log .log-title').all_inner_texts()
    assert titles[-1] == 'FIRST LIGHT' and titles[:2] == ['FIRST CALL', 'PROPHET'], titles   # earned today (the test clock)
    assert 'K03444.01: A PLANET' in titles and 'STAR HOPPER' in titles and 'PLUTO' in titles and 'K03444.01: PLANET' in titles
    assert not any('NO-SUCH' in t.upper() for t in titles)            # unknown ids are left out
    assert 'after 8 days of waiting' in page.locator('#pane-log').inner_text()
    page.click('#log-firsts')
    kinds = page.locator('#pane-log .log-kind').all_inner_texts()
    assert len(kinds) == 4 and 'STAR HOPPER' not in page.locator('#pane-log').inner_text()
    assert any('FIRST CORRECT CALL' in k for k in kinds)
    page.click('#log-firsts')                                          # NAV-008: entries naming a world open it
    page.locator('#pane-log .log-go', has_text='K03444.01: A PLANET').click()
    page.wait_for_function("() => !document.getElementById('gallery').open")
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'KOI-3444'", timeout=5000)
    page.click('#open-gallery')
    page.click('#tab-log')
    page.locator('#pane-log .log-go', has_text='PLUTO').click()
    page.wait_for_function("() => location.hash === '#Pluto'", timeout=5000)
    assert page.locator('#pane-log .log-go', has_text='STAR HOPPER').count() == 0   # achievements name no world
    assert not errors, errors


def test_star_gazer_is_linked_from_its_scores(browser, site):
    """NAV-007: the map legend, a candidate system and the RESEARCH tab link Star Gazer's page; MEET STAR GAZER
    is still earned by searching for it (its redesign is a separate, reviewed change)."""
    errors = []
    page = open_page(browser, site, errors)
    page.wait_for_function("() => !document.getElementById('loading')")
    meet = "JSON.parse(localStorage.getItem('starmap.progress.v1') || '{}').ach?.['meet-star-gazer']"
    page.click('#legend-sg [data-star-gazer]')
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'STAR GAZER'", timeout=3000)
    assert page.evaluate('location.hash') == '#star-gazer'
    assert 'hidden page' not in page.locator('#info').inner_text()
    assert page.evaluate(meet) is None
    page.click('#open-gallery')
    page.click('#tab-journal')
    page.click('#pane-journal [data-star-gazer]')
    page.wait_for_function("() => !document.getElementById('gallery').open")
    page.fill('#query', 'star gazer')
    page.press('#query', 'Enter')
    page.wait_for_function(f'() => {meet} != null', timeout=3000)
    assert not errors, errors


def test_captains_log_milestones(browser, site):
    """The 10th call is a milestone, dated by the call itself."""
    errors = []
    page = open_page(browser, site, errors)
    calls = {f'K{k:05d}.01': ['planet', f'2026-10-{k + 1:02d}', 'planet', ''] for k in range(1, 11)}
    page.evaluate("s => localStorage.setItem('starmap.progress.v1', JSON.stringify(s))", {'toured': True, 'calls': calls})
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-log')
    entry = page.locator('#pane-log .log-entry', has_text='10 CALLS MADE')
    assert entry.count() == 1 and '11 Oct 2026' in entry.inner_text()
    assert page.locator('#pane-log .log-entry', has_text='50 CALLS MADE').count() == 0
    assert not errors, errors


def test_explorer_profile(browser, site):
    """The rank opens the explorer profile: status first, a bar per group, unfound secrets only as '+ ?'."""
    errors = []
    page = open_page(browser, site, errors)
    saved = {'toured': True, 'showcase': ['first-rock'],
             'ach': {'first-light': '2026-09-01', 'dice': '2026-09-02', 'first-rock': '2026-09-05', 'night': '2026-09-10'},
             'systems': ['Kepler-10', 'Kepler-22']}
    page.evaluate("s => localStorage.setItem('starmap.progress.v1', JSON.stringify(s))", saved)
    page.reload()
    page.wait_for_function("() => document.getElementById('rank-count').textContent.includes('%')")
    page.fill('#query', 'Kepler-442')                                  # the favourite world: the star in its table
    page.press('#query', 'Enter')
    page.click('#info button.fav[data-fav="Kepler-442 b"]')
    assert page.locator('#info button.fav[data-fav="Kepler-442 b"]').inner_text() == '★'
    page.click('#rank')
    pane = page.locator('#pane-profile')
    pane.wait_for(state='visible')
    text = pane.inner_text()
    assert 'FAVOURITE WORLD Kepler-442 b' in ' '.join(text.split())
    assert 'NIGHT SHIFT\nNEWEST' in text and 'RAREST · SECRET' in text   # the newest and the rarest, a secret earned
    assert 'EXPLORING SINCE' in text and '1 Sep 2026' in text and '3\nSYSTEMS OPENED' in text
    counts = dict(zip(pane.locator('.profile-group').all_inner_texts(), pane.locator('.profile-count').all_inner_texts(),
                      strict=True))
    assert counts['SECRET'] == '1 / 1 + ?' and counts['EXPLORER'].startswith('2 / ')
    assert 'TRUE STAR GAZER' not in text and 'HOUSTON' not in text    # no spoilers
    next_title = pane.locator('.dash-tile').nth(2).inner_text()
    assert not any(a in next_title for a in ('PATIENT', 'WARP SPEED', 'GOODNIGHT'))   # never a secret
    assert 'STAR HOPPER' in next_title                     # the next step after FIRST LIGHT (48e-achievement-meta.js)
    pace = ' '.join(pane.locator('[aria-label="Your pace"]').inner_text().split())   # KF-014, from dated finds only
    assert re.search(r'\b4 / \d+ ACTIVE DAYS', pace) and '1.0 FINDS PER ACTIVE DAY' in pace, pace
    assert 'EXPLORER FAVOURITE GROUP' in pace and 'STARS SEEN PER DAY' in pace, pace
    page.fill('#profile-motto', 'Every star has a story.')
    page.press('#profile-motto', 'Enter')
    page.wait_for_function("() => JSON.parse(localStorage.getItem('starmap.progress.v1')).motto === 'Every star has a story.'")
    page.fill('#profile-motto', '<b>no</b>')
    page.press('#profile-motto', 'Enter')
    assert 'Not saved' in page.locator('#profile-motto-note').inner_text()
    assert page.locator('.profile-card canvas').evaluate('c => [c.width, c.height]') == [320, 180]   # the card
    with page.expect_download() as dl:
        page.click('#profile-card-dl')
    assert dl.value.suggested_filename.startswith('kepler-explorer-card-')
    page.click('[data-go="log"]')
    assert page.locator('#pane-log').is_visible()
    assert not errors, errors


def test_landing_preview(browser, site):
    """The landing page (behind ?landing): the camp first (LC-002), the journey, the visitor's own numbers, guest first."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({ toured: true, toasts: false,"
                  " eggs: { pluto: '2026-10-01' }, systems: ['Kepler-10', 'Kepler-22'] }))")
    page.goto(site + '?landing')
    page.wait_for_selector('#landing')
    text = page.locator('#landing').inner_text()
    for words in ('START EXPLORING', 'YOUR CAPTAIN\'S LOG', 'CLOUD SYNC · COMING'):
        assert words in text, words
    assert page.evaluate('document.activeElement.textContent') == 'START EXPLORING'   # the one main action
    assert page.locator('.landing-camp button:not(.ghost)').count() == 1
    assert_camp_drawn(page)
    stats = page.locator('.landing-stats').inner_text()                   # this browser's own numbers
    assert re.search(r'\b1 / \d+\s+EASTER EGGS', stats) and re.search(r'\b2\s+SYSTEMS EXPLORED', stats), stats
    assert page.locator('.landing-top').inner_text().split() == ['GET', 'THE', 'APP', 'SIGN', 'IN', 'CREATE', 'ACCOUNT']
    top, hero = page.locator('.landing-top button').first.bounding_box(), page.locator('.landing-hero').bounding_box()
    assert top and hero and top['y'] < hero['y'] and top['x'] > 500                  # small, top right
    assert page.locator('.landing-top [data-landing="signin"]').is_disabled()      # accounts greyed out: guests only
    assert page.locator('.landing-top [data-landing="signup"]').is_disabled()
    assert 'Playing as a guest' in text
    assert page.locator('#landing input').count() == 0                  # the landing holds no form, sends nothing
    assert 'No email' not in text and 'Your email, only to sign in' in text
    page.click('.landing-hero [data-landing="play"]')                   # START EXPLORING: play as a guest
    page.wait_for_selector('#landing', state='detached', timeout=5000)  # after the tilt up (LC-004)
    assert page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1')).eggs.pluto") == '2026-10-01'
    assert page.evaluate('document.activeElement.id') == 'query'         # a returning explorer is back in their map
    assert not errors, errors


def assert_camp_drawn(page):
    """The camp scene is painted: the fire glows warm on the ground, the sky stays night blue."""
    fire, sky = page.evaluate("""() => {
        const c = document.querySelector('.landing-scene'), x = c.getContext('2d');
        return [Array.from(x.getImageData(118, 156, 1, 1).data), Array.from(x.getImageData(20, 5, 1, 1).data)];
    }""")
    assert fire[3] == 255 and fire[0] > 200 and fire[0] > fire[2], fire
    assert sky[3] == 255 and sky[2] > sky[0], sky


def camp_pixels(page):
    """A fingerprint of the camp canvas: the fire and the ground around it."""
    return page.evaluate("""() => Array.from(document.querySelector('.landing-scene').getContext('2d')
        .getImageData(90, 130, 70, 40).data).join(',')""")


def test_landing_camp_animates(browser, site):
    """LC-003: the camp moves (the fire, its light, the sparks) through the animation loop, and stops when it closes."""
    errors = []
    page = open_page(browser, site + '?landing', errors)
    page.wait_for_selector('#landing')
    first = camp_pixels(page)
    page.mouse.move(100, 100)
    page.wait_for_function('(first) => Array.from(document.querySelector(".landing-scene").getContext("2d")'
                           '.getImageData(90, 130, 70, 40).data).join(",") !== first', arg=first, timeout=3000)
    page.click('.landing-hero [data-landing="play"]')                     # LC-004: the tilt up, then the map
    page.wait_for_selector('#landing.landing-tilting')                    # the words fade, the camera tilts
    page.wait_for_timeout(900)                                            # halfway: the sky above the camp comes in
    top = page.evaluate("Array.from(document.querySelector('.landing-scene').getContext('2d')"
                        ".getImageData(0, 0, 320, 40).data)")
    assert max(top[i] + top[i + 1] + top[i + 2] for i in range(0, len(top), 4)) > 300   # stars up there
    page.wait_for_selector('#landing.landing-leaving', timeout=10000)      # then it fades out onto the map (slow machines)
    page.wait_for_selector('#landing', state='detached', timeout=10000)
    assert page.locator('.landing-scene').count() == 0
    assert page.evaluate("document.body.classList.contains('landing-open')") is False
    assert not errors, errors


def test_landing_first_visit(browser, site):
    """The camp opens on a first visit, over any link: a new visitor's quick tour follows it (LC-005). A refresh or a
    quick return goes straight to the map; after an hour away (on loading, or on coming back to a tab left open) the
    camp opens again, with no tour. A shared link's page is waiting underneath."""
    errors: list[str] = []
    human = "Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });"   # the real first visit
    page = open_page(browser, site, errors, init_script=human)
    page.wait_for_selector('#landing')
    assert page.evaluate('document.activeElement.textContent') == 'START EXPLORING'
    assert page.locator('.tour').count() == 0                             # the tour waits for the camp
    page.keyboard.press('Enter')                                          # START EXPLORING
    page.wait_for_selector('#landing', state='detached', timeout=5000)
    page.wait_for_selector('.tour', timeout=3000)                         # then the tour, from its first step
    assert page.locator('.tour .tour-step').inner_text().startswith('1 /')
    page.click('.tour [data-tour="skip"]')
    page.reload()
    page.wait_for_selector('#query')
    page.wait_for_timeout(600)
    assert page.locator('#landing').count() == 0                          # a refresh: straight to the map
    away = "localStorage.setItem('starmap.lastActive', String(Date.now() - 2 * 3600 * 1000))"
    page.evaluate(away)
    page.reload()
    page.wait_for_selector('#landing')                                    # back after two hours: the camp again
    page.keyboard.press('Enter')
    page.wait_for_selector('#landing', state='detached', timeout=5000)
    page.wait_for_timeout(600)
    assert page.locator('.tour').count() == 0                             # ...but no tour this time
    page.evaluate(away)                                                   # a tab left open for two hours
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_selector('#landing')
    page.keyboard.press('Enter')
    page.wait_for_selector('#landing', state='detached', timeout=5000)
    fresh = open_page(browser, site + '#Kepler-16', errors, init_script=human)
    fresh.wait_for_selector('#landing')                                   # a shared link: the camp first
    fresh.keyboard.press('Enter')
    fresh.wait_for_selector('#landing', state='detached', timeout=5000)
    assert 'KEPLER-16' in fresh.locator('#sys-title').inner_text().upper()   # then the page it points to
    assert fresh.evaluate('location.hash') == '#Kepler-16'
    assert not errors, errors


def test_landing_camp_reduced_motion(browser, site):
    """LC-002: with reduced motion, and on a phone, the camp is the same still scene and START EXPLORING leads."""
    errors: list[str] = []
    page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/alasky.cds.unistra.fr/**', blank_image)
    page.goto(site + '?landing')
    page.wait_for_selector('#landing')
    assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
    assert_camp_drawn(page)
    first = camp_pixels(page)
    page.mouse.move(100, 100)                                               # keeps the loop awake
    page.wait_for_timeout(600)
    assert camp_pixels(page) == first                                       # LC-003: no animation, a still picture
    box = page.locator('.landing-hero [data-landing="play"]').bounding_box()
    assert box and box['y'] + box['height'] < 844 and box['width'] < 390   # in view on a phone
    assert page.evaluate('document.documentElement.scrollWidth') <= 390   # no sideways scroll
    page.click('.landing-hero [data-landing="play"]')
    assert page.locator('#landing').count() == 0
    assert not errors, errors


def test_tour_icons_and_suggestions(browser, site):
    """First-visit tour (forced with ?tour), pixel icons, found eggs and recent systems in the suggestions."""
    errors = []
    page = open_page(browser, site + '?tour', errors)
    page.wait_for_selector('.tour')
    assert 'SEARCH THE SKY' in page.locator('.tour').inner_text()
    for _ in range(3):
        page.click('.tour [data-tour="next"]')
    assert page.locator('.tour').count() == 0
    assert '"toured":true' in page.evaluate("localStorage.getItem('starmap.progress.v1')")
    assert page.locator('#random canvas.icon').count() == 1 and page.locator('#open-gallery canvas.icon').count() == 1
    page.fill('#query', 'Kepler-90')
    page.press('#query', 'Enter')
    page.fill('#query', 'lucy')
    page.press('#query', 'Enter')                                     # finds the Lucy easter egg
    page.fill('#query', 'lucy')                                       # searching a found egg again: its view, no pop-up
    page.press('#query', 'Enter')
    page.wait_for_timeout(300)
    assert page.locator('.toast:has-text("TROJAN TOUR")').count() <= 1
    page.fill('#query', 'luc')
    page.wait_for_selector('#suggest li:has-text("easter egg you found")')
    page.fill('#query', '')
    page.locator('#query').blur()
    page.locator('#query').focus()
    page.wait_for_selector('#suggest li:has-text("recently viewed")')
    assert not errors, errors


def test_search_spellings_and_so_close(browser, site):
    """Easter-egg names ignore capitals, "the", hyphens, underscores and dots, and know common nicknames; extra
    or missing spaces fail on purpose. A name a letter or two off says "SO CLOSE!" (and, once found, names it)."""
    errors = []
    page = open_page(browser, site, errors)
    found = ['JWST', '  jwst  ', 'James-Webb', 'james webb telescope', 'Mars-Odyssey', 'Voyager I', 'voyager two',
             'new-horizons', 'OSIRIS_REx', 'osiris rex', 'parker probe', 'space-station', 'solar-system',
             'Europa-Clipper', 'Curiosity rover', 'the perseverance rover', 'ExoMars TGO', 'Kepler space telescope', 'PLUTO']
    for q in found + ['James  Webb', 'NewHorizons', 'europaclipper']:
        page.fill('#query', q)
        page.press('#query', 'Enter')
        title = page.locator('#sys-title').inner_text()
        assert (title != 'NO SIGNAL') == (q in found), (q, title)
    assert not errors, errors
    page = open_page(browser, site, errors)                           # fresh, so pop-ups aren't queued behind 19 eggs
    page.fill('#query', 'jwst')
    page.press('#query', 'Enter')
    page.fill('#query', 'Psychee')                                   # one letter off, not found yet: no name given
    page.press('#query', 'Enter')
    page.wait_for_selector('.toast:has-text("SO CLOSE!")')
    assert 'so-close' in page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1')).ach")
    page.fill('#query', 'Jvst')                                       # found already: it says which one
    page.press('#query', 'Enter')
    page.wait_for_selector('.toast:has-text("James Webb Space Telescope?")')
    page.fill('#query', 'kepler 99999')                               # a catalogue number is not a near miss
    page.press('#query', 'Enter')
    assert page.locator('#sys-title').inner_text() == 'NO SIGNAL'
    assert not errors, errors


def test_daily_mystery_calls_and_card(browser, site):
    """The daily mystery card has clues; calls work from the next-planets list; the star card downloads."""
    errors = []
    page = open_page(browser, site, errors)
    page.click('#open-gallery')
    assert 'MYSTERY STAR OF THE DAY' in page.locator('.daily-card').inner_text()
    assert page.locator('.daily-card li').count() >= 2
    page.click('#tab-ach')
    with page.expect_download() as dl:
        page.click('#share-card')
    assert dl.value.suggested_filename.endswith('.png')
    page.click('#gallery-close')
    page.click('button.chip:has-text("next planets")')
    page.click('#info .call[data-koi] button[data-call="planet"] >> nth=0')
    page.wait_for_function("() => Object.keys(JSON.parse(localStorage.getItem('starmap.progress.v1')).calls).length === 1")
    assert not errors, errors


def test_night_sky_backdrop(browser, site):
    """The pixel night sky draws behind the page, never takes clicks, and can be switched to plain."""
    errors = []
    page = open_page(browser, site, errors)
    page.wait_for_timeout(300)
    info = page.evaluate("""() => { const c = document.getElementById('backdrop'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        const colours = new Set(); for (let i = 0; i < d.length; i += 4 * 7) colours.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
        return { w: c.width, colours: colours.size, events: getComputedStyle(c).pointerEvents, z: getComputedStyle(c).zIndex }; }""")
    assert info['w'] >= 200 and info['colours'] > 12 and info['events'] == 'none' and info['z'] == '-1'
    assert page.get_attribute('#sky-toggle', 'aria-pressed') == 'true'
    page.click('#sky-toggle')                                         # the header button pauses the sky
    assert page.get_attribute('#sky-toggle', 'aria-pressed') == 'false'
    assert '"backdrop":"still"' in page.evaluate("localStorage.getItem('starmap.progress.v1')")
    page.click('#open-gallery')
    page.click('#tab-set')
    assert page.input_value('#set-backdrop') == 'still'               # and the setting follows
    page.select_option('#set-backdrop', 'plain')
    assert page.locator('#backdrop').is_hidden()
    assert '"backdrop":"plain"' in page.evaluate("localStorage.getItem('starmap.progress.v1')")
    page.click('#gallery-close')
    page.click('#sky-toggle')                                         # from plain, it turns the animated sky back on
    assert page.locator('#backdrop').is_visible() and page.get_attribute('#sky-toggle', 'aria-pressed') == 'true'
    assert not errors, errors


def test_view_links_kepler_view_and_pinch(browser, site):
    """A shared link restores zoom, true scale and Kepler's view; pinching zooms; the URL follows."""
    errors = []
    page = open_page(browser, site + '#Kepler-90?view=true&zoom=4&edge=1', errors)
    page.wait_for_selector('#info table')
    assert page.get_attribute('#sys-scale', 'aria-pressed') == 'true'
    assert page.get_attribute('#sys-edge', 'aria-pressed') == 'true'
    assert page.locator('#sys-level').inner_text() == '4×'
    page.click('#sys-in')
    page.wait_for_function("() => location.hash.includes('zoom=6')")   # the URL update is debounced (slow under load)
    assert 'edge=1' in page.evaluate('location.hash')
    page.evaluate("""() => {
      const c = document.getElementById('system'), r = c.getBoundingClientRect();
      const ev = (type, id, x) => c.dispatchEvent(new PointerEvent(type, {pointerId: id, bubbles: true,
        clientX: r.left + x, clientY: r.top + r.height / 3}));
      ev('pointerdown', 11, 200); ev('pointerdown', 12, 300);      // two fingers...
      ev('pointermove', 12, 400);                                   // ...spread apart: zoom in
      ev('pointerup', 11, 200); ev('pointerup', 12, 400);
    }""")
    assert float(page.locator('#sys-level').inner_text().rstrip('×')) > 6
    page.select_option('#fps', '0')                             # animation off: still draws, no errors
    page.wait_for_timeout(200)
    assert not errors, errors


def test_depth_view_and_ccd_toggle(browser, site):
    errors = []
    page = open_page(browser, site, errors)
    page.click('#depth')
    assert page.locator('#map').locator('xpath=ancestor::section').locator('h2').inner_text() == 'SIDE VIEW FROM EARTH'
    assert page.locator('#zoom-in').is_disabled()
    box = page.locator('#map').bounding_box()
    page.mouse.click(box['x'] + box['width'] * 0.4, box['y'] + box['height'] / 2)   # stars are clickable in depth too
    page.click('#depth')
    page.click('#ccd')
    assert page.get_attribute('#ccd', 'aria-pressed') == 'false'
    assert not page.locator('#zoom-in').is_disabled()
    assert not errors, errors


def test_spotlight_sky_photos_are_local(browser, site):
    """Featured systems use the photos stored with the site: no request to CDS."""
    errors, outside = [], []
    page = open_page(browser, site, errors)
    page.on('request', lambda r: outside.append(r.url) if 'alasky' in r.url else None)
    page.evaluate("document.getElementById('query').value = 'Kepler-90';"
                  "document.getElementById('search').requestSubmit()")
    page.wait_for_selector('#info .sky img')
    page.wait_for_timeout(300)
    assert page.get_attribute('#info .sky img', 'src') == 'sky/kepler-90_dss2.jpg'
    page.click('#info .surveys button[data-k="2"]')
    assert page.get_attribute('#info .sky img', 'src') == 'sky/kepler-90_2mass.jpg'
    assert not outside, outside
    assert not errors, errors


def test_antenna_opens_the_thank_you_note(browser, site):
    """The dish on the page's edge opens the maker's note (with its P.S. hint); Close and Escape shut it."""
    errors = []
    page = open_page(browser, site, errors)
    assert 'news' in page.get_attribute('#thanks-open', 'class')   # a version this browser hasn't seen: lit up
    page.click('#thanks-open')
    page.wait_for_function('() => document.getElementById("thanks").open')
    assert page.locator('#thanks-news').is_visible()
    assert page.locator('#thanks-news-list li').count() >= 1
    assert 'search up the solar system' in page.locator('#thanks .ps').inner_text().lower()
    assert 'news' not in page.get_attribute('#thanks-open', 'class')
    page.click('#thanks-tab-upd')                         # every version, newest first
    assert page.locator('#thanks-pane-upd').is_visible() and page.locator('#thanks-pane-msg').is_hidden()
    assert page.locator('#thanks-updates > li').count() >= 10
    text = page.locator('#thanks-updates').inner_text().lower()
    assert 'security' not in text and 'v1.0.0' in text
    first = page.locator('#thanks-updates > li').first                   # structured transmissions
    assert first.get_attribute('data-category') == 'patch-notes'
    assert first.locator('.tx-meta').inner_text() == 'PATCH NOTES · FROM MISSION CONTROL'
    page.click('#thanks-tab-msg')
    page.click('#thanks-close')
    assert not page.evaluate('() => document.getElementById("thanks").open')
    page.click('#thanks-open')
    page.keyboard.press('Escape')
    assert not page.evaluate('() => document.getElementById("thanks").open')
    page.reload()
    page.wait_for_function('() => !document.getElementById("loading")')
    assert 'news' not in page.get_attribute('#thanks-open', 'class')   # seen: stays quiet until the next version
    page.click('#thanks-open')
    assert page.locator('#thanks-news').is_hidden()
    assert page.locator('#site-version').inner_text().startswith('v')
    assert not errors, errors


def test_sky_events_can_be_caught(browser, site):
    """A comet, an asteroid and the saucer cross the map (summoned at once under automation); clicking one catches
    it, counts it and earns its SKY WATCH achievement; the saucer with its asteroid earns WHAT WAS THAT?"""
    errors = []
    page = open_page(browser, site, errors)
    box = page.locator('#map').bounding_box()

    def catch(kind, rock=False):
        x, y = page.evaluate(f'() => window.__skyEvent("{kind}", {str(rock).lower()})')
        page.wait_for_timeout(400)   # a few map frames
        page.mouse.click(box['x'] + x * box['width'] / 192, box['y'] + y * box['height'] / 192)

    for kind in ('comet', 'asteroid'):
        catch(kind)
    catch('ufo', rock=True)
    page.wait_for_function('() => { const p = JSON.parse(localStorage.getItem("starmap.progress.v1")); '
                           'return p.ach["ufo-spotter"] && p.ach["what-was-that"]; }')
    saved = page.evaluate('() => JSON.parse(localStorage.getItem("starmap.progress.v1"))')
    assert (saved['comets'], saved['asteroids'], saved['ufos']) == (1, 1, 1)
    assert {'comet-catcher', 'rock-hound', 'ufo-spotter', 'what-was-that'} <= set(saved['ach'])
    assert not errors, errors


def test_meteors_can_be_caught_from_the_station(browser, site):
    """In the ISS view a meteor burns through the airglow now and then; clicking it while it burns counts it and
    earns SHOOTING STAR (METEOR CATCHER at ten). The page background's meteor is decoration only."""
    errors = []
    page = open_page(browser, site, errors)
    page.fill('#query', 'iss')
    page.press('#query', 'Enter')
    page.wait_for_timeout(300)
    box = page.locator('#system').bounding_box()
    x, y = page.evaluate('() => window.__issMeteor()')
    page.mouse.click(box['x'] + x * box['width'] / 256, box['y'] + y * box['height'] / 160)
    page.wait_for_function('() => JSON.parse(localStorage.getItem("starmap.progress.v1")).meteors === 1')
    saved = page.evaluate('() => JSON.parse(localStorage.getItem("starmap.progress.v1"))')
    assert 'shooting-star' in saved['ach'] and 'meteor-catcher' not in saved['ach']
    assert not errors, errors


def test_star_gazer_and_colossus(browser, site):
    """Searching each model opens its page and earns its achievement; a giant candidate's case file switches between
    Star Gazer's score and Colossus's (labelled EXPERIMENTAL), and the choice is remembered."""
    errors = []
    page = open_page(browser, site, errors)
    search = lambda q: (page.fill('#query', q), page.press('#query', 'Enter'))
    search('star gazer')
    assert page.locator('#sys-title').inner_text() == 'STAR GAZER'
    search('colossus')
    assert page.locator('#sys-title').inner_text() == 'COLOSSUS'
    assert 'EXPERIMENTAL' in page.locator('#info').inner_text()
    search('KOI-3411')
    page.wait_for_selector('.model-switch')
    assert 'Star Gazer' in page.locator('#info table').inner_text()
    page.click('.model-switch button[data-model="colossus"]')
    page.wait_for_function('() => document.querySelector("#info table").innerText.includes("Colossus")')
    saved = page.evaluate('() => JSON.parse(localStorage.getItem("starmap.progress.v1"))')
    assert saved['model'] == 'colossus'
    assert {'meet-star-gazer', 'meet-colossus'} <= set(saved['ach'])
    assert not errors, errors


def test_voyagers_are_found_separately(browser, site):
    """Plain "voyager" names neither twin (a pop-up asks which one); "voyager 1" and "voyager 2" are two eggs,
    and both with New Horizons earn ROAD TO INTERSTELLAR."""
    errors = []
    page = open_page(browser, site, errors)
    saved = lambda: page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1') || '{}')")
    search = lambda q: (page.fill('#query', q), page.press('#query', 'Enter'))
    search('voyager')
    page.wait_for_selector('.toast:has-text("TWO VOYAGERS")')
    assert not saved().get('eggs', {})
    search('voyager 1')
    page.wait_for_function("() => JSON.parse(localStorage.getItem('starmap.progress.v1')).eggs.voyager")
    assert 'voyager2' not in saved()['eggs']
    search('Voyager II')
    search('new horizons')
    page.wait_for_function("() => JSON.parse(localStorage.getItem('starmap.progress.v1')).ach.interstellar")
    assert {'voyager', 'voyager2', 'newHorizons'} <= set(saved()['eggs'])
    assert not errors, errors


def test_fanfare_is_on_by_default_and_can_be_switched_off(browser, site):
    """The unlock fanfare is on from the start (an old saved "off" that was only the default doesn't count);
    switching it off in Settings is remembered."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {}, ach: {}, systems: [], toured: true, sound: false}))")
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-set')
    assert page.is_checked('#set-sound')
    page.uncheck('#set-sound')
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-set')
    assert not page.is_checked('#set-sound')
    assert not errors, errors


def test_click_sound_plays_until_switched_off(browser, site):
    """Every press of a button, a tab, a setting or the map plays the click sound (counted here by the sound's
    1400 Hz tones), from the first visit; presses made while the audio wakes play one click, not a burst; the end of a
    drag is silent; only switching it off in Settings stops it (that press is silent too), and the choice is kept."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("""() => {
      window.clickTones = 0;
      const set = AudioParam.prototype.setValueAtTime;   // the click starts at 1400 Hz; no fanfare note does
      AudioParam.prototype.setValueAtTime = function (v, t) { if (v === 1400) window.clickTones++; return set.call(this, v, t); };
      const make = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () { window.audioCtx = this; return make.call(this); };
    }""")
    tones = lambda: page.evaluate('window.clickTones')

    def settled():   # the count once no tone has arrived for a while
        page.wait_for_timeout(400)
        return tones()

    page.click('#open-gallery')
    page.wait_for_function('() => window.clickTones >= 1')
    before = settled()
    page.click('#tab-set')
    page.wait_for_function('n => window.clickTones > n', arg=before)
    # three presses while the audio is asleep (and slow to wake) play as one click
    before = settled()
    page.evaluate("""async () => {
      await window.audioCtx.suspend();
      const resume = AudioContext.prototype.resume;
      AudioContext.prototype.resume = function () { return new Promise(r => setTimeout(r, 300)).then(() => resume.call(this)); };
      for (let i = 0; i < 3; i++) document.getElementById('tab-set').click();
    }""")
    page.wait_for_function('n => window.clickTones > n', arg=before)
    assert settled() == before + 1, 'presses made while the audio woke played as a burst'
    assert page.is_checked('#set-clicks')
    before = settled()
    page.uncheck('#set-clicks')
    after = settled()
    assert after == before, 'switching the click sound off played a click'
    page.click('#tab-set')
    page.keyboard.press('Escape')
    page.click('#map', position={'x': 40, 'y': 40})
    page.wait_for_timeout(300)
    assert tones() == after, 'the click sound still plays after it was switched off'
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-set')
    assert not page.is_checked('#set-clicks')
    assert not errors, errors


def test_click_sound_skips_the_end_of_a_drag(browser, site):
    """Dragging the map to pan it plays no click when the button is released; a still click on it does."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("""() => {
      window.clickTones = 0;
      const set = AudioParam.prototype.setValueAtTime;
      AudioParam.prototype.setValueAtTime = function (v, t) { if (v === 1400) window.clickTones++; return set.call(this, v, t); };
    }""")
    box = page.locator('#map').bounding_box()
    assert box
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 100, y + 40, steps=8)
    page.mouse.up()
    page.wait_for_timeout(400)
    assert page.evaluate('window.clickTones') == 0, 'the end of a drag played a click'
    page.mouse.click(x + 100, y + 40)
    page.wait_for_function('() => window.clickTones >= 1')
    assert not errors, errors


def test_egg_cards_step_with_edge_arrows_and_keys(browser, site):
    """An open Galleria card has ◀ ▶ on its edges and answers the arrow keys, wrapping round all the cards."""
    errors = []
    page = open_page(browser, site, errors)
    page.click('#open-gallery')
    page.click('.egg-card >> nth=0')
    count = lambda: page.locator('.egg-count').inner_text()
    assert count().startswith('CARD 1 /')
    page.click('.egg-step.next')
    assert count().startswith('CARD 2 /')
    page.keyboard.press('ArrowLeft')
    assert count().startswith('CARD 1 /')
    page.keyboard.press('ArrowLeft')                     # wraps to the last card
    total = count().split('/ ')[1]
    assert count() == f'CARD {total} / {total}'
    page.click('.back')
    assert page.locator('.egg-card').count() == int(total)
    assert not errors, errors


def test_rovers_at_work_on_mars(browser, site):
    """"curiosity" and "percy" open the rovers at work on Mars (their own scenes, found as easter eggs); "mars rovers"
    still shows where everything is; found rovers roll by behind the Martian farm without errors."""
    errors = []
    page = open_page(browser, site, errors)
    search = lambda q: (page.fill('#query', q), page.press('#query', 'Enter'))
    search('curiosity')
    assert page.locator('#sys-title').inner_text() == 'CURIOSITY'
    assert 'GALE CRATER' in page.locator('#info').inner_text()
    search('percy')
    assert page.locator('#sys-title').inner_text() == 'PERSEVERANCE'
    search('mars pathfinder')
    assert page.locator('#sys-title').inner_text() == 'SOJOURNER'
    search('spirit rover')
    assert page.locator('#sys-title').inner_text() == 'SPIRIT'
    search('oppy')
    assert page.locator('#sys-title').inner_text() == 'OPPORTUNITY'
    search('zhurong')
    assert page.locator('#sys-title').inner_text() == 'ZHURONG'
    search('lunokhod')
    assert page.locator('#sys-title').inner_text() == 'LUNOKHOD 1'
    search('yutu-2')
    assert page.locator('#sys-title').inner_text() == 'YUTU-2'
    saved = page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1'))")
    assert {'curiosity', 'perseverance', 'sojourner', 'spirit', 'opportunity'} <= set(saved['eggs'])
    search('martian man')
    page.wait_for_timeout(500)
    search('mars rovers')
    page.wait_for_selector('#info table')                      # the spacecraft table (loaded on demand)
    assert not errors, errors


def test_found_dwarf_planets_join_the_solar_system(browser, site):
    """Ceres, Haumea, Makemake and Eris appear in the Solar System's drawing and table only once found."""
    errors = []
    page = open_page(browser, site, errors)
    rows = lambda: page.locator('#info table tbody tr').count()
    page.fill('#query', 'solar system')
    page.press('#query', 'Enter')
    assert rows() == 9                                    # eight planets and Pluto
    page.fill('#query', 'eris')
    page.press('#query', 'Enter')
    page.fill('#query', 'solar system')
    page.press('#query', 'Enter')
    assert rows() == 10 and 'Eris' in page.locator('#info table').inner_text()
    assert not errors, errors


def test_loading_screen_picks_one_of_two_scenes(browser, site):
    """web/loading.js shows the rocket or the astronomer at random (here held on screen by never loading the map)."""
    for rand, gif, title in ((0.1, 'loading.gif', 'LAUNCHING'), (0.9, 'loading-astronomer.gif', 'SCANNING')):
        page = browser.new_page()
        page.add_init_script(f'Math.random = () => {rand};')
        page.route('**/starmap.js*', lambda route: route.abort())
        page.goto(site)
        assert page.get_attribute('#loading img', 'src') == gif
        assert page.locator('.loading-title').inner_text().startswith(title)
        page.close()


def test_search_rejects_emojis(browser, site):
    """Emojis typed or pasted into the search box are dropped, and a search made only of emojis does nothing."""
    errors = []
    page = open_page(browser, site, errors)
    page.fill('#query', 'Kepler-90 🚀🇺🇸⭐️')
    page.dispatch_event('#query', 'input')
    assert page.input_value('#query') == 'Kepler-90 '
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.getElementById('sys-title').textContent.includes('KEPLER-90')")
    page.fill('#query', '👽👨‍🚀')
    page.dispatch_event('#query', 'input')
    assert page.input_value('#query') == ''
    assert not errors, errors


def test_hubble_is_found(browser, site):
    """"hubble space telescope", "hubble telescope", "hubble" and "hst" all find Hubble (user report)."""
    errors = []
    page = open_page(browser, site, errors)
    for q in ('hubble space telescope', 'Hubble telescope', 'HST', 'hubble'):
        page.fill('#query', q)
        page.press('#query', 'Enter')
        assert page.locator('#sys-title').inner_text() == 'HUBBLE SPACE TELESCOPE', q
    assert 'hubble' in page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1')).eggs")
    assert not errors, errors


def test_tau_ceti_and_the_hail_mary(browser, site):
    """"tau ceti" opens the real system (candidates) with the ship hidden as a glint; "hail mary" reveals it."""
    errors = []
    page = open_page(browser, site, errors)
    page.fill('#query', 'tau ceti')
    page.press('#query', 'Enter')
    assert page.locator('#sys-title').inner_text() == 'TAU CETI'
    assert 'glints' in page.locator('#info').inner_text()
    saved = lambda: page.evaluate("JSON.parse(localStorage.getItem('starmap.progress.v1') || '{}').eggs || {}")
    assert 'hailmary' not in saved()
    page.fill('#query', 'project hail mary')
    page.press('#query', 'Enter')
    assert 'HAIL MARY' in page.locator('#info').inner_text().upper()
    assert 'hailmary' in saved()
    assert not errors, errors


def test_orbit_inside_the_star_is_explained(browser, site):
    """KOI-2093's catalog puts two orbits inside its (probably mis-sized) star: the panel says so (user report)."""
    errors = []
    page = open_page(browser, site, errors)
    page.fill('#query', 'KOI-2093')
    page.press('#query', 'Enter')
    page.wait_for_selector('#info .callout:has-text("inside the star")')
    page.fill('#query', 'Kepler-90')
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.getElementById('sys-title').textContent.includes('KEPLER-90')")
    assert page.locator('#info .callout:has-text("inside the star")').count() == 0
    assert not errors, errors


def test_next_planets_list_is_not_replaced_by_a_late_system(browser, site):
    """Opening the next-planets list while a system is still loading keeps the list (no late overwrite)."""
    errors, held = [], []
    page = open_page(browser, site, errors)
    page.route('**/data/details/*.js', lambda route: held.append(route))   # hold the system's data back
    page.fill('#query', 'Kepler-1649')
    page.press('#query', 'Enter')
    page.wait_for_function("() => document.getElementById('info').textContent.includes('Loading')")
    page.click('button.chip:has-text("next planets")')
    assert page.locator('#sys-title').inner_text() == 'NEXT PLANETS'
    for route in held:                                            # now let the late data arrive
        route.continue_()
    page.wait_for_timeout(600)
    assert page.locator('#sys-title').inner_text() == 'NEXT PLANETS'
    assert not errors, errors


SAVED = "JSON.parse(localStorage.getItem('starmap.progress.v1'))"


def test_saves_are_versioned(browser, site, tmp_path):
    """Saves and backup files carry saveFormat 2 and the game version; old saves and old files still load; a file from
    a newer format is refused; progress a newer version saved in this browser is never overwritten."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {kepler: '2026-10-01'}, ach: {},"
                  " systems: [], toured: true, toasts: false}))")          # a save from before format numbers (format 1)
    page.reload()
    page.fill('#query', 'Kepler-90')
    page.press('#query', 'Enter')
    page.wait_for_function(f"() => {SAVED}.saveFormat === 2")
    saved = page.evaluate(SAVED)
    version = re.search(r"v: '([\d.]+)'", (WEB / 'src' / '00-version.js').read_text(encoding='utf-8')).group(1)
    assert saved['eggs']['kepler'] == '2026-10-01' and saved['gameVersion'] == version
    page.click('#open-gallery')
    page.click('#tab-set')
    with page.expect_download() as dl:                                    # the backup file
        page.click('#set-export')
    exported = json.loads(Path(dl.value.path()).read_text(encoding='utf-8'))
    assert exported['saveFormat'] == 2 and exported['gameVersion'] == saved['gameVersion'] and 'T' in exported['exportedAt']
    assert exported['eggs']['kepler'] == '2026-10-01'
    assert dl.value.suggested_filename.startswith('kepler-explorer-archive-')   # the Explorer Archive
    assert exported['kind'] == 'explorer-archive' and exported['summary']['easterEggs'].startswith('1 / ')
    assert any(e[0] == '2026-10-01' and e[1] == 'EASTER EGG' for e in exported['log'])
    page.evaluate("localStorage.clear()")                                 # a whole archive loads into a new browser
    archive = tmp_path / 'archive.json'
    archive.write_text(json.dumps(exported), encoding='utf-8')
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-set')
    page.evaluate("document.getElementById('set-reset-note').textContent = ''")   # so each wait sees its own load
    page.set_input_files('#set-import-file', str(archive))
    page.wait_for_function("() => document.getElementById('set-reset-note').textContent.includes('loaded')")
    restored = page.evaluate(SAVED)
    assert restored['eggs'] == exported['eggs'] and restored['ach'] == exported['ach']
    assert 'log' not in restored and 'summary' not in restored             # rebuilt, never stored

    old = tmp_path / 'old.json'                                           # a backup file from before format numbers
    old.write_text(json.dumps({'app': 'kepler-star-map', 'version': 1, 'saved': '2026-09-01',
                               'eggs': {'sun': '2026-09-01'}, 'ach': {}, 'systems': []}), encoding='utf-8')
    page.evaluate("document.getElementById('set-reset-note').textContent = ''")   # so each wait sees its own load
    page.set_input_files('#set-import-file', str(old))
    page.wait_for_function("() => document.getElementById('set-reset-note').textContent.includes('loaded')")
    assert page.evaluate(SAVED)['eggs']['sun'] == '2026-09-01'

    newer = tmp_path / 'newer.json'                                       # a file from a future version: refused
    newer.write_text(json.dumps({'app': 'kepler-star-map', 'saveFormat': 99, 'eggs': {'moon': '2026-09-02'}}), encoding='utf-8')
    page.evaluate("document.getElementById('set-reset-note').textContent = ''")   # so each wait sees its own load
    page.set_input_files('#set-import-file', str(newer))
    page.wait_for_function("() => document.getElementById('set-reset-note').textContent.includes('newer version')")
    assert 'moon' not in page.evaluate(SAVED)['eggs']
    assert not errors, errors


def test_newer_save_is_never_overwritten(browser, site):
    """Progress saved by a newer version of the page (a higher saveFormat) is shown but never saved over."""
    errors = []
    page = open_page(browser, site, errors)
    newer = json.dumps({'saveFormat': 99, 'gameVersion': '9.9.9.9', 'eggs': {'kepler': '2026-10-01'}, 'ach': {},
                        'systems': [], 'toured': True, 'toasts': False, 'futureThing': {'kept': True}})
    page.evaluate(f"localStorage.setItem('starmap.progress.v1', {json.dumps(newer)})")
    page.reload()
    page.fill('#query', 'Kepler-90')
    page.press('#query', 'Enter')
    page.wait_for_timeout(500)
    assert page.evaluate("localStorage.getItem('starmap.progress.v1')") == newer   # untouched
    page.click('#open-gallery')
    page.click('#tab-set')
    assert 'newer version' in page.locator('#set-storage').inner_text()
    assert not errors, errors


def test_night_sky(browser, site, tmp_path):
    """The NIGHT SKY tab (49i-night-sky.js): achievements as stars in real constellations; a chapter's stars are
    buttons (arrow keys move between them) opening a dialog that hands focus back; EXPORT CSV; no spoilers."""
    errors = []
    page = open_page(browser, site, errors)
    saved = {'toured': True, 'toasts': False,
             'ach': {'first-light': '2026-09-01', 'star-hopper': '2026-09-03', 'houston': '2026-09-04'}}
    page.evaluate("s => localStorage.setItem('starmap.progress.v1', JSON.stringify(s))", saved)
    page.reload()
    page.wait_for_function("() => document.getElementById('rank-count').textContent.includes('%')")
    page.click('#rank')
    page.click('#tab-sky')
    page.wait_for_selector('#sky-canvas')
    pane = page.locator('#pane-sky')
    assert re.search(r'\b3 / \d+\s+STARS LIT', pane.inner_text()), pane.inner_text()
    page.click('[data-chapter="EXPLORER"]')                              # Ursa Minor: 7 stars, 7 achievements
    stars = page.locator('.sky-stars button.sky-star')
    assert stars.count() == 7 and 'URSA MINOR' in page.locator('[data-chapter="EXPLORER"]').inner_text()
    first = page.evaluate('document.activeElement.dataset.ach')               # focus moved to the brightest star
    assert first
    page.keyboard.press('Enter')
    dialog = page.locator('#star-detail')
    assert dialog.is_visible() and dialog.locator('h2').inner_text()
    page.keyboard.press('Escape')
    assert dialog.is_hidden() and page.evaluate('document.activeElement.dataset.ach') == first   # focus returns
    page.focus(f'.sky-star[data-ach="{first}"]')
    page.keyboard.press('ArrowRight')
    page.keyboard.press('ArrowDown')
    assert page.evaluate('document.activeElement.classList.contains("sky-star")')
    page.click('.sky-star[data-ach="first-light"]')
    assert 'EARNED' in dialog.inner_text() and 'Ursa Minor' in dialog.inner_text()   # its chapter's real figure
    assert 'Polaris' in dialog.inner_text() and 'pointer stars' in dialog.inner_text()   # FIRST LIGHT holds the North Star
    page.click('#star-detail-close')
    with page.expect_download() as dl:
        page.click('#sky-csv')
    assert dl.value.suggested_filename.startswith('kepler-night-sky-')
    path = tmp_path / 'sky.csv'
    dl.value.save_as(path)
    csv = path.read_text(encoding='utf-8')
    assert csv.startswith('id,title,chapter,constellation,star,tier,status,earned_on')
    assert 'first-light,FIRST LIGHT,EXPLORER,Ursa Minor' in csv and 'houston' in csv    # an earned secret is listed
    assert 'NIGHT SHIFT' not in csv and 'WARP SPEED' not in csv                          # unfound secrets are not
    page.click('[data-chapter="SECRET"]')
    assert page.locator('.sky-stars button').count() == 0                              # none found: no star buttons
    assert 'NIGHT SHIFT' not in pane.inner_text()
    assert csv.splitlines()[0].endswith(',legend') and 'first-light,FIRST LIGHT' in csv and ',star gazer' in csv
    page.click('[data-mode="legends"]')                                    # LS-002: Kepler's own figures
    assert page.get_attribute('[data-mode="legends"]', 'aria-pressed') == 'true'
    assert 'STAR GAZER' in pane.inner_text() and 'THE FINAL LEGEND' in pane.inner_text()
    assert 'THE EXPLORER' not in pane.inner_text()                         # the final legend keeps its name
    assert 'Light 1 more' in pane.inner_text()                             # two of Star Gazer's stars lit, three reveal it
    assert page.locator('.sky-stars button.sky-star').count() == 12
    page.click('.sky-star[data-ach="first-light"]')
    assert 'PART OF A LEGEND NOT YET SEEN' in dialog.inner_text() and 'Ursa Minor' in dialog.inner_text()
    page.click('#star-detail-close')
    page.click('[data-legend="explorer"]')
    assert 'appears when the field is known' in pane.inner_text()
    page.click('.sky-star[data-ach="star-gazer"]')                          # LS-004: TRUE STAR GAZER, visible from day 1
    assert 'TRUE STAR GAZER' in dialog.inner_text() and 'PART OF THE FINAL LEGEND' in dialog.inner_text()
    assert re.search(r'PROGRESS · 0 / [\d,]+', dialog.inner_text())
    page.click('#star-detail-close')
    assert not errors, errors


def test_world_card_shows_the_observatorys_notes(browser, site):
    """OD-001: a world card shows why it matters, both models' notes, their debate and similar worlds, with sources."""
    errors = []
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/alasky.cds.unistra.fr/**', blank_image)
    page.goto(site + '#KOI-64')                                     # Star Gazer and Colossus disagree on it
    page.wait_for_selector('.kb-world')
    notes = page.locator('.kb-slot').inner_text()
    assert 'A DEBATE' in notes and 'NASA has not ruled yet' in notes and 'Not yet reviewed by a person' in notes
    page.goto(site + '#Kepler-442')
    page.wait_for_function("() => document.querySelector('.kb-slot')?.textContent.includes('EARTH ANALOG')")
    assert 'Torres et al. 2015' in page.locator('.kb-slot').inner_text()       # its research history, sourced
    assert page.locator('.kb-graph [data-world]').count() >= 5          # the relationship graph (OD-006)
    page.locator('.kb-graph [data-world]').first.click()           # a related world opens its own system
    page.wait_for_function("() => document.querySelector('#sys-title')?.textContent !== 'KEPLER-442'")
    assert not errors, errors


def test_the_moons_own_page(browser, site):
    """SSR-2a: Earth's moon list has OPEN on the Moon; its page shows what is measured with each source, and NASA's
    lines quoted with their page; opening it earns WHERE PEOPLE WALKED; BACK returns to Earth."""
    errors = []
    progress = "() => localStorage.getItem('starmap.progress.v1') || ''"
    page = open_page(browser, site + '#Sun', errors)
    view = page.locator('#planet-view')
    page.click('[data-profile="Earth"]')
    page.wait_for_selector('#planet-view [data-moon="Moon"]')
    page.click('#planet-view [data-moon="Moon"]')
    text = ' '.join(view.inner_text().split())
    assert 'MOON OF EARTH' in text and 'Radius 1,737.4 km' in text and 'Density 3.34 g/cm³' in text
    assert 'SOURCES' in text and 'NASA JPL Solar System Dynamics' in text and 'Known since prehistory' in text
    assert 'an exosphere. It is not breathable.' in text and "NASA Science: Earth's Moon facts" in text
    assert page.locator('#planet-view a[href="https://science.nasa.gov/moon/facts/"]').count() >= 9   # 8 lines + the list
    # SSR-4: IF YOU COULD GO THERE, arithmetic on the moon's and its planet's measured values
    assert 'IF YOU COULD GO THERE' in text and 'would lift you 3 m' in text and 'would escape the Moon for good' in text
    assert '3.7 times as wide as the full Moon looks from Earth' in text and 'The Sun would look' not in text
    page.wait_for_function(f"() => ({progress})().includes('where-people-walked')")
    page.keyboard.press('ArrowRight')                                   # no next planet from a moon's page
    assert 'MOON OF EARTH' in view.inner_text()
    page.click('#profile-back')
    page.wait_for_selector('#planet-view [data-moon="Moon"]')
    assert view.locator('h2').inner_text() == 'Earth'
    page.keyboard.press('Escape')
    page.click('[data-profile="Jupiter"]')                              # SSR-2b: Jupiter's four
    page.wait_for_selector('#planet-view [data-moon="Io"]')
    assert sorted(view.locator('[data-moon]').evaluate_all('els => els.map(e => e.dataset.moon)')) == [
        'Callisto', 'Europa', 'Ganymede', 'Io']
    page.click('#planet-view [data-moon="Europa"]')
    text = ' '.join(view.inner_text().split())
    assert 'one of its 4 round moons' in text and 'twice as much water' in text and 'Found in 1610' in text
    assert '23 times as wide as the full Moon' in text and 'Sunlight takes 43 minutes to get there' in text
    page.click('#profile-back')
    page.wait_for_selector('#planet-view [data-moon="Ganymede"]')
    page.click('#planet-view [data-moon="Ganymede"]')
    page.click('#profile-back')
    page.keyboard.press('Escape')
    page.click('[data-profile="Saturn"]')                               # SSR-2c: Saturn's seven
    page.wait_for_selector('#planet-view [data-moon="Titan"]')
    assert sorted(view.locator('[data-moon]').evaluate_all('els => els.map(e => e.dataset.moon)')) == [
        'Dione', 'Enceladus', 'Iapetus', 'Mimas', 'Rhea', 'Tethys', 'Titan']
    page.click('#planet-view [data-moon="Enceladus"]')
    assert '"tiger stripes."' in view.inner_text()
    assert 'hidden-oceans' not in page.evaluate(progress)               # three of the four so far
    page.click('#profile-back')
    page.wait_for_selector('#planet-view [data-moon="Titan"]')
    page.click('#planet-view [data-moon="Titan"]')
    text = ' '.join(view.inner_text().split())
    assert 'one of its 7 round moons' in text and 'not have had a first birthday here yet: that comes at 29' in text
    page.wait_for_function(f"() => ({progress})().includes('hidden-oceans')")   # Europa, Ganymede, Enceladus, Titan
    page.keyboard.press('Escape')
    assert not errors, errors


def test_water_worlds_and_candidate_moons(browser, site):
    """WORLDS_MOONS 1-2 (30d-water-moons.js): Kepler-138 c and d are likely water worlds by a named study, with
    density from NASA's matching radius (3.4 g/cm3, not rock); visiting earns OCEAN WORLD. The two candidate moons
    are called candidates with the paper that disputes them; visiting both giants earns MOON HUNTER."""
    errors = []
    progress = "() => localStorage.getItem('starmap.progress.v1') || ''"
    page = open_page(browser, site + '#Kepler-138', errors)
    page.wait_for_selector('[data-profile="Kepler-138 d"]')
    row = page.locator('tr', has=page.locator('[data-profile="Kepler-138 d"]')).inner_text()
    assert 'WATER' in row
    page.wait_for_function(f"() => ({progress})().includes('ocean-world')")
    page.click('[data-profile="Kepler-138 d"]')
    page.wait_for_selector('#planet-view .kb-world')
    text = ' '.join(page.locator('#planet-view').inner_text().split())
    assert 'Density 3.4 g/cm³' in text and 'dense like rock' not in text   # NASA's own radius, not the KOI table's
    assert 'LIKELY WATER WORLD' in text and 'Piaulet et al. 2023' in text and 'not seen' in text
    page.click('#profile-back')
    for host in ('Kepler-1625', 'Kepler-1708'):
        page.evaluate(f"document.getElementById('query').value = '{host}';"
                      "document.getElementById('search').requestSubmit()")
        page.wait_for_selector(f'[data-profile="{host} b"]')
    assert 'MOON?' in page.locator('tr', has=page.locator('[data-profile="Kepler-1708 b"]')).inner_text()
    page.wait_for_function(f"() => ({progress})().includes('moon-hunter')")
    page.click('[data-profile="Kepler-1708 b"]')
    page.wait_for_selector('#planet-view .kb-world')
    text = ' '.join(page.locator('#planet-view').inner_text().split())
    assert 'A CANDIDATE MOON: KEPLER-1708 B-I' in text and 'not confirmed' in text
    assert 'Kipping et al. 2022' in text and 'Heller and Hippke 2024' in text
    assert not errors, errors


def test_planet_profile_opens_steps_and_goes_back(browser, site):
    """A planet's name opens its profile: a picture that says what it is, what is measured (unknown said so), what
    it is made of, the discovery credit; the arrows stay in this system; BACK returns focus to the table."""
    errors = []
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/alasky.cds.unistra.fr/**', blank_image)
    page.goto(site + '#Kepler-186')
    page.click('[data-profile="Kepler-186 f"]')
    view = page.locator('#planet-view')
    page.wait_for_selector('#planet-view .kb-world')
    text = view.inner_text()
    assert 'Kepler-186 f' in text and 'AN IMPRESSION, not a photograph' in text and 'WHAT IT IS MADE OF' in text
    assert 'DISCOVERY CREDIT' in text and 'Quintana et al. 2014' in text and '5 / 5' in text
    assert 'KOI-571.05' in text and 'KIC 8120608' in text           # OS-2: its names, and who gave them
    assert 'OBSERVED BY, MISSION BY MISSION' in text and '17 quarters' in text   # OS-6: each mission's own record
    assert 'Gaia DR3 source 2079000330051813376' in text
    # IF YOU COULD GO THERE: NASA's numbers made tangible, each line tagged with how sure it is
    visit = ' '.join(text.split())
    assert 'IF YOU COULD GO THERE' in visit and 'A year here lasts 130 Earth days' in visit
    assert '(Its mass is estimated from its size, not measured.) ESTIMATE' in visit
    assert 'colder than dry ice' in visit and 'Voyager 1' in visit and 'habitable' not in visit.lower()
    page.click('#profile-next')                                     # wraps round to the system's first planet
    assert page.locator('#planet-view-title').inner_text() == 'Kepler-186 b'
    page.wait_for_function("() => new URLSearchParams(location.hash.split('?')[1] || '').get('planet') === 'Kepler-186 b'")
    page.click('#profile-back')
    assert not page.evaluate("document.getElementById('planet-view').open")
    page.wait_for_function("() => !location.hash.includes('planet=')")
    assert page.evaluate("document.activeElement.dataset.profile") == 'Kepler-186 f'
    page.goto(site + '#Kepler-442?planet=Kepler-442%20b')               # a link straight to a profile
    page.wait_for_function("() => document.getElementById('planet-view').open")
    assert page.locator('#planet-view-title').inner_text() == 'Kepler-442 b'
    page.keyboard.press('Escape')
    page.goto(site + '#Kepler-22?planet=Kepler-22%20b')                 # a mass that is only an upper limit
    page.wait_for_function("() => document.getElementById('planet-view').open")
    limit = ' '.join(view.inner_text().split())
    assert 'at most 9.1 x Earth' in limit and 'Gravity: at most 2.1 times' in limit and 'LIMIT' in limit
    assert 'Density' not in limit                                        # a bound never gives a density
    page.keyboard.press('Escape')
    page.goto(site + '#KOI-5?planet=K00005.01')                          # OS-6: TESS saw it again
    page.wait_for_selector('#planet-view .kb-world')
    tess = ' '.join(view.inner_text().split())
    assert 'TESS (NASA): observed it in sectors 14, 15' in tess and 'as TOI-1241.01, alerted 2019-10-17' in tess
    assert 'spectroscopy' in tess
    page.keyboard.press('Escape')
    page.goto(site + '#Sun')
    page.click('[data-profile="Saturn"]')
    assert 'PIXEL ART drawn from NASA' in view.inner_text() and 'Density 0.6' in view.inner_text()
    assert 'would not have had a first birthday here yet' in ' '.join(view.inner_text().split())
    page.wait_for_selector('#planet-view .profile-dossier .facts')      # OS-4: its moons, from NASA JPL
    moons = view.inner_text()
    assert 'Titan' in moons and 'found 1655 by C. Huygens' in moons and 'NASA JPL Solar System Dynamics' in moons
    page.keyboard.press('Escape')
    assert not errors, errors


def test_tours_and_the_daily_expedition(browser, site):
    """OD-007/008: the TOURS tab shows today's expedition and the guided tours; opening the last stop of a tour
    completes it and earns FIRST TOUR (milestones only)."""
    errors = []
    page = open_page(browser, site, errors)
    page.route('**/alasky.cds.unistra.fr/**', blank_image)
    five = ['Kepler-10', 'Kepler-90', 'Kepler-452', 'Kepler-186', 'Kepler-51']
    saved = {'toured': True, 'tours': {'classics': {'s': '2026-10-01', 'd': '', 'v': five}}}
    page.evaluate("s => localStorage.setItem('starmap.progress.v1', JSON.stringify(s))", saved)
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-tours')
    page.wait_for_selector('#pane-tours .tour-head')
    pane = page.locator('#pane-tours')
    assert "TODAY'S EXPEDITION" in pane.inner_text()
    assert page.locator('#pane-tours .expedition .tour-stop').count() == 6     # 3 Earth Analog, 2 Rare Giant, 1 Historic
    assert 'Habitable' not in pane.inner_text() and 'habitable' not in pane.inner_text()
    page.click('[data-tour="classics"]')
    assert '5 / 6' in page.locator('[data-tour="classics"]').inner_text()
    page.click('#pane-tours [data-stop="Kepler-37"]')                      # the last stop: opens its system
    page.wait_for_function("() => document.querySelector('#sys-title')?.textContent === 'KEPLER-37'")
    page.wait_for_function("() => JSON.parse(localStorage.getItem('starmap.progress.v1')).ach['first-tour']")
    stored = page.evaluate("() => JSON.parse(localStorage.getItem('starmap.progress.v1'))")
    assert stored['tours']['classics']['d'] == '2026-10-14' and 'historic-tour' not in stored['ach']
    assert not errors, errors


def test_research_journal(browser, site):
    """OD-009: the RESEARCH tab shows each model's dated predictions with the true counts (zero until NASA rules),
    the explorer's record beside them, and the debates; a settled debate and a journal entry read correctly."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("s => localStorage.setItem('starmap.progress.v1', JSON.stringify(s))", {'toured': True})
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-journal')
    page.wait_for_selector('#pane-journal .dash-tile')
    text = page.locator('#pane-journal').inner_text()
    assert '1,976 open candidates scored on 14 Oct 2026' in text and 'none settled yet' in text
    assert 'NASA has not ruled on any of these candidates' in text and '51 · 0 settled · 51 waiting' in text
    assert 'No entries yet' in text
    page.locator('#pane-journal button[data-system]').first.click()          # a debate opens its system
    page.wait_for_function("() => !document.getElementById('gallery').open")
    # A settled debate and a journal entry, as they will look after NASA's first ruling
    body = ('window.STARMAP_JOURNAL = {"since":"2026-10-14","ruled":1,"models":{"star-gazer":{"scored":1975,"right":1,'
            '"wrong":0},"colossus":{"scored":289,"right":0,"wrong":1}},"debates":[["K00064.01","KOI-64","not a planet",47,'
            '"planet",87,"false positive","Star Gazer","2026-12-03"]],"entries":[["2026-12-03","star-gazer",'
            '"KOI-64: called right","Scored 47% (not a planet); NASA ruled it false positive.","K00064.01"]],"entryCount":1};')
    page.route('**/data/journal.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=body))
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-journal')
    page.wait_for_selector('#pane-journal .log-entry')
    text = page.locator('#pane-journal').inner_text()
    assert 'NASA has ruled on 1 of these candidates' in text and '1 right · 0 wrong' in text
    assert 'FALSE POSITIVE · 3 Dec 2026 · Star Gazer called it' in text and 'KOI-64: called right' in text
    assert not errors, errors


def test_discovery_telescopes(browser, site):
    """HX-1: the TELESCOPES page lists every telescope in space that found planets, with NASA's counts and this map's
    record; TESS opens its own card; a world's discovery credit opens its telescope; Kepler keeps its easter egg."""
    errors = []
    page = open_page(browser, site + '#Telescopes', errors)
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'DISCOVERY TELESCOPES'")
    page.wait_for_selector('#telescope-kepler[open]')
    text = ' '.join(page.locator('#info').inner_text().split())
    for name in ('Kepler', 'TESS', 'CoRoT', 'Gaia', 'Hubble Space Telescope', 'James Webb Space Telescope', 'CHEOPS'):
        assert name in text, name
    kepler = ' '.join(page.locator('#telescope-kepler').inner_text().split())
    assert 'NASA NSSDCA record 2009-011A' in kepler and 'Kepler-4 b' in kepler and "of this map's worlds" in kepler
    assert 'not yet checked by a person' in page.locator('#telescope-hubble').text_content()   # GCAT, said plainly
    page.goto(site + '#TESS')
    page.wait_for_selector('#telescope-tess[open]')
    assert "None of this map's worlds" in page.locator('#telescope-tess').inner_text()
    page.goto(site + '#Kepler-442')
    page.wait_for_selector('.kb-slot [data-telescope]')
    page.locator('.kb-slot [data-telescope]').first.click()
    page.wait_for_selector('#telescope-kepler[open]')
    assert page.evaluate('location.hash') == '#Telescopes'
    page.locator('#telescope-kepler [data-world]').first.click()  # a world it found opens its system
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'KEPLER-4'")
    page.goto(site + '#Kepler')
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'THE KEPLER SPACE TELESCOPE'")
    page.wait_for_timeout(300)
    assert not errors, errors


def test_launch_site_eggs(browser, site):
    """HX-4: searching a space programme looks out of a window at its launch site and unlocks its easter egg."""
    errors = []
    page = open_page(browser, site + '#NASA', errors)
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'KENNEDY SPACE CENTER'")
    assert 'Apollo 11' in page.locator('#info').inner_text()
    for query, title in [('Baikonur', 'BAIKONUR COSMODROME'), ('china', 'JIUQUAN'), ('European Space Agency', 'KOUROU, FRENCH GUIANA'),
                         ('ISRO', 'SATISH DHAWAN SPACE CENTRE'), ('Japan', 'TANEGASHIMA SPACE CENTER'), ('Falcon 9', 'CAPE CANAVERAL AND STARBASE')]:
        page.evaluate(f"document.getElementById('query').value = {query!r};"
                      "document.getElementById('search').requestSubmit()")
        page.wait_for_function(f"() => document.getElementById('sys-title').textContent === {title!r}")
    eggs = page.evaluate("Object.keys(JSON.parse(localStorage.getItem('starmap.progress.v1')).eggs)")
    assert {'site-nasa', 'site-russia', 'site-china', 'site-esa', 'site-india', 'site-japan', 'site-spacex'} <= set(eggs), eggs
    assert page.evaluate('location.hash') == '#SpaceX'
    page.wait_for_timeout(300)
    assert not errors, errors


def test_welcome_screen_from_settings(browser, site):
    """Settings' OPEN THE WELCOME SCREEN brings back the camp, with the explorer's showcase trophies and latest
    achievements; a trophy opens its hologram in the Galleria."""
    errors = []
    page = open_page(browser, site, errors)
    page.evaluate("localStorage.setItem('starmap.progress.v1', JSON.stringify({eggs: {}, systems: [], toured: true,"
                  " ach: {'first-light': '2026-12-01', 'star-hopper': '2026-12-10'}, showcase: ['star-hopper']}))")
    page.reload()
    page.click('#open-gallery')
    page.click('#tab-set')
    page.click('#set-welcome')
    page.wait_for_selector('#landing')
    shelf = page.locator('#landing .landing-so-far')
    assert 'MY SHOWCASE' in shelf.inner_text() and 'LATEST ACHIEVEMENTS' in shelf.inner_text()
    assert shelf.locator('.landing-trophy').count() == 3   # one pinned, two latest
    shelf.locator('.landing-trophy').first.click()
    page.wait_for_selector('#holo:not([hidden])')
    assert page.locator('#landing').count() == 0 and page.locator('#tab-ach').get_attribute('aria-selected') == 'true'
    page.wait_for_timeout(300)
    assert not errors, errors


def test_roadster_on_its_orbit(browser, site):
    """HX-2: ROADSTER (or STARMAN, TESLA) shows the car where JPL calculates it is, with its close passes and the
    caveat that nobody has seen it since 2018; it unlocks its easter egg, and SpaceX still opens the launch site."""
    errors = []
    page = open_page(browser, site + '#Roadster', errors)
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'THE TESLA ROADSTER'")
    page.wait_for_selector('#info .facts')
    text = ' '.join(page.locator('#info').inner_text().split())
    assert 'million km from Earth' in text and 'laps of the Sun' in text and 'Mars, 22 Apr 2035' in text
    assert 'Nobody has seen it since March 2018' in text and 'Horizons' in text
    eggs = page.evaluate("Object.keys(JSON.parse(localStorage.getItem('starmap.progress.v1')).eggs)")
    assert 'roadster' in eggs, eggs
    page.evaluate("document.getElementById('query').value = 'starman';"
                  "document.getElementById('search').requestSubmit()")
    page.wait_for_function("() => location.hash === '#Roadster'")
    page.evaluate("document.getElementById('query').value = 'SpaceX';"
                  "document.getElementById('search').requestSubmit()")
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'CAPE CANAVERAL AND STARBASE'")
    page.wait_for_timeout(300)
    assert not errors, errors


def test_explorers_beyond_earth_orbit(browser, site):
    """HX-2: EXPLORERS lists every craft beyond Earth orbit with a filter by programme and by world; a craft that is
    an easter egg keeps its name hidden until it is found, and ON THE MAP opens a found one where Horizons puts it."""
    errors = []
    page = open_page(browser, site + '#Explorers', errors)
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'EXPLORERS'")
    page.wait_for_selector('.explorers-list li')
    text = ' '.join(page.locator('#info').inner_text().split())
    assert 'space programmes' in text and 'Cassini' in text and 'Huygens (landed on Titan)' in text
    assert 'Voyager 1' not in text and '???' in text   # not found yet: hidden
    page.select_option('.explorers-programme', 'J')
    page.select_option('.explorers-world', 'Small worlds')
    rows = page.locator('.explorers-list li').all_inner_texts()
    assert rows and all('Japan' in r for r in rows) and any('Itokawa' in r for r in rows), rows
    page.evaluate("document.getElementById('query').value = 'Voyager 1';"
                  "document.getElementById('search').requestSubmit()")
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'VOYAGER 1'")
    page.evaluate("document.getElementById('query').value = 'deep space probes';"
                  "document.getElementById('search').requestSubmit()")
    page.wait_for_selector('.explorers-list [data-craft="Voyager 1"]')
    pioneer = page.locator('.explorers-list li', has_text='Pioneer 10').first.inner_text()
    assert 'Atlas' in pioneer and 'NASA record' in pioneer and 'ON THE MAP' in pioneer   # not an egg: always named
    assert page.get_attribute('.explorers-list [data-craft="Voyager 1"]', 'aria-label') == 'Voyager 1 on the map'
    assert page.get_attribute('.explorers-count', 'role') == 'status'                   # filters are announced
    page.click('.explorers-list [data-craft="Voyager 1"]')
    page.wait_for_function("() => document.getElementById('sys-title').textContent === 'VOYAGER 1'")
    page.wait_for_timeout(300)
    assert not errors, errors


def test_more_explorers_on_the_spacecraft_map(browser, site):
    """HX-2: the SPACECRAFT page also draws craft that are not easter eggs, named in their own table, with the
    retired ones marked as JPL's prediction; the found count still counts only the easter eggs."""
    errors = []
    page = open_page(browser, site + '#Spacecraft', errors)
    page.wait_for_selector('.other-craft table')
    text = ' '.join(page.locator('#info').inner_text().split())
    assert 'MORE EXPLORERS ON THE MAP' in text and 'Hayabusa2' in text and 'Pioneer 10' in text
    assert 'no longer tracked: where JPL predicts it' in text and 'of 19 found' in text
    page.wait_for_timeout(300)
    assert not errors, errors


def test_legend_figures(browser, site):
    """The legends' figures (49k-legends.js LEGEND_BODY): a revealed legend draws its body behind its lines, in its
    own colour; a legend not yet revealed draws no body, so nothing is given away."""
    errors = []
    page = open_page(browser, site, errors)
    body = "(() => { const d = document.getElementById('sky-canvas').getContext('2d').getImageData(0, 0, 320, 180).data;"\
        " let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0x1d && d[i + 1] === 0x37 && d[i + 2] === 0x70) n++;"\
        " return n; })()"   # pixels in Star Gazer's tint
    for ach, want in (({'meet-star-gazer': '2026-09-01'}, False),
                      ({'meet-star-gazer': '2026-09-01', 'believer': '2026-09-02', 'census': '2026-09-03'}, True)):
        page.evaluate("s => localStorage.setItem('starmap.progress.v1', JSON.stringify(s))",
                      {'toured': True, 'toasts': False, 'ach': ach})
        page.reload()
        page.wait_for_function("() => document.getElementById('rank-count').textContent.includes('%')")
        page.click('#rank')
        page.click('#tab-sky')
        page.click('[data-mode="legends"]')
        page.wait_for_selector('#sky-canvas')
        assert (page.evaluate(body) > 200) is want, ach
    assert not errors, errors


def test_get_the_app(browser, site):
    """GET THE APP (49o-app.js), on the welcome screen and in Settings: the explorer picks IPHONE or ANDROID and gets
    that phone's way to install it; the page is an installable app (manifest, icons, offline service worker)."""
    errors = []
    page = open_page(browser, site + '?landing&sw', errors)
    page.wait_for_selector('#landing')
    assert page.evaluate("document.querySelector('header').inert") is True   # a modal: the page underneath is out of reach
    app = page.locator('.landing-top [data-landing="app"]')
    assert app.get_attribute('aria-expanded') == 'false'
    app.click()
    assert app.get_attribute('aria-expanded') == 'true'
    panel = page.locator('#landing .landing-app')
    assert 'Which phone is it for?' in panel.inner_text()
    page.click('#landing [data-app="iphone"]')
    assert 'Add to Home Screen' in panel.inner_text() and 'Safari' in panel.inner_text()
    page.click('#landing [data-app="android"]')
    assert 'Install app' in panel.inner_text() and 'Chrome' in panel.inner_text()
    assert page.locator('#landing').count() == 1                          # choosing does not close the camp
    assert page.evaluate("document.querySelector('link[rel=manifest]').href").endswith('manifest.webmanifest')
    scope = page.evaluate("navigator.serviceWorker.ready.then(r => r.scope)")   # offline support is running
    assert scope.startswith(site.split('?')[0].rsplit('/', 1)[0])
    page.reload()                                                         # now the worker answers the page's requests
    page.wait_for_selector('#landing')
    cached = ("() => caches.open('kepler-star-map-v1').then(c => c.keys()).then(ks => ks.map(r => r.url))")
    page.wait_for_function(f"({cached})().then(urls => urls.some(u => u.endsWith('/starmap.js')))")
    urls = page.evaluate(cached)
    assert not [u for u in urls if '?' in u], urls   # kept without ?v=, so a release replaces its copy, never adds one
    page.keyboard.press('Escape')
    page.wait_for_selector('#landing', state='detached')
    assert page.evaluate("document.querySelector('header').inert") is False  # given back when the camp closes
    page.click('#open-gallery')                                           # and in Settings
    page.click('#tab-set')
    page.click('#set-app')
    assert page.get_attribute('#set-app', 'aria-expanded') == 'true'
    page.click('#set-app-panel [data-app="iphone"]')
    assert 'Add to Home Screen' in page.locator('#set-app-panel').inner_text()
    assert not errors, errors
