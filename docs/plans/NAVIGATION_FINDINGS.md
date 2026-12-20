# Star map navigation: findings (20 December 2026)

Results of the audit set out in [STAR_MAP_NAVIGATION_AUDIT.md](STAR_MAP_NAVIGATION_AUDIT.md), run on v1.9.9.9.9.8.
Nothing on the site was changed. Evidence comes from two Playwright walkthroughs (Chromium; a desktop at
1280 x 1000 with mouse and keyboard, a phone at 390 x 844 with touch), lab performance runs against the published
site, and the code. Fixes in order: [NAVIGATION_IMPROVEMENT_ROADMAP.md](NAVIGATION_IMPROVEMENT_ROADMAP.md).

## Summary

The map works: most clicks land on a star, the keyboard reaches everything with a visible focus ring, deep links
open the right planet, and the UNIVERSE scales already explain themselves (Navigation 2.0). The problems are in
the joins between views: the browser's Back button leaves the site, a phone never shows the system you just
picked, and several things a player would look for (a planet of our own Solar System, a misspelt system, Star
Gazer's own page, a world named in the Captain's Log) have no path to them.

| Severity | Findings |
|---|---|
| High | NAV-001 Back leaves the site; NAV-002 a phone hides the picked system |
| Medium | NAV-003 pop-ups cover the phone map; NAV-004 Mars, Jupiter... cannot be searched; NAV-005 no "did you mean" for systems; NAV-006 a planet's name opens only its system; NAV-007 no path to Star Gazer's page; NAV-008 Captain's Log entries are not links; NAV-009 26 Tab presses to the map |
| Low | NAV-010 small zoom buttons on phones; NAV-011 no pinch zoom on the map; NAV-012 UNIVERSE has no address; NAV-013 NO SIGNAL keeps the old address; NAV-014 layout shift at load; NAV-015 slow Galleria on slow phones; NAV-016 reduced motion read once |

## What works (keep it)

- **Picking stars:** 97 of 135 clicks on a 15 x 9 grid over the desktop map opened a system (94 of 135 taps on a
  phone): a click finds the nearest star, so pixel precision is not needed.
- **Keyboard:** every control reached by Tab showed a focus outline (40 checked, none without); arrow keys move
  from star to star on the map, pan the system, and step between planets in a profile; Escape closes a profile
  and returns focus to the button that opened it.
- **Links:** `#Kepler-186?planet=Kepler-186 f` opens that profile on load; the address follows the open profile.
- **Search:** type-ahead with KOI numbers and planet counts; "kepler 22", "KIC 10593626" and "Kepler-22b" all
  find Kepler-22; found easter eggs are offered again; moons ("Europa") open their pages.
- **Profiles:** a back button naming the system (`← KEPLER-22`), ‹ › to the next planet, 15 source links on
  Kepler-22 b (NASA, ADS papers), discovery credit in the system's RESEARCH DOSSIERS.
- **UNIVERSE:** seven scales, each titled `SCALE n / 7` with an EXPLORE or ATLAS purpose line, and the cosmic address
  strip; the UNIVERSE button returns to the map.
- **Phones:** a one-finger drag pans the zoomed map without scrolling the page (measured); the system view pinches.
- **Performance (lab):** LCP 0.34 to 0.37 s, 432 KB in 12 requests, 10 to 11 MB of JavaScript memory, no console
  errors. Every press answered within 112 ms at full speed.

## Inventory (phase A)

| Part | Way in | Way out | Depends on | Limits found | Regression risk if changed |
|---|---|---|---|---|---|
| Kepler field map (`10-map.js`) | the page | none (always on the page) | `systems.js`, `ccd.js` | no pinch (NAV-011), small zoom buttons on phones (NAV-010) | High: tests click exact pixels |
| System view (`20-system.js`, `25-system-controls.js`) | click, search, chip, dice, arrow keys, `#name` | pick another; no "back to map" (on phones it is far above, NAV-002) | details chunks | Back button (NAV-001) | Medium |
| Planet profile (`30c-planet.js`) | a planet's name in the table, click on the drawing, `?planet=` | `← SYSTEM`, Escape, ✕ | the system | a planet's name in search (NAV-006) | Medium |
| Moon pages, Solar System (`30e`, `40-home.js`, `47n`, `47l`) | search SUN / a moon / OUTER SOLAR SYSTEM / EXPLORERS, the profile's moon list | as profiles | `solar.js`, `moons.js` | the planets' names (NAV-004) | Low |
| UNIVERSE (`56-universe.js`) | the UNIVERSE button | the same button; scale 1 is the map | own canvas | no address (NAV-012) | Low |
| Search (`50-wiring.js`, `40-home.js` `lookup`) | the box, SCAN, suggestions | the result | eggs before the catalogue | NAV-004 to NAV-006, NAV-013 | Medium: egg routing order |
| Galleria (`48-gallery.js` and its tabs: PROFILE, NIGHT SKY, EASTER EGGS, ACHIEVEMENTS, PREDICTIONS, RESEARCH, TOURS, LOG, SETTINGS) | the ⚙ button | ✕, Escape | progress | log entries (NAV-008), speed on slow phones (NAV-015) | Low |
| Star Gazer pages (`48d-models.js`) | search STAR GAZER or COLOSSUS, `#star-gazer` | search again | `results/v3_public` exports | no path from a score (NAV-007) | Low |
| Welcome screen and tour (`49f`, tour) | first visit, an hour away | START EXPLORING, Escape | `starmap.lastActive` | tour is 3 steps (search, pixels, Galleria) | Low |

