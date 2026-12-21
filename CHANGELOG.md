# Changelog

Notable changes to the Kepler Star Map (`web/`), newest first, in the
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format, with [semantic versions](https://semver.org/):
MAJOR for a redesign or a change in how progress is saved (progress is never lost), MINOR for new features, PATCH
for fixes. After 1.9.9 the versions take a fourth number (1.9.9.1, 1.9.9.2...), and a small follow-up before the next
planned release adds one more (1.9.9.1.1), so they always read in order. The NASA data refresh keeps its own date, shown in the footer. The version lives in
`web/src/00-version.js`; each version also gets a git tag and a GitHub Release. Star Gazer, the model, has its own
history in `docs/star-gazer/`.

## [1.9.9.9.9.9] - 2026-12-20

### Changed
- Navigation Sprint 1 (`docs/plans/NAVIGATION_IMPROVEMENT_ROADMAP.md`): on narrow screens a pick from the map,
  search, chips, dice or suggestions scrolls the star system into view (`revealPick`), and MAP ↑ goes back up to
  the map (NAV-002). Searching Mercury to Neptune opens the planet's profile (NAV-004). Skip links lead keyboard
  players to the map and the star system (NAV-009). The zoom buttons and the animation menu are at least 28 px on
  phones (NAV-010). `build_web.py` writes the spotlight chips into `index.html`, so the page no longer jumps at
  load (NAV-014); the monthly data refresh rebuilds them.

## [1.9.9.9.9.8] - 2026-12-20

### Changed
- Venus, Mars, Jupiter and Neptune take their pixel art from NASA's photos (SSR-6, the owner's pick of the drafts):
  `scripts/starmap/draft_planet_art.py` writes their grids to `web/src/30j-planet-art.js`, sampled by `SOLAR_ART`
  like the round moons'. A photo shows one face, so these four no longer turn. Their drawn art is archived in
  `pixel-art/archive/solar-system/`; Mercury, Uranus, Pluto and Ceres keep theirs.

## [1.9.9.9.9.7.2] - 2026-12-19

### Changed
- The welcome screen (`web/src/49f-landing.js`) shows on a first visit, whatever link brought the player in, and
  again after an hour away (`starmap.lastActive`, stamped at most every 30 seconds on a press, key, wheel or touch);
  a refresh no longer brings it back. The idle check runs when the tab comes back into view and once a minute, and
  never counts as activity itself.

## [1.9.9.9.9.7.1] - 2026-12-17

### Fixed
- The click sound (review of 17 Dec, `docs/plans/REVIEW_FIXES_2026-12-17.md`): presses made while the audio wakes
  play one click instead of a burst (one shared wake, `whenAwake`, also used by the fanfare); the end of a drag is
  silent (`DRAG_PX`, the map's own drag threshold); the press that switches the sound off is silent. The browser test
  now covers all three and no longer depends on listener order.
- CLAUDE.md: the content rules that bind the data and art scripts as well as the page are back in the root file.

## [1.9.9.9.9.7] - 2026-12-16

### Added
- A click sound: a soft 8-bit tick on every press of a button, link, tab, setting, the map and the drawings, on
  from the first visit and off only through its own Settings switch (`progress.clicks`; `web/src/49b-trophies.js`).
  A click wakes the browser's audio itself, so the tick is never lost to a sleeping or interrupted sound system.
  Accounts save the choice (`supabase/migrations/20261216200000_click_sound.sql`).

### Changed
- Saved journeys have one shape on the page: `fitJourneys` (the parity block in `web/src/48-gallery.js`) runs on
  every merge and save, drops only what the account database cannot store (bad dates, NUL characters, half of a
  surrogate pair) and cuts lists to the limits. `scripts/accounts/build_journey_cases.py` writes
  `supabase/tests/journeys.test.sql`, which saves every page-shaped case and checks each limit one step over.
- The database checks only the journey values a save changes, and cleans any old value once.
- `web/CLAUDE.md` holds the roles of the `web/src` parts, loaded only when working on the site.

## [1.9.9.9.9.6] - 2026-12-16

### Fixed
- Screen readers: the drawing beside each page (a planet, a moon, the outer Solar System, the universe's scales) now
  says what it shows, following the page's title, instead of the star system's zoom help
  (`sceneLabel()` in `web/src/25-system-controls.js`; the live system keeps index.html's `data-label`). NASA links
  read as "NASA: <page>" (`solarLink`).

### Changed
- Player accounts (still local only): tours, the daily expedition, the expeditions completed and the moon pages
  opened are saved with the rest of the progress (`supabase/migrations/20261216180000_progress_journeys.sql`). The
  database checks each value with the page's own limits (`JOURNEY_LIMITS` in `web/src/48-gallery.js`), and the page
  keeps those limits where it writes and merges, so a save is never refused for a value the page made; tests run the
  page's rules in node against the database's.

## [1.9.9.9.9.5] - 2026-12-16

### Added
- **ON THE WAY** (Solar System Renaissance SSR-7, `web/src/30i-links.js`): under a world's flight log, the craft
  still travelling there, which GCAT cannot list: Europa Clipper (Jupiter and Europa, April 2030) and JUICE (Jupiter
  and Ganymede, July 2031), quoted word for word from NASA's and ESA's mission pages, and Dragonfly (Titan, late
  2034), whose date labels the build checks on NASA's page (`NEXT_MISSIONS` in `build_solar_system.py`). A craft that
  is still a hidden easter egg shows as ??? with only its arrival month.
- A round moon's page links to its planet's other round moons, each opening in the same window.
- More of NASA's lines on the dwarf planets' moons (what their names mean; MK 2's estimated size).
- SSR-6 drafts for the owner: eight worlds drawn from NASA's photos (`scripts/starmap/draft_planet_art.py`,
  `pixel-art/concepts/draft_planet_*.png`). Drafts only: the map's planets are unchanged.

## [1.9.9.9.9.4] - 2026-12-16

### Added
- **The outer Solar System** (Solar System Renaissance SSR-5, `web/src/47n-outer.js`): a page with the Kuiper Belt,
  the scattered disk and the detached objects, each in NASA's words from its Kuiper Belt facts page (checked word
  for word by `build_solar_system.py`), and a drawing from 20 to 2,000 AU on a scale that shrinks with distance.
  STILL BEING CHECKED lists the possible second belt beyond about 70 AU (TENTATIVE; Fraser et al. 2024) and
  2017 OF201 (CANDIDATE; Cheng, Li and Yang 2026), each with its study's dates. Opens from a search or from THE
  OUTER SOLAR SYSTEM on the Solar System's page.
- The other dwarf planets' moons (Dysnomia; Namaka and Hi'iaka; MK 2) on their dwarf planet's profile, from NASA's
  page for each.
- **THE SOLAR SYSTEM** is the first scale of the UNIVERSE view: the planets' orbits, the Kuiper Belt, the scattered
  disk and Sedna's path from above, on a log scale; the address strip gains NEAREST STARS.
- **IF YOU COULD GO THERE on every round moon's page** (SSR-4, `web/src/30h-moon-visit.js`): gravity, escape
  speed, its planet's width in its sky, the Sun's light and a year there, all arithmetic on the moon's and its
  planet's measured values.
- Achievement EDGE OF THE SUN (rare, SOLAR SYSTEM): open all three regions of the outer Solar System. Catalog
  migration `supabase/migrations/20261216040102_catalog_ids.sql`.

### Changed
- COSMIC ZOOM now asks for all seven UNIVERSE scales; badges already earned stay.

### Fixed
- The UNIVERSE address strip's current step was yellow on yellow; it is readable again.

## [1.9.9.9.9.3] - 2026-12-15

### Added
- **A flight log on every world** (Solar System Renaissance SSR-3, `web/src/30g-flight-log.js`): each Solar System
  world's profile and each round moon's page lists every craft GCAT records reaching it, in the order they got
  there, with the date, how its trip there ended in GCAT's own words, and the landers it carried down; a short
  timeline (first to get there, latest to arrive) above. Built only from the EXPLORERS records, joined on GCAT ids.
  ON THE MAP opens a craft on the SPACECRAFT map; a link opens EXPLORERS on that world. Craft still hidden as easter
  eggs stay ???. GCAT records the craft at the planet, so the Moon and Titan have logs of their own and the other
  moons point to their planet's.
- Achievement FLIGHT LOG (common, SOLAR SYSTEM): open a craft on the map from a world's flight log. Catalog migration
  `supabase/migrations/20261216034511_catalog_ids.sql`.

### Changed
- `export_explorers.py` keeps GCAT's note on how a craft ended (`l[3]`, and a carried craft's third item), so a
  craft that missed its world is never shown as landing there.
- The EXPLORERS page can open already filtered to one world.

## [1.9.9.9.9.2] - 2026-12-15

### Added
- **The last seven round moons get their own pages** (Solar System Renaissance SSR-2d and SSR-2e): Miranda, Ariel,
  Umbriel, Titania and Oberon open from Uranus's moon list, Triton from Neptune's and Charon from Pluto's, with 47
  lines quoted word for word from NASA's page for each, checked against the pages when the data is built. All 19
  round moons now have a page.
- Their pixel art, sampled from Voyager 2's and New Horizons' photos (PIA18185, ARC-1986-A86-7036, PIA00040,
  PIA00036, PIA00034, PIA02212, PIA19968; `pixel-art/references/moons/`). Ariel's art comes from NASA's mosaic of
  Voyager 2's four sharpest frames; the half Voyager never saw is drawn as plain ground (`FRAMED` and `NIGHT` in
  `make_moon_art.py`). The earlier moons' art is unchanged.
- The seven join the round moons as hidden easter eggs, and two achievements join the SOLAR SYSTEM chapter:
  URANUS'S FIVE (rare) and ROUND MOONS (epic, open all 19 moon pages). Catalog migration
  `supabase/migrations/20261216010645_catalog_ids.sql`.

## [1.9.9.9.9.1] - 2026-12-15

### Added
- **The round moons are hidden easter eggs** (Solar System Renaissance SSR-D4): searching one of the twelve moons
  with a page (the Moon, Jupiter's four, Saturn's seven) finds it and opens its page from its planet's profile
  (`web/src/47m-moon-eggs.js`). Each card draws the moon's art, tells its story and fun facts from NASA's pages,
  and links the NASA photo the art was drawn from. A bare "Europa" is the moon; "Europa Clipper" stays the
  spacecraft.
- Achievements GALILEAN MOONS (rare) and SATURN'S SEVEN (epic) in the SOLAR SYSTEM chapter, one per family. Catalog
  migration `supabase/migrations/20261215214644_catalog_ids.sql`.

## [1.9.9.9.9] - 2026-12-15

### Added
- **Saturn's seven round moons get their own pages** (Solar System Renaissance SSR-2c): Mimas, Enceladus, Tethys,
  Dione, Rhea, Titan and Iapetus open from Saturn's moon list, with 37 lines quoted word for word from NASA's page
  for each, checked against the pages when the data is built.
- Their pixel art, sampled from Cassini's photos (PIA12570, PIA07800, PIA07738, PIA07746, PIA06578, PIA14602,
  PIA08384; `pixel-art/references/moons/`). Titan's soft, hazy edge gets its own disc fit (`HAZY` in
  `make_moon_art.py`); the earlier moons' art is unchanged.
- Achievement HIDDEN OCEANS (rare, SOLAR SYSTEM): open Europa, Ganymede, Enceladus and Titan, the moons NASA's pages
  say hide an ocean (Callisto's says only that it may). The moon pages opened are kept in `progress.moons`, on the
  device for now, like the tours. Catalog migration `supabase/migrations/20261215212403_catalog_ids.sql`.

## [1.9.9.9.8] - 2026-12-15

### Added
- **Jupiter's four moons get their own pages** (Solar System Renaissance SSR-2b): Io, Europa, Ganymede and Callisto
  open from Jupiter's moon list, with their measurements and sources, their discovery (Galileo, 1610), and 27 lines
  quoted word for word from NASA's page for each, checked against the pages when the data is built.
- Their pixel art, sampled from NASA's Galileo photos (PIA02308, PIA01295, PIA00716, PIA03456;
  `pixel-art/references/moons/`, credited in `SOURCES.md`): `scripts/starmap/make_moon_art.py` fits each disc from
  its lit edge, evens out the light, groups the photo's own colours and keeps the small dark and bright spots (Io's
  volcanoes, the bright young craters). The Moon's art is unchanged.

### Changed
- `fetch_references.py --only <names>` downloads just those photos and still writes the whole credits table, which
  now also keeps the Blue Marble's "archived copy" label and the night sky's star-data credit.

## [1.9.9.9.7] - 2026-12-15

### Added
- **The Moon's own page** (Solar System Renaissance SSR-2a, `docs/plans/SOLAR_SYSTEM_RENAISSANCE.md`,
  `web/src/30e-moon-page.js`): OPEN in Earth's moon list shows what is measured (each value with its numbered
  source: JPL's satellite tables, NASA's Planetary Fact Sheet), that it has been known since prehistory, and eight
  lines from NASA's Moon facts page, quoted word for word; the build checks every sentence against the page. The
  page template for the other round moons, which follow one planet's family at a time.
- **The Solar System's records** (SSR-1, `scripts/knowledge/build_solar_system.py`): the 8 planets, 5 dwarf planets
  and 19 round moons, 281 values, each citing one of 15 NASA and JPL sources with the date read, validated against
  `knowledge/schema/solar-body.schema.json` (`knowledge/solar-system/bodies.json`, `web/data/solar.js`). It retries
  when NASA or JPL is busy and can rebuild offline (`--cached`, `--check`).
- The Moon in pixel art, made from NASA's LRO photo of the full Moon (`scripts/starmap/make_moon_art.py`,
  `web/src/30f-moon-art.js`): the maria, highlands and bright rays sampled from the photo, not placed by eye.