## Journeys (phase B)

| Journey | Presses (desktop) | Phone | Dead ends and surprises |
|---|---|---|---|
| 1. First-time explorer: welcome, pick a star, its system, a planet, back to the map | 5: START, SKIP or 3 x NEXT, a star, a planet's name, Escape | the same, plus scrolling about 1.5 screens down to find the system and back up | the phone shows nothing after the pick (NAV-002); two pop-ups cover the map (NAV-003) |
| 2. Returning explorer: search, a planet, the Captain's Log, carry on | 6: type + Enter (or a suggestion), planet, Escape, ⚙, LOG, Escape | the same | the log names worlds ("EIGHT WORLDS: Visit Kepler-90") but cannot open them (NAV-008); the way back to a past system is the search box's "recently viewed" |
| 3. Research: an exoplanet's values, discovery, sources, Star Gazer | 2 to the profile with values and 15 sources; discovery credit in the system panel | the same | no path from a candidate's Star Gazer score to Star Gazer's page; only a search finds it (NAV-007) |

---

## NAV-001: the browser's Back button leaves the site

Area: all views · Severity: High · Regression risk: Medium · Complexity: Medium · Recommendation: next sprint

- **Current:** every view change rewrites the address with `history.replaceState` (18 places, `25-system-controls.js`,
  `40-home.js`, `45-spaceflight.js`, every `47*` page, `48d-models.js`), so history never grows.
- **Expected:** Back returns to the previous system or page, as on any site; Forward goes again.
- **Steps:** open the site, search Kepler-16, Kepler-90, Kepler-186, press Back.
- **Impact:** a player who presses Back (the commonest move on a phone) leaves the map and loses their place.
- **Evidence:** after three searches `history.length` stayed 2; Back went to the previous site (`about:blank` in the run).
- **Improvement:** `pushState` when the system or page changes (a new `#name`); keep `replaceState` for the small
  updates (zoom, TRUE SCALE, the open profile); a `popstate` handler calls the existing `fromHash`.

## NAV-002: on a phone, the picked system is off screen

Area: system view, phones · Severity: High · Regression risk: Low · Complexity: Low · Recommendation: fix now

- **Current:** on a narrow screen the panels stack: map, then system. A tap on the map or a search does not scroll.
- **Expected:** after a pick, the system's title and drawing come into view, with a quick way back to the map.
- **Steps:** at 390 x 844, tap a star on the map (or search Kepler-90).
- **Impact:** the tap seems to do nothing (only pop-ups appear); a new player may never find the system view.
- **Evidence:** after the tap, scroll stayed at 51 px and the system's title sat at y = 1,269 px on an 844 px
  screen; after a search, the system began at 1,434 px.
  Screenshot: [phone_after_tap.png](../media/navigation-audit/phone_after_tap.png).
- **Improvement:** on narrow screens only, scroll the system panel into view after a pick made by the player
  (instant under reduced motion; not on a page load from a link), and a `MAP ↑` button in the system's header.

## NAV-003: on a phone, pop-ups cover the map

Area: pop-ups, phones · Severity: Medium · Regression risk: Low · Complexity: Low · Recommendation: next sprint

- **Current:** the first pick raises FIRST LIGHT and YOUR STAR EVOLVED together; on a phone they cover the lower
  half of the map (about 420 of 844 px).
- **Expected:** pop-ups that leave the map usable: one at a time, shorter, or at the top on narrow screens.
- **Evidence:** [phone_after_tap.png](../media/navigation-audit/phone_after_tap.png). Pop-ups queue by design (CLAUDE.md), so keep the queue and change
  only their size and place on narrow screens.

## NAV-004: Mars, Jupiter and the other planets cannot be searched

Area: search, Solar System · Severity: Medium · Regression risk: Low · Complexity: Low · Recommendation: fix now

- **Current:** "Mars" shows NO SIGNAL. `HOME_QUERY` knows only sun, sol, solar system, earth, home; moons have
  their own route, so "Europa" works but its planet does not.