- Achievement WHERE PEOPLE WALKED in a new chapter, SOLAR SYSTEM (Gemini in the night sky, where Uranus and Pluto
  were found); its badge comes when the chapter is complete. Catalog migration
  `supabase/migrations/20261215193243_catalog_ids.sql`.

## [1.9.9.9.6] - 2026-12-15

### Added
- **Water worlds and candidate moons** (`docs/plans/WORLDS_MOONS_AND_SCREENS.md` step 4, `web/src/30d-water-moons.js`).
  Labels only from named studies: Kepler-138 c and d "likely water world" (Piaulet et al. 2023); Kepler-62 e and f
  "possible ocean world (models)" (Kaltenegger, Sasselov and Rugheimer 2013); Kepler-22 b "possible ocean world"
  (NASA's exoplanet catalog). Kepler-1625 b-i and Kepler-1708 b-i are drawn as faint dashed candidate moons, each
  with its discovery paper and Heller and Hippke 2024, which disputes both. Badges in the planet table, a section in
  the planet profile.
- Achievements OCEAN WORLD (visit Kepler-138) and MOON HUNTER (visit Kepler-1625 and Kepler-1708), in FAMOUS WORLDS;
  catalog migration `supabase/migrations/20261215174739_catalog_ids.sql`.

### Fixed
- Density and gravity in the planet profile paired the KOI table's radius with NASA's mass, two different studies:
  182 of 391 planets with a measured mass were off by more than 20%, 52 in the wrong class (rock, in-between, gas).
  `export_starmap.py` now writes NASA's radius from the same row as `mass_radius`, and the page uses it.
- A badge, once earned, stays earned: a group's badge is earned by completing it, so adding OCEAN WORLD and MOON
  HUNTER to FAMOUS WORLDS would have taken THE RINGED WORLD from everyone who had it. `BADGE_EARLIER`
  (`web/src/49-ranks.js`) keeps each group's earlier membership; a test fails if a group grows without it.

## [1.9.9.9.5] - 2026-12-15

### Fixed
- **The offline worker's cache** (`web/sw.js`): it stored each file under its full address, `?v=` release stamp
  included, and cleared old entries only when the cache's own name changed, so every release left another full copy
  of the site on installed phones. Files are now kept under their address without the query, so a release replaces
  its copy. The app test checks no cached address carries a query.

## [1.9.9.9.4] - 2026-12-15

### Fixed
- **Keyboard and screen readers.** The welcome camp is a modal: Tab used to walk out of it into the page hidden
  underneath, which is now `inert` until the camp closes. Both GET THE APP buttons carry `aria-expanded`. On
  EXPLORERS each ON THE MAP button and NASA record link names its craft, and the filter count is a status line.

### Changed
- Browser tests close their pages when each test ends: left open, their animations slowed the shared browser
  until late tests with tight waits timed out (the suite went from 11 minutes to 4).

## [1.9.9.9.3] - 2026-12-14

### Added
- **Fun-fact shuffling.** A found easter egg's FUN FACTS come in a fresh random order (Fisher-Yates) each time its
  card opens, and hold that order while it stays open, so a redraw never reshuffles them (`dealEggFacts` in
  `web/src/48c-egg-facts.js`, called from `openEggCard`).

### Fixed
- The Blue Marble source: NASA retired Visible Earth (`eoimages.gsfc.nasa.gov` no longer answers), so
  `make_earth_map.py` and `fetch_references.py` use the Internet Archive's copy of the same file. The rebuilt Earth
  map is identical.

## [1.9.9.9.2.1] - 2026-12-14

### Fixed
- On screens wider than 900px the header's explorer badge and buttons were absolutely positioned over the subtitle,
  and pressing one pushed it onto the line above the search bar. The header is now a two-column grid: the badge has
  its own column and the subtitle wraps beside it.

## [1.9.9.9.2] - 2026-12-14

### Added
- **The app for iPhone and Android.** GET THE APP (on the welcome camp and in Settings) asks IPHONE or ANDROID,
  highlights the phone it guesses, and shows that phone's install steps (Safari's Add to Home Screen; Chrome's
  Install app, or INSTALL NOW where Chrome offers it). The site is an installable web app: `web/manifest.webmanifest`,
  icons from the favicon (`scripts/starmap/make_app_icons.py`) and `web/sw.js`, a network-first worker that keeps the
  last loaded pages for offline use. The CSP allows only the site's own manifest and worker.

### Changed
- The welcome camp opens on every visit, over whatever link was followed; the linked page loads underneath and
  shows on entering. SIGN IN and CREATE ACCOUNT are greyed out until accounts go online: guests only for now.

### Fixed
- The IAU naming link: its archive page is gone; it now links the IAU's astronomy FAQ.

## [1.9.9.9.1] - 2026-12-14

### Added
- **HX-2: NASA's records for the explorers.** `scripts/knowledge/fetch_explorer_records.py` joins NASA's NSSDCA
  Master Catalog to GCAT by COSPAR id (never by name) for every craft beyond Earth orbit:
  `knowledge/exploration/nssdca.json` (139 records; 203 ids the catalogue answers with an error page, listed and
  never guessed; 3 whose launch date differs from GCAT's, set aside). EXPLORERS rows show the launch vehicle, site
  and mass and link the record. The monthly refresh fetches only new ids.
- Six of the map's other explorers (Pioneer 10 and 11, STEREO-A, ACE, Wind, Spitzer) have their NASA records, so
  the import joins them by identifier and EXPLORERS opens them on the SPACECRAFT map; the review queue drops to 14.
- **Legend figures** (`docs/plans/ACHIEVEMENTS_V2.md`): a revealed legend in the NIGHT SKY draws its figure behind
  its lines, from the concept art (`LEGEND_BODY` in `web/src/49k-legends.js`).

### Changed
- The antenna's 1.9.3 note now reads "small improvements to the Galleria fun facts".

## [1.9.9.9] - 2026-12-14

### Added
- **HX-2: more craft drawn by Horizons** (`docs/plans/HUMAN_EXPLORATION.md`). The SPACECRAFT page draws 12 more
  craft where NASA JPL Horizons puts them: Hayabusa2, Hope (Emirates Mars Mission), Hera, STEREO-A, ACE, Wind and
  DSCOVR, and the retired or silent Gaia, Spitzer, Ulysses, Pioneer 10 and Pioneer 11 (shown as JPL's predicted
  position, and said so). They are not easter eggs: steady dim dots, named away from the Sun, and their own table,
  MORE EXPLORERS ON THE MAP; the found count still counts the 19 easter-egg craft (`fetch_spacecraft.py`'s
  `OTHERS` -> `data/spacecraft.js` `others`). Their GCAT records wait in the exploration review queue.

### Fixed
- ESA moved its mission pages: the links for Euclid, BepiColombo, JUICE, Mars Express and ExoMars returned 404 and
  now point to the new pages.

## [1.9.9.8] - 2026-12-14

### Added
- **HX-2: every explorer beyond Earth orbit** (`docs/plans/HUMAN_EXPLORATION.md`). Search EXPLORERS (or SPACE
  PROBES): 341 craft from 16 space programmes, each with the worlds it went to in order and their dates, where it
  landed, and the 121 craft it carried (landers, rovers, probes, sample capsules), filtered by programme and by
  world; the drawing counts the explorers at each world. Craft joined to the map's Horizons craft by identifier open
  there, with their NASA NSSDCA record. A craft that is an easter egg stays hidden until found
  (`web/src/47l-explorers.js`; `scripts/knowledge/export_explorers.py` -> `web/data/explorers.js`, run by the
  monthly refresh).
- The exploration import reads GCAT's `hcocat.tsv`: each craft beyond Earth orbit gains `visits` and `carried_by`
  (both in the craft schema).

## [1.9.9.7] - 2026-12-14

### Added
- **HX-2 begins** (`docs/plans/HUMAN_EXPLORATION.md`): a new easter egg (spoilers in `docs/star-map/EASTER_EGGS.md`),
  the first craft drawn where NASA JPL's Horizons calculates it is: its path since launch, today's distances, its
  close passes with JPL's uncertainty ranges, and the caveat that it has not been observed since 2018
  (`scripts/knowledge/fetch_roadster.py` -> `web/data/roadster.js`, run by the monthly refresh). New sprite and ink.

### Changed
- The SpaceX launch site answers to SpaceX, Starbase, Falcon 9 and Falcon Heavy (its egg id is unchanged).

## [1.9.9.6.1] - 2026-12-14

### Added
- **Welcome screen on demand:** Settings has OPEN THE WELCOME SCREEN, which reopens the landing camp
  (`web/src/49f-landing.js`). Its "Your explorer so far" section now shows the explorer's showcase trophies (up to
  three), badges and five latest achievements; a trophy opens its hologram in the Galleria, and ALL MY ACHIEVEMENTS
  opens the tab.