- **Expected:** a planet's name opens the Solar System with that planet's profile (`#Sun?planet=Mars` already does).
- **Evidence:** search cases in the run: Mars → NO SIGNAL; Europa → the Solar System with the moon's page.
- **Improvement:** route Mercury to Neptune and Pluto there. Check first that no easter egg's query is a planet's
  name (the Martian's is "martian man"; the rovers have their own names).

## NAV-005: a misspelt system gets no suggestion

Area: search · Severity: Medium · Regression risk: Low · Complexity: Low · Recommendation: next sprint

- **Current:** "Keplr-22" shows NO SIGNAL. `nearMiss` (`48-gallery.js`) compares only against easter eggs' names.
- **Expected:** "Did you mean Kepler-22?" for catalogue names, as the type-ahead already knows them.
- **Note:** the owner's rule stands that egg names stay strict and an unfound egg is never named; the suggestion
  covers catalogue systems only.

## NAV-006: a planet's name opens its system, not the planet

Area: search · Severity: Medium · Regression risk: Low · Complexity: Low · Recommendation: next sprint

- **Current:** "Kepler-22 b" opens Kepler-22 with no profile.
- **Expected:** the system, with Kepler-22 b's profile open (the `?planet=` route exists).

## NAV-007: no path from a score to Star Gazer's own page

Area: scientific navigation · Severity: Medium · Regression risk: Low · Complexity: Low · Recommendation: next sprint, owner decision

- **Current:** a candidate shows "Star Gazer 96%" and a STAR GAZER / COLOSSUS switch, but nothing opens Star
  Gazer's page (how it was trained, its validation, its limits). `showModel` is called only from search.
- **Expected:** a "what is Star Gazer?" link beside the scores and in the RESEARCH tab.
- **Decision for the owner:** the achievement MEET STAR GAZER says "Search for the AI that scored every
  candidate". A link makes it trivial; keep the achievement as a search (link to an explainer elsewhere) or
  change only its hint (its id stays, per the rule on shipped ids).

## NAV-008: the Captain's Log names worlds but cannot open them

Area: Galleria LOG · Severity: Medium · Regression risk: Low · Complexity: Low · Recommendation: next sprint

- **Current:** entries such as "EIGHT WORLDS: Visit Kepler-90" are plain text (0 links in the run).
- **Expected:** an entry that names a world opens it, closing the Galleria; the log becomes a way back.

## NAV-009: 26 Tab presses to reach the map

Area: keyboard · Severity: Medium · Regression risk: Low · Complexity: Low · Recommendation: fix now

- **Current:** the header, search and the 14 spotlight chips come first: the map is the 26th stop, the system the
  34th. There is no skip link.
- **Expected:** "Skip to the map" and "Skip to the system" links, shown when focused (WCAG 2.4.1).

## NAV-010: zoom buttons smaller than 24 px on phones

Area: touch · Severity: Low · Regression risk: Low · Complexity: Low · Recommendation: fix now

- **Evidence:** zoom in 29 x 20 px, zoom out 24 x 23 px, the animation menu 181 x 22 px (WCAG 2.2, 2.5.8, asks for
  24 x 24). The footer's links are short lines of text, which the rule exempts.
- **Improvement:** at least 24 px tall on narrow screens (44 px is the comfortable size).

## NAV-011: no pinch zoom on the main map

Area: touch · Severity: Low · Regression risk: Medium · Complexity: Medium · Recommendation: backlog

- **Current:** two fingers do nothing on the map; the − + buttons work. The system view pinches (`25-system-controls.js`).
- **Improvement:** reuse the system view's pinch code. Medium risk: the map's tap, drag and sky-event catch share
  the same pointer handlers. The buttons already give an alternative to dragging (WCAG 2.5.7 is met).

## NAV-012: UNIVERSE has no address

Area: UNIVERSE · Severity: Low · Regression risk: Low · Complexity: Low · Recommendation: with NAV-001

- **Current:** the address stays empty in every scale, so a scale cannot be linked or reloaded, and Back cannot
  step out of it.

## NAV-013: after NO SIGNAL the address shows the previous system

Area: search · Severity: Low · Regression risk: Low · Complexity: Low · Recommendation: with NAV-001

- **Evidence:** after "Keplr-22" the screen said NO SIGNAL while the address still read `#Kepler-16`; a reload or a
  shared link shows Kepler-16.

## NAV-014: a layout shift at load

Area: performance · Severity: Low · Regression risk: Low · Complexity: Low · Recommendation: fix now

- **Evidence:** CLS 0.099 in two lab runs (the target is 0.1 or less): the page moves down 50 px after load.
  Measured while building the fix: the cause is the 14 spotlight chips, added by the script after the first paint
  (0 px, then 50 px tall on a desktop, 204 px on a 390 px phone, 288 px at 320 px). One earlier run measured 0.328 while the welcome screen and
  tour were opening; it was not seen again, so it is noted, not counted.
- **Improvement:** the chips in index.html from the start (built in Sprint 1, written by `build_web.py`).

## NAV-015: the Galleria is slow to open on a slow phone

Area: performance · Severity: Low · Regression risk: Low · Complexity: Medium · Recommendation: backlog, measure first

- **Evidence (lab, 4x slower CPU):** opening the Galleria took 336 ms to respond, a planet profile 200 ms (the
  target for real visitors is 200 ms or less); the map click 144 ms, search 72 ms, the rest under 60 ms. At full
  speed everything answered within 112 ms.
- **Improvement:** build only the open tab. Lab numbers stand in for field data, which the site does not collect.

## NAV-016: reduced motion is read once

Area: accessibility · Severity: Low · Regression risk: Low · Complexity: Low · Recommendation: backlog

- **Current:** `REDUCED_MOTION` (`00-data.js`) is read at load; turning the setting on during a visit takes effect
  after a reload.