### Fixed
- The final emblem setting showed for every explorer: `.setting`'s flex display overrode the `hidden` attribute.

## [1.9.9.6] - 2026-12-14

The first steps of the human exploration plan (`docs/plans/HUMAN_EXPLORATION.md`): the telescopes that found the
map's worlds, and the places journeys to space begin.

### Added
- **Discovery telescopes (HX-1):** search TELESCOPES (or TESS, Gaia, CoRoT, CHEOPS, K2, Spitzer, WISE) for the ten
  telescopes in space that NASA's archive credits with planets: their confirmed planets, years and methods, their
  launch record (NASA NSSDCA, or GCAT where NSSDCA has none, said so on the card) and the map's worlds each found
  (Kepler: 2,741). A world's discovery credit has an "about this telescope" button
  (`scripts/knowledge/export_telescopes.py` -> `web/data/telescopes.js`).
- **Seven easter eggs (HX-4)**, each a scene with facts and a link to its source; drawn from known shapes, then
  checked against reference photos (NASA's image library; others looked at only, never stored). Spoilers in
  `docs/star-map/EASTER_EGGS.md`. Four new spacecraft sprites.
- **IF YOU COULD GO THERE** on planet profiles: gravity, the length of its year and your age there, temperature with
  its caveat, its star in its sky, how many Earths fit inside, when its light left; each line tagged KNOWN,
  ESTIMATE or LIMIT, worked out from NASA's values.
- **Human exploration data (not shown yet):** `scripts/knowledge/import_exploration.py` imports 492 craft from GCAT
  (J. McDowell, CC-BY), major debris events dated from NASA ODPO, and an image registry with licence rules, all
  gated by JSON schemas (`knowledge/exploration/`).

### Fixed
- NASA gives 97 Kepler planets' masses only as bounds; the map read them as measurements. The table now shows < or
  >, the profile says "at most", and no density or gravity is computed from a bound.

### Changed
- Colossus 3b (research): pre-registered, with its pilots, power table and runner; training waits on the review of
  19 label conflicts.

## [1.9.9.5] - 2026-12-13

More of what NASA makes public, each fact with its source (`docs/plans/OBSERVATORY_SOURCES.md`, OS-5 to OS-7), and
the Colossus 3a result.

### Added
- **Observed by, mission by mission (OS-6):** each world's card and profile list the missions that observed it, each
  only as its own record lists it: the Kepler quarters its pipeline searched (NASA's KOI table, 4,252 worlds), the
  TESS sectors, alert date and follow-up counts for every TOI on the map (ExoFOP-TESS, 106), and its star's Gaia DR3
  source and RUWE (4,720). Nothing is inferred (`scripts/knowledge/fetch_observations.py`).
- **Spacecraft mission records (OS-5):** each NASA craft the map draws shows its NSSDCA record: launch date, rocket,
  site, mass, funding agencies and the team by name, role and affiliation (never e-mail addresses); ESA-led craft
  point to their agency (`scripts/knowledge/fetch_craft_facts.py` -> `web/data/craft-facts.js`).
- **Profile links:** an open planet profile is in the address bar (`#Kepler-442?planet=Kepler-442%20b`), so it can
  be shared and reopened.
- **Microlensing data for the Nomad study (OS-7):** the archive's 296 microlensing planets with counts by facility
  and year (`knowledge/generated/microlensing.json`); bound planets only, as the file says. Not shown on the map.
- New sources: `nasa-nssdca`, `exofop-tess`, `gaia-dr3`. The monthly refresh runs the three new scripts.

### Changed
- **Colossus 3a tested and not adopted** (`docs/star-gazer/COLOSSUS_3A_RESULTS.md`): giants inconclusive (+1.6
  points, -5.1 to +5.7), non-inferiority passed (+0.03 points). Colossus 2 stays on the map as it is.

## [1.9.9.4] - 2026-12-13

"New Frontiers" (`docs/plans/OBSERVATORY_SOURCES.md`, OS-1 to OS-4, and the research plans of 12 December): from a
classifier to an observatory that credits who found each world and traces every fact to its source.

### Added
- **Planet profiles:** click a planet on the drawing, or its name in the table, and its profile opens over the
  system (`web/src/30c-planet.js`). It shows a large pixel picture that says what it is (pixel art from NASA's
  photographs for the Solar System; an impression from size and temperature, labelled "not a photograph", for other
  worlds; a ghost with a question mark for a candidate), what is measured with unknowns said so, what it is made of
  from rules on the numbers only (its density when the mass is measured, otherwise by size alone, citing Rogers 2015
  and Fulton et al. 2017), its names and the research dossier. BACK returns to the system and gives focus back; the
  arrows, and the arrow keys, step through that system's planets only; Escape closes.
- **Discovery credit (OS-1):** every confirmed world with a NASA record names its discovery facility, telescope,
  instrument, method and discovery paper, as NASA's per-paper table records them, with the date it was read
  (2,772 worlds; `scripts/knowledge/fetch_history.py`).
- **Naming credit (OS-2):** each world's names and who gave them: its KOI number (the Kepler team), its Kepler name
  (at confirmation), its TOI number (the TESS team) and its star's KIC number (Brown et al. 2011). The IAU's
  NameExoWorlds list names none of the map's worlds.
- **Moons and their discoverers (OS-4):** each Solar System planet's profile lists its moons from NASA JPL's Solar
  System Dynamics, 461 in all, with the year each was found and who found it, and the larger ones' radius and
  density (`scripts/knowledge/fetch_moons.py` -> `web/data/moons.js`).
- **Snapshot fingerprints (OS-3):** the monthly refresh records, for each NASA table the map is built from, the date
  it was read, its rows, a SHA-256 of its content and which rows were added, removed or changed
  (`scripts/knowledge/fingerprint.py` -> `knowledge/snapshots/`).
- **Research plans and statistics:** the model registry (`docs/star-gazer/MODELS.md`: Star Gazer, Colossus,
  Kestrel, Nomad) with its statistical standard; the Colossus 3a pre-registration with an executable power analysis;
  the NASA/Star Gazer disagreement audit; the Kestrel feasibility audit, part 1; the Nomad feasibility protocol; the
  plans for Star Gazer's accuracy and for collecting what NASA makes public. README: What's next.

### Changed
- The monthly data refresh also fetches the moons, fingerprints every table it downloaded, opens an issue when it
  fails, and dispatches the tests on its own pull request; a weekly check warns when the data is older than 45
  days.
- Sources registered: Berger et al. 2020 (the Gaia catalogue), NASA JPL Solar System Dynamics and the IAU's
  planetary nomenclature, the last two trusted automatically for numbers and names (the owner's decision).

## [1.9.9.3] - 2026-12-06

"Observatory Depth" (`docs/plans/OBSERVATORY_DEPTH.md`, OD-001 to OD-009): what makes the map an observatory rather
than a copy of NASA's database.

### Added
- **Research dossiers on the world cards:** each world's significance and its reason, Star Gazer's notes,
  Colossus's review, the two models' debate, and similar worlds, each line with its sources and marked "not yet
  reviewed by a person" (`scripts/knowledge/export_knowledge_web.py` -> `web/data/knowledge/`, loaded with the
  system).
- **Research history from NASA's per-paper table:** a dated timeline (discovery, first Kepler candidate table,
  every study's measurements, Star Gazer's dated prediction) and measurement lines (how many studies, the range,
  the values NASA uses, where studies disagree beyond their error bars) for 2,773 planets
  (`scripts/knowledge/fetch_history.py`).
- **Related worlds:** a graph in each dossier of the closest worlds by size, orbit, warmth, mass and star, with
  Earth as an anchor (Earth Similarity Index); each node opens its world.
- **Tours and the daily expedition** (Galleria, TOURS): ten guided tours, each a stated rule over the map's data
  (`scripts/knowledge/export_tours.py`), and a daily route of 3 Earth analogs, 2 rare giants and 1 historic
  discovery, the same for everyone each UTC day. Four milestone achievements in a new TOURS chapter (Bootes in the
  night sky): FIRST TOUR, HISTORIC DISCOVERIES, EARTH ANALOG TOUR, TEN EXPEDITIONS.
- **The Research Journal** (Galleria, RESEARCH): each model's dated predictions and record on NASA's rulings, the
  explorer's record beside them, the 51 debates settled or waiting, and the journal's entries; every count the
  true one, zero included (`scripts/knowledge/export_journal.py`).

### Changed
- The monthly data refresh also fetches the research history and regenerates the dossiers, tours and journal.

## [1.9.9.2.7] - 2026-12-05

### Added
- **The observer's camp:** a new visitor's first screen is a night campsite drawn in the page (a fire, a camper
  van, a telescope under the stars), animated through the one animation loop and still with reduced motion. START
  EXPLORING tilts the camera up into the sky and fades onto the Kepler field; the quick tour follows. Returning
  explorers and shared links go straight to the map; `?landing` opens the camp any time
  (`docs/plans/LANDING_CAMPSITE.md`, LC-001 to LC-005).

### Changed
- On the landing, SIGN IN and CREATE ACCOUNT say that accounts are not open yet; the old preview forms are gone.

## [1.9.9.2.6] - 2026-12-01

### Changed
- **The North Star:** FIRST LIGHT (open your first star system) now holds Polaris in Ursa Minor, whatever its tier,
  so nearly every explorer's first star is the North Star. Its details add how to find it in the real sky, by the
  Big Dipper's pointer stars, Dubhe and Merak (`docs/plans/ACHIEVEMENTS_V2.md` 11.1). The other EXPLORER stars move
  down one place in brightness.

## [1.9.9.2.5] - 2026-11-30

The Legends sky (LS-001 to LS-005, `docs/plans/ACHIEVEMENTS_V2.md` section 11).

### Added
- **REAL SKY and LEGENDS** views in the NIGHT SKY tab. LEGENDS draws three original figures from achievement stars
  that also shine in their real chapters: Star Gazer (12 stars), Colossus, the hunter of giants (12), and the
  Explorer (11, shown once TRUE STAR GAZER is earned). A legend's lines appear once 3 of its stars are lit; no
  secret achievement is used.
- Star details name the legend a star belongs to; the CSV export gains a `legend` column.

### Changed
- TRUE STAR GAZER is visible from day 1 with its progress (systems opened out of all of them), and is no longer
  suggested as a next step.

## [1.9.9.2.4] - 2026-11-29

Achievement Sky Foundations (AS-001 to AS-005, `docs/plans/ACHIEVEMENTS_V2.md` sections 7 and 10).

### Added
- **The NIGHT SKY tab** in the Galleria: every achievement is a star in a real IAU constellation, one per group
  (Ursa Minor for EXPLORER, Cygnus for FAMOUS WORLDS, Lyra for STAR GAZER'S GUESSES, Pegasus for EASTER EGGS...),
  its brightest stars held by its hardest achievements; earned stars light up, a finished figure shows its lines.
  A whole-sky chart (Hammer projection) places every chapter where it really is. Unfound secrets look like any other
  star, so nothing is spoiled.
- **Star details:** each star of a chapter is a button (48-pixel target; arrow keys move between stars) opening a
  dialog with the achievement, its real star, tier, date or progress, next and related stars and worlds; Escape
  closes it and focus returns to the star.
- **EXPORT CSV:** the visible achievements with chapter, constellation, star, tier, status, date and progress.
- `scripts/starmap/make_constellations.py` builds `web/data/sky.js` (30 KB, loaded when the tab opens) from
  d3-celestial (Olaf Frohn, BSD 3-Clause; credited in the footer and SOURCES.md).

## [1.9.9.2.3] - 2026-11-29

Universe Navigation, phase 1 (`docs/plans/UNIVERSE_SECTORS.md` section 8).

### Changed
- The UNIVERSE view's titles read **SCALE n / 6** instead of SECTOR: the screens are layers of scale, not
  neighbouring regions.
- Each scale has a purpose line, marked **EXPLORE** (Kepler's field, the clickable map) or **ATLAS** (the
  other five), saying what the screen is for.
- TRUE STAR GAZER's unlock line is new.

### Added
- **The cosmic address:** a strip under the view (the Sun, the Orion Spur, the Milky Way, the Local Group,
  Laniakea, the observable universe) that lights the current scale; each step opens its scale.

## [1.9.9.2.2] - 2026-11-29

Explorer Intelligence, with Knowledge Foundations (milestone names, not version numbers: docs/plans/README.md).

### Added
- **Your pace** on the explorer profile (KF-014): active days over days since the first find, finds per active
  day, finds in the last 30 days, favourite group, stars seen per day; from the dated parts of the saved progress
  only, in the browser.
- **Achievement metadata** (KF-013, `web/src/48e-achievement-meta.js`): difficulty, category, related worlds,
  related achievements and next steps, never naming a secret one; SUGGESTED NEXT prefers the next step of an
  achievement already earned.
- **Knowledge Foundations** (`knowledge/`, `scripts/knowledge/`, not shown on the map yet): the knowledge schema
  with provenance, similar worlds, significance, Star Gazer's notes and Colossus's reviews for all 4,811 worlds, the
  Researcher Journal and debates, a run that validates and rolls back; the monthly knowledge report with each
  model's record, debates and significance changes; the scientific audit against NASA's table; the revision
  history; the World Coverage Dashboard.

## [1.9.9.2.1] - 2026-11-28

### Added
- Captain's Log milestones: the 10th, 50th and 100th call, each dated by the call itself. Milestones for star
  systems seen wait for a saved date (the saves keep none for them).

## [1.9.9.2] - 2026-11-28

The Explorer Update (milestone names, not version numbers: docs/plans/README.md).

### Added
- **The Captain's Log** is live (the LOG tab; it was a preview behind `?log`), and the profile links to it.
- **A favourite world:** a star button beside each planet in a system's table (one at a time; click again to clear),
  shown on the profile and the explorer card. Saved as `favoriteWorld`.
- **An explorer motto:** an optional line of up to 40 characters on the profile, printed on the explorer card; only
  the letters the card can draw are accepted. Saved as `motto`.
- The account database (local only) accepts the two new fields and checks them
  (`20261128020000_explorer_identity.sql`; pgTAP 55 tests).

## [1.9.9.1.4] - 2026-11-28

### Added
- **The explorer card** (star card 2, docs/plans/EXPLORER_JOURNEY.md D): `explorerCard()` in `49d-connect.js` draws a
  320 x 180 card (was 240 x 135): the rank and its next stage, the count and percentage with a bar, the rarest and
  newest achievements, easter eggs, star systems seen, the prediction record, the start date, the badges and the
  showcase. The profile shows it; DOWNLOAD MY EXPLORER CARD saves it at 4x (`kepler-explorer-card-<date>.png`).

### Fixed
- The profile's badges and showcase trophies stacked in a column; they sit in a row.

## [1.9.9.1.3] - 2026-11-28

### Added
- **The explorer profile** (`web/src/49h-profile.js`, docs/plans/EXPLORER_JOURNEY.md D2): the rank in the header
  opens a PROFILE tab with the status first: the newest achievement, the rarest (by the game's own tiers), the
  closest achievement that isn't secret, the collection focus; systems opened, stars seen, calls right, exploring
  since; a bar for each group of achievements (unfound secrets only as "+ ?"); the badges and showcase.

### Changed
- The header shows the rank, the count and the percentage; the badges and showcase trophies moved to the profile
  (SHOW ON MY PROFILE in the trophy hologram).

## [1.9.9.1.2] - 2026-11-28

### Added
- **The Explorer Archive:** the backup file becomes one archive (`kepler-explorer-archive-<date>.json`) with a
  summary, the whole progress and the Captain's Log; older backup files still load, and saves carry a format number
  and the game version (newer files are refused, newer progress is never overwritten).
- **The prediction dashboard:** calls made, correct, wrong and waiting, the average wait for NASA's ruling, and how
  often the player agreed with Star Gazer and, on giants, with Colossus (new calls on giants record Colossus's view).
- **Transmissions:** the antenna's UPDATES read a structured list (category, sender, title, body, date, version).
- Previews, not linked from the page: the Captain's Log (`?log`) and landing page v2 (`?landing`).

### Changed
- The player-account database (local only, nothing online): a catalog of every achievement and easter-egg id, pilots
  renamed explorers, its 52 pgTAP tests run in CI; a threat model and go-online checklist
  (`docs/star-map/THREAT_MODEL.md`).
- The monthly data refresh's pull request carries a knowledge report of what NASA's new data changed;
  `knowledge/` holds the framework for reviewed knowledge about each world.

### Fixed
- Two timing-dependent browser tests.

## [1.9.9.1.1] - 2026-10-21

### Changed
- **The Earth in Lunokhod 1's sky** is drawn from NASA's Blue Marble map (as in the ISS view), graded to NASA's
  photos of the Earth from the Moon (LRO's Earthrise of 2015, Apollo 16 and 17): deep navy oceans, bluish-white
  clouds, muted tan land, a black night side with a crisp terminator and a thin blue sunlit edge. Its phase follows
  the lunar day (half lit by day, nearly full through the lunar night, when its earthshine tints the ground). The
  three photos join the Lunokhod card as references. The old scene frame is archived; the before/after drafts are in
  `pixel-art/concepts/draft_lunokhod_earth*.png`.

### Fixed
- Development tools: uv 0.11.15 -> 0.13.5 (Dependabot alert 4: its bundled certificate store trusted a compromised
  root). Only uv's entry in `requirements-dev.lock` changed; no other pin moved.

## [1.9.9.1] - 2026-10-18

### Added
- **Colossus beside Star Gazer, labelled EXPERIMENTAL** (docs/plans/HIGHLIGHTS.md, decision 2): giant candidates' case
  files get a SCORES FROM switch (remembered), and the planet table follows it. Colossus 2 was tested as registered
  and not adopted; its scores come from `scripts/pipeline/colossus_score_candidates.py` (the registered recipe trained
  once on every labelled KOI, nothing measured or tuned; see docs/star-gazer/V4B_RESULTS.md) and reach the page as
  `cg` on 289 giant candidates. The map's colours, the next-planets list and the predictions game keep Star Gazer.
- "star gazer" and "colossus" open each model's page, with its registered numbers; new achievements **MEET STAR
  GAZER** and **THE EXPERIMENT** (81 in all).

## [1.9.9] - 2026-10-18

### Added
- **The Moon's rovers** (38 easter eggs): "lunokhod" / "luna 17" opens Lunokhod 1 (USSR, 1970) rolling off Luna 17 on
  Mare Imbrium under a half-lit Earth and shutting its solar lid for the lunar night; "yutu 2" / "jade rabbit 2" opens
  Yutu-2 (China, 2019) beside Chang'e 4 in Von Karman crater on the far side, napping through the night while the
  Queqiao relay passes overhead (`web/src/47h-moon.js`). Sprites, Galleria cards with NASA's Lunar Reconnaissance
  Orbiter photos (PIA12967; the LRO view of Chang'e 4 and Yutu-2), fun facts. New achievements **LUNAR DRIVERS** (both)
  and **ROVER ROSTER** (all eight rovers).
- **Meteors, both ways** (docs/plans/SKY_EVENTS_DRAFTS.md): in the ISS view, a meteor burns through the green airglow
  over the Earth's night side every 20 to 45 seconds; click it to catch it (**SHOOTING STAR**, **METEOR CATCHER** at
  ten). The ISS view now shows the night side. The page background's blue shooting star every nine seconds becomes a
  real-looking meteor about every half minute (green-white head, cooling trail, fading green train); the old one is
  archived.

### Fixed
- Systems Kepler found outside the KOI list that NASA files under KIC or 2MASS numbers now use their Kepler names
  (2MASS J19383260+4603591 is Kepler-451; also Kepler-1707, -1648, -1970, -429, -1706, -70 and Kepler-1660 AB), keep
  all their planets (Kepler-451 c and d, found in 2022), and explain hot subdwarf stars and planets found by eclipse
  timing. The old names still work in searches, links and saved progress (`aliases` in `data/systems.js`).

## [1.9.8] - 2026-10-18

### Added
- **Zhurong** (36 easter eggs), China's Mars rover from the Tianwen-1 mission: "zhurong" or "tianwen" opens Utopia
  Planitia with the lander, the rover rolling off, the small camera it set down for a selfie, and its sleep since May
  2022; sprite, Galleria card with NASA's orbital photo (PIA24914), fun facts. It also rolls by behind the Martian farm
  once found. Rover pages can now carry their own link label.

## [1.9.7] - 2026-10-18

### Fixed
- The next-planets list could be replaced by a system still loading when it arrived (the same race fixed for NO
  SIGNAL and the Solar System in 1.9.2); a bug sweep found no other page with it, and no listeners added twice.

## [1.9.6] - 2026-10-18

### Changed
- **Smoother astronaut spin** (a player's idea): the spin steps through 24 frames turned once in advance, each sampled
  pixel by pixel, instead of rotating the picture on every frame, so the edges stay crisp instead of shimmering, and
  drawing it costs only an image copy.

## [1.9.5] - 2026-10-18

### Changed
- **Haumea redrawn** after NASA's Eyes on the Solar System (a player's reference): a mottled grey-tan surface with
  its real dark red spot turning into view, and its moons Hiʻiaka (larger, farther) and Namaka on orbits tilted
  differently, as they really are. Dwarf-planet moons can now have tilted orbits. The old drawing is archived.

## [1.9.4] - 2026-10-18

### Added
- **Tau Ceti and a nod to Project Hail Mary** (35 easter eggs; a player request): "tau ceti" opens the real Sun-like
  star 11.9 light-years away with its four planet candidates (Feng et al. 2017, dashed as unconfirmed) and its dust
  disk. The ship Hail Mary hides as a glint by candidate e until "hail mary" finds it; the story's planet Adrian is
  fiction, and the card says so.

### Fixed
- Ten systems whose catalog numbers put a planet's orbit inside the star (the listed star size disagrees with its
  surface gravity, e.g. KOI-2093) now say so under the planet table instead of looking like a drawing bug.

## [1.9.3] - 2026-10-18

### Added
- **The Hubble Space Telescope** (34 easter eggs; a player report): "hubble", "hst" or "hubble (space) telescope"
  opens a pixel Earth with Hubble on its orbit, like the ISS (the two Earth-orbit exceptions), with its sprite, a
  Galleria card with NASA's 2002 photo, and fun facts.

### Fixed
- Clearer wording for a fun fact on the Martian card ("advised" read like "advertised").

## [1.9.2] - 2026-10-18

### Fixed
- A system still loading could overwrite NO SIGNAL or the Solar System when it arrived (both now cancel it). This
  was the cause of an occasional CI failure.

### Added (docs)
- `docs/HANDOFF.md` (where things stand), `docs/plans/COMMIT_IDENTITY.md` (signed commits and rulesets, for later),
  `docs/plans/LOOP_BACKLOG.md`; the README and docs index are up to date.

## [1.9.1] - 2026-10-18

### Added
- **An UPDATES tab in the antenna's transmission:** every version, newest first, in plain words (new features and
  fixes), next to the MESSAGE tab; WHAT'S NEW links to it. The history lives in `web/src/00-version.js` (`HISTORY`),
  which now also holds the version. Versions count up one step in the last number (1.9.1, 1.9.2...).

### Fixed
- The search box drops emojis as they are typed or pasted, and searches ignore them.

## [1.9.0] - 2026-10-18

### Added
- **Spirit and Opportunity** (33 easter eggs), NASA's twin Mars Exploration Rovers, each with its own scene: Spirit
  in Gusev Crater below Husband Hill, driving backwards on its stuck wheel (which scrapes up bright silica) while a
  dust devil wanders past; Opportunity ("oppy") on Meridiani Planum among hematite "blueberries", its dusty solar
  panels swept clean by a gust of wind. Sprites, Galleria cards with NASA photos, fun facts. All found rovers now
  roll by behind the Martian farm.
- The planner lists every rover on another world (Moon, Mars, asteroids) for the spacecraft close-ups.

## [1.8.0] - 2026-10-18

### Added
- **Found dwarf planets join the Solar System:** Ceres (in the asteroid belt), Haumea, Makemake and Eris appear on
  the drawing and in the planet table, on their real orbits, once each is found; a note says how many are still
  hidden. Pluto was already there.
- **A second loading screen:** an astronomer at a telescope on a hill, with stars glimmering far off and the odd
  shooting star. Each visit picks it or the Delta II rocket at random (`web/loading.js`); the words change with it.

## [1.7.0] - 2026-10-18

### Added
- **Sojourner, the first rover on Mars** (31 easter eggs): searching "sojourner" or "pathfinder" opens Ares Vallis in
  1997, with Twin Peaks on the horizon, the Pathfinder lander with its petals open and its airbags, and Sojourner
  rolling down the ramp to the rock Yogi to measure it (83 sols, as it really worked). Its own sprite, Galleria card,
  fun facts and NASA's Pathfinder photo.
- **Pathfinder outside the Hab** on the Martian farm, with Sojourner beside it, as in The Martian, where the stranded
  astronaut digs it up to talk to Earth.

## [1.6.0] - 2026-10-18

### Changed
- **New spacecraft and rover pixel art:** all 21 sprites redrawn larger (up to 35 x 17) and shaded, each with its
  signature: Webb's 18 gold hexagons and its secondary mirror, Juno's three solar arms seen from above, Lucy's two
  round arrays, Psyche's blue thruster glow, Mars Express's radar antennas, the TAGSAM arm on OSIRIS-APEX, the
  rovers' rocker-bogie wheels and finned power units, and more. The first set is kept in `pixel-art/archive/`.

### Fixed
- `export_pixel_art.py` stopped working after v1.0.0 (the page now loads `starmap.js?v=...`); it matches again.

## [1.5.0] - 2026-10-18

### Added
- **Fun facts in the Galleria:** every found easter egg's card now lists three fun facts and WHY IT'S HERE, what
  inspired hiding it in the game (`web/src/48c-egg-facts.js`). Hidden until the egg is found, so nothing is spoiled.

## [1.4.0] - 2026-10-18

### Added
- **The Mars rovers at work**, animated like the Martian farm: searching "curiosity" shows Curiosity climbing past
  Mount Sharp in Gale Crater, stopping to drill and look around; "perseverance" (or "percy") shows Perseverance by the
  old river delta in Jezero Crater, leaving sample tubes while Ingenuity takes off, flies and lands. Each scene has
  the real rover's facts and NASA's mission page. "mars rovers" still shows where everything is.
- Rovers you have found roll by far off behind the Martian farm.

## [1.3.1] - 2026-10-18

### Changed
- The Solar System's Galleria photo is now NASA/JPL's montage of the Sun and all eight planets (it was the Pale
  Blue Dot, where the Solar System is hard to see).
- Martian Man's main picture is NASA's art of the first humans on Mars, habitats and all; the crops photo joins the
  reference strip, and a link points to the film's own page (film stills belong to the studio, so they aren't copied).

## [1.3.0] - 2026-10-18

### Added
- **Card arrows in the Galleria:** an open easter-egg card has ◀ ▶ on its edges (they stay in view while you
  scroll), and the left and right arrow keys do the same, stepping through every card and wrapping round, so you
  no longer need BACK between cards. The card's number shows at the top (CARD 13 / 30).

## [1.2.1] - 2026-10-18

### Fixed
- The astronaut's wardrobe: the outfit buttons are small pixel chips again (they used the page's big button style),
  and the count no longer reads "0 of 15" when the dwarf king's crown is owned: it says the crown is a special extra.

## [1.2.0] - 2026-10-18

### Changed
- **Voyager 1 and Voyager 2 are two easter eggs** (30 in all), each with its own clue and story. Searching plain
  "voyager" shows both on the map but finds neither, and a pop-up asks which one. ROAD TO INTERSTELLAR now needs
  both Voyagers and New Horizons. Progress keeps a found "Voyager" as Voyager 1.
- **The unlock fanfare is on by default**; the switch in Settings turns it off, and that choice is remembered.

### Fixed
- The fanfare sometimes stayed silent: browsers keep audio asleep until a click or key press, so an achievement
  earned without one (a timer, a passing comet) was lost. Audio now wakes on the first click or key, and a fanfare
  that arrives while it sleeps waits for it.

## [1.1.0] - 2026-10-18

### Added
- **Sky watch:** every 3 to 6 minutes of use, a comet (a bright head with a curved dust tail and a faint ion tail,
  both pointing away from the Sun) or a tumbling asteroid crosses the Kepler map, and something rarer now and then.
  Click one to catch it: six new achievements (75 in all) in a SKY WATCH constellation, with the SHOOTING STAR badge.
  Off with reduced motion or the animation off; half as often in battery-saver mode.

### Fixed
- A browser test that could fail by chance (the astronaut's wardrobe cooldown); dependency minimums raised past
  known security fixes.

## [1.0.0] - 2026-10-18

The first full release, gathering everything built since the star map went online on 12 October 2026.

### Added
- **The map:** every Kepler star with confirmed planets or candidates (3,600+), zoom and pan, type-ahead search,
  highlights (habitable zone, two suns and more), a side view from Earth (DEPTH), Kepler's camera chips (CCDS),
  real sky photos, shareable view links, and a colour-blind-safe palette.
- **The systems:** planets orbiting in pixel art, KEPLER'S VIEW (edge-on transits), TRUE SCALE, star types, flaring
  red dwarfs, case files for candidates, "next planets", and Star Gazer's predictions beside NASA's rulings.
- **Easter eggs:** our Solar System, Kepler itself, the ISS, the spacecraft beyond Earth orbit (hidden as flashing
  lights until named), the five dwarf planets, and a few secrets.
- **The Galleria:** a collecting game with pixel art beside NASA photos, 69 achievements in constellations,
  trophies by difficulty, badges, your star in the header (stardust to black hole), predictions you can make
  before NASA rules, a daily mystery star, and progress you can back up and restore.
- **The UNIVERSE view:** a zoom-out ladder from Kepler's field to the observable universe, with something lost in it.
- **The page:** a pixel night-sky background (with a pause button), a Delta II loading screen, link previews, a
  first-visit tour, and an antenna on the left edge with a note from the maker (it also announces new versions).
- **Version updates:** this changelog, a version in the footer, and fresh files after each release.

### Changed
- Search counts hyphens, underscores and dots as spaces, knows common nicknames, and says SO CLOSE when nearly right.
- The licence is PolyForm Noncommercial 1.0.0, with Terms of Use v1.1.

### Fixed
- Phones: the toolbar no longer runs off screen; Galleria photos are no longer cropped or soft.
- Easter eggs searched again open their view without an extra pop-up; the UNSEEN highlight updates as you explore.
- Animation trails after the tab was in the background; a timing race in Settings; stacked animation loops.

[1.9.9.9.9.9]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.9
[1.9.9.9.9.8]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.8
[1.9.9.9.9.7.2]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.7.2
[1.9.9.9.9.7.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.7.1
[1.9.9.9.9.7]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.7
[1.9.9.9.9.6]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.6
[1.9.9.9.9.5]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.5
[1.9.9.9.9.4]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.4
[1.9.9.9.9.3]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.3
[1.9.9.9.9.2]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.2
[1.9.9.9.9.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9.1
[1.9.9.9.9]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.9
[1.9.9.9.8]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.8
[1.9.9.9.7]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.7
[1.9.9.9.6]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.6
[1.9.9.9.5]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.5
[1.9.9.9.4]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.4
[1.9.9.9.3]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.3
[1.9.9.9.2.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.2.1
[1.9.9.9.2]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.2
[1.9.9.9.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9.1
[1.9.9.9]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.9
[1.9.9.8]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.8
[1.9.9.7]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.7
[1.9.9.6.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.6.1
[1.9.9.6]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.6
[1.9.9.5]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.5
[1.9.9.4]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.4
[1.9.9.3]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.3
[1.9.9.2.7]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2.7
[1.9.9.2.6]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2.6
[1.9.9.2.5]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2.5
[1.9.9.2.4]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2.4
[1.9.9.2.3]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2.3
[1.9.9.2.2]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2.2
[1.9.9.2.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2.1
[1.9.9.2]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.2
[1.9.9.1.4]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.1.4
[1.9.9.1.3]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.1.3
[1.9.9.1.2]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.1.2
[1.9.9.1.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.1.1
[1.9.9.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9.1
[1.9.9]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.9
[1.9.8]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.8
[1.9.7]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.7
[1.9.6]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.6
[1.9.5]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.5
[1.9.4]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.4
[1.9.3]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.3
[1.9.2]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.2
[1.9.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.1
[1.9.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.9.0
[1.8.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.8.0
[1.7.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.7.0
[1.6.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.6.0
[1.5.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.5.0
[1.4.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.4.0
[1.3.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.3.1
[1.3.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.3.0
[1.2.1]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.2.1
[1.2.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.2.0
[1.1.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.1.0
[1.0.0]: https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/releases/tag/v1.0.0
