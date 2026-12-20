# Plan: the Solar System Renaissance (SSR)

From the owner's notes of 15 December 2026 (three advisor write-ups pasted in chat): make the Solar System the
observatory's gold standard, the place everyone already knows (Earth, Mars, Jupiter, Saturn, Pluto, Europa, Titan,
Voyager), so that every world page later copies how it is done here. This plan keeps what is already built and adds
to it in layers, player-visible first, each layer gated by its tests and a data check before it ships.

**Status, 16 Dec 2026:** SSR-1 to SSR-5 and SSR-7 are built and released (1.9.9.9.7 to 1.9.9.9.9.5). SSR-6: the owner
picked Venus, Mars, Jupiter and Neptune (20 Dec 2026), now drawn from NASA's photos. SSR-8 is for later.

## What the map already has (audit, 15 Dec 2026)

- **Planets:** the eight and Pluto in the home view (`web/src/40-home.js` `SOLAR`), NASA Planetary Fact Sheet values,
  hand-made pixel art (`SOLAR_ART`; Earth from NASA's Blue Marble), and the shared planet profile (`30c-planet.js`):
  WHAT IS MEASURED, WHAT IT IS MADE OF, IF YOU COULD GO THERE (gravity as a backpack, your age in its years).
- **Dwarf planets:** Ceres, Haumea, Makemake and Eris are easter eggs that join the drawing once found (`47b-dwarfs.js`).
- **Moons:** every moon in JPL's table with discoverer, year, radius and density, for Earth to Neptune and Pluto
  (`data/moons.js`, `scripts/knowledge/fetch_moons.py`); shown as lists in each profile.
- **Craft:** EXPLORERS (`47l-explorers.js`, `data/explorers.js`): every craft beyond Earth orbit and the worlds it
  reached, in order, with dates; NSSDCA records; the SPACECRAFT map from JPL Horizons; Mars and Moon rovers drawn.

## What the news says (checked 15 Dec 2026)

- **A second Kuiper Belt:** in 2024 the New Horizons team reported raised dust readings and a group of very distant
  objects near 80 AU (Subaru Telescope). They point to either a second belt or a larger one; the team calls it
  tentative. Shown as such, never as fact.
- **2017 OF201:** a dwarf planet candidate announced in May 2025 (Cheng et al., ApJ Letters), about 700 km across
  (500 to 900 km, albedo assumed), on an orbit of about 25,000 years. A candidate: the IAU still lists five dwarf
  planets (Ceres, Pluto, Haumea, Makemake, Eris).

## Rules (from the advisor notes, adjusted to the project's)

- Every value carries its source, URL and retrieval date; a value with no source is not imported (the import fails).
- Tier 1 sources: NASA (fact sheets, science.nasa.gov), JPL (Horizons, SSD), NSSDCA, IAU. Then ESA, JAXA, ISRO, CNSA
  for their own missions. Wikipedia only as a pointer to the source it cites.
- Wording separates what is **known** (measured), **likely** (the evidence points there) and **possible** (models or
  candidates): "scientists think", "based on current evidence", never "this is what it looks like".
- Pixel models are data first: drawn from NASA colour maps and mosaics, with the reference kept in
  `pixel-art/references/`, and the old art archived before any redraw.
- **Not adopted:** mission patches and agency logos (never copied, the project's image rule); emojis in the page
  (the pixel font has none; plain words instead).
- Secrets stay secret: a dwarf planet that is an easter egg keeps its name hidden until found (decision SSR-D1).

## Layers

| ID | Layer | What the player sees | Gate |
|---|---|---|---|
| SSR-1 | **Solar System data file** | nothing new yet: `knowledge/solar-system/` with one sourced record per planet, dwarf planet and major moon (schema with value, unit, source, URL, date), generated from NASA fact sheets and JPL; validated, no value without a source | schema tests; every value traced to a URL |
| SSR-2 | **Major moons as worlds** | click a moon in a planet's profile: its own profile (discovery and discoverer, measurements, what it is made of, notable features, missions, sources), same layout as planets; the major moons drawn as pixel worlds | values match JPL to rounding; a person spot-checks 10 |
| SSR-3 | **Mission history on every world** | each Solar System profile lists the craft that flew by, orbited, landed or drove there, in order, with dates, linking to EXPLORERS and the SPACECRAFT map; a short timeline (discovery, firsts, visits) | joins on GCAT ids only (the HX-2 rule); no name-only matches. **Built 16 Dec 2026** (`30g-flight-log.js`): see below |
| SSR-4 | **Environment explanations** | IF YOU COULD GO THERE for moons and dwarf planets too: can you stand on it, weight, a year, temperature, sky, each tagged KNOWN, LIKELY or POSSIBLE | every line from a sourced value or a stated rule. **Built 16 Dec 2026** (`30h-moon-visit.js`): see below |
| SSR-5 | **The outer Solar System** | the Kuiper Belt, scattered disk and detached objects as regions in the home view and UNIVERSE; the tentative second belt and 2017 OF201 marked as tentative and candidate; the other dwarf planets' moons (Dysnomia, Hi'iaka, Namaka, MK2) | sources dated; candidate wording tested. **Built 16 Dec 2026** (`47n-outer.js`): see below |
| SSR-6 | **Pixel models, data first** | redrawn planets and new moon art from NASA colour maps (Europa's cracks, Io's volcanoes, Titan's haze, Enceladus, Triton, Ganymede, Callisto); old art archived | side-by-side drafts for the owner first |
| SSR-7 | **Knowledge links** | each world links to what orbits it, what visited it and what is going next (Europa: Jupiter, Voyager, Galileo, Juno, Europa Clipper) | links come from SSR-1 and SSR-3 data only. **Built 16 Dec 2026** (`30i-links.js`): see below |
| SSR-8 | **Smaller bodies** (later) | minor moons, named asteroids and comets visited by craft (Vesta, Bennu, Ryugu, 67P, Arrokoth) | after SSR-1 to 7 |

Suggested order: SSR-1 and SSR-2 together (the moons are the biggest gap), then SSR-3, SSR-4, SSR-5, the drafts of
SSR-6, then SSR-7. One release per layer.

### SSR-2 in batches, one planet's family at a time (the owner's choice, 15 Dec 2026)

So nothing lands all at once, the moon pages come one system per release. Each batch brings that family's pages
(measurements, discovery, what it is made of, notable features with their sources), its pixel art drafts (shown to
the owner first, SSR-6's rule), and the achievement that batch completes. The page template is built with the first.

| Batch | System | Moons | Achievement it completes | Why this order |
|---|---|---|---|---|
| SSR-2a | Earth | the Moon | WHERE PEOPLE WALKED | one moon: builds and proves the page template (built 15 Dec 2026; its art, from NASA's LRO photo, waits for the owner: `pixel-art/concepts/draft_moon.png`) |
| SSR-2b | Jupiter | Io, Europa, Ganymede, Callisto | GALILEAN MOONS (as eggs, SSR-D4) | the best-known family; Galileo found them in 1610 (built 15 Dec 2026; art from Galileo's photos waits for the owner: `pixel-art/concepts/draft_{io,europa,ganymede,callisto}.png`) |
| SSR-2c | Saturn | Mimas, Enceladus, Tethys, Dione, Rhea, Titan, Iapetus | HIDDEN OCEANS (Europa, Ganymede, Enceladus, Titan); SATURN'S SEVEN (as eggs, SSR-D4) | the largest family; Cassini-Huygens (built 15 Dec 2026; art from Cassini's photos waits for the owner) |
| SSR-2d | Uranus | Miranda, Ariel, Umbriel, Titania, Oberon | URANUS'S FIVE (as eggs, SSR-D4) | all five seen up close only by Voyager 2 (built 16 Dec 2026; art from Voyager 2's photos waits for the owner; Ariel's from the four-frame mosaic ARC-1986-A86-7036, its night half plain ground) |
| SSR-2e | Neptune and Pluto | Triton, Charon | ROUND MOONS (all 19 pages opened) | the last two; Voyager 2 and New Horizons (built 16 Dec 2026; Charon opens from Pluto's profile; art waits for the owner) |

The moon pages a player has opened are kept in `progress.moons`, on the device only for now (like the tours): add
`moons` (with `tours` and `expeditions`) to the account database's `progress_keys` before accounts go online.

Each batch's notable features come from NASA's page for that moon (science.nasa.gov), checked against the page the
same way SSR-1 checks its curated lines.

Where those pages are (checked 15 Dec 2026): most moons have a facts page,
`https://science.nasa.gov/<planet>/moons/<moon>/facts/` (Jupiter's: `.../jupiter/jupiter-moons/<moon>/facts/`); the
Moon's is `https://science.nasa.gov/moon/facts/`, with sections on size, orbit, formation, structure, surface,
water, atmosphere and magnetic field. Europa's is `.../europa/europa-facts/`; Enceladus and Triton have only their
overview page (`.../saturn/moons/enceladus/`, `.../neptune/moons/triton/`). Check each address again when its batch
starts.

### SSR-3 as built (16 Dec 2026)

Each Solar System world's profile (the planets, Pluto, and a dwarf planet once found) and each round moon's page has
a FLIGHT LOG: a short timeline (the first craft to get there, the latest to arrive) and every craft in the order they
got there, with the date, how its trip there ended in GCAT's own words ("Deorbited at end of mission", "Lunar
lander, missed Moon": never called a landing), and the landers it carried down. ON THE MAP opens a craft the
SPACECRAFT map draws (and earns FLIGHT LOG); a link opens EXPLORERS on that world. A craft that is still a hidden egg
stays ???.

- Data: only the EXPLORERS records (`web/data/explorers.js`, GCAT joined on GCAT ids); the world is GCAT's own
  destination for the craft. `export_explorers.py` now keeps GCAT's note on how a craft ended (`l[3]`, and a
  carried craft's third item).
- GCAT records the craft at the planet, not at each moon: the Moon and Titan (Huygens) have logs of their own; the
  other moons point to their planet's log. Earth has none (GCAT's Earth visits are flybys on the way elsewhere).
- GCAT does not say whether a craft flew by or orbited, so the log says "got there" for both; the discovery line of
  the planned timeline stays with the profile's own measurements.

### SSR-4 as built (16 Dec 2026)

Every round moon's page has IF YOU COULD GO THERE, the twin of the planets' (`worldVisit`): gravity as a backpack
and a jump, the speed that escapes it (NASA's value, else the square root of 2GM/r from its mass and radius), its
planet's width in its sky against the full Moon from Earth (both worked out from the data), the Sun's size, light and
light-travel time, and a year with its planet. The Moon adds its measured temperature and that it has almost no air.
All lines are arithmetic on measured values, so all are KNOWN; no LIKELY or POSSIBLE line was needed. Left out on
purpose: temperature and air for the other moons (the data has no values for them yet; Titan's air waits for one).
The dwarf planets already had IF YOU COULD GO THERE through the planet profile (`SOLAR_DWARFS`, 40-home.js).

### SSR-6 drafts (16 Dec 2026, waiting for the owner)

The moons in the row above already have art from NASA's photos (SSR-2). The planets are still drawn by code, so
`scripts/starmap/draft_planet_art.py` draws Mercury, Venus, Mars, Jupiter, Uranus, Neptune, Pluto and Ceres from
their photos with the moons' method (`make_moon_art.py`; Jupiter's shadowed side continues its bands row by row) and
writes only `pixel-art/concepts/draft_planet_<name>.png`. Saturn is left out (its rings and Titan cross the globe in
the photo); Earth already comes from the Blue Marble map. Nothing on the map changes until the owner picks; the drawn
planets are archived first if they are replaced.

**The owner's pick (20 Dec 2026):** Venus, Mars, Jupiter and Neptune. `draft_planet_art.py` writes their grids to
`web/src/30j-planet-art.js` (`PICKED`), and `SOLAR_ART` samples them like the moons'; a photo shows one face, so they
no longer turn. Their drawn art is in `pixel-art/archive/solar-system/`. Mercury, Uranus, Pluto and Ceres keep their
drawn art.

**Later (owner, 20 Dec 2026):** make these planets turn again without losing the photo art. A photo shows one
face; turning needs a map of the whole surface per planet, wrapped on the globe as Earth's Blue Marble is
(`earthSurface` in `40-home.js`). Not a release blocker; to look into which NASA global maps exist for each.

### SSR-7 as built (16 Dec 2026)

What orbits a world was already its moon list, and what visited it its FLIGHT LOG (SSR-3). SSR-7 adds the rest:
- ON THE WAY under the flight log: the craft still travelling there, which GCAT cannot list (it records arrivals that
  happened). `NEXT_MISSIONS` in `build_solar_system.py`: Europa Clipper (Jupiter, Europa; April 2030) quoted from
  NASA's mission page, JUICE (Jupiter, Ganymede; July 2031) from ESA's factsheet, and Dragonfly (Saturn, Titan; late
  2034) as a plain line whose date labels ("Launch NET July 2028", "Arrival Late 2034") the build checks on NASA's
  page. Europa Clipper and JUICE are easter eggs: ??? with only the arrival month until found.
- On a round moon's page, its planet's other round moons, each opening in the same window.
- Left out: missions without a page that states a date (BepiColombo's arrival falls about now, so it waits for GCAT).

### SSR-5 as built (16 Dec 2026)

Search OUTER SOLAR SYSTEM, KUIPER BELT, SCATTERED DISK, DETACHED OBJECTS, SEDNA or 2017 OF201, or press THE OUTER
SOLAR SYSTEM on the Solar System's page: a page with the three regions, each in NASA's words from its Kuiper Belt
facts page (checked word for word by `build_solar_system.py`), and a drawing on a scale that shrinks with distance
(20 to 2,000 AU): Neptune, the main belt (30 to 50 AU), the scattered disk (to nearly 1,000 AU), Sedna's path (76 to
about 1,200 AU), and dashed, the two finds still being checked. Opening all three regions earns EDGE OF THE SUN.

- STILL BEING CHECKED: the possible second belt beyond about 70 AU (TENTATIVE; Fraser et al., New Horizons Subaru
  TNO survey, submitted 30 Jul 2024, Planetary Science Journal 2024) and 2017 OF201 (CANDIDATE; Cheng, Li and Yang,
  submitted 21 May 2025, The Astrophysical Journal Letters 2026), each quoted from its abstract; the dates are
  checked on the study's page.
- The other dwarf planets' moons (Dysnomia; Namaka and Hi'iaka; MK 2) from NASA's page for each, on a found dwarf
  planet's profile (JPL's satellite tables list only the planets' and Pluto's).
- Eris, an easter egg, shows as ??? in NASA's scattered-disk line until found (SSR-D1).
- UNIVERSE (16 Dec 2026): a new first ATLAS scale, THE SOLAR SYSTEM (`drawSolarScale`, 56-universe.js): the planets'
  orbits, the Kuiper Belt, the scattered disk and Sedna's path from above on a log scale (1 to 2,000 AU); the address
  strip gains NEAREST STARS. COSMIC ZOOM now asks for all seven scales (earned badges stay). The home drawing keeps its
  Kuiper Belt dots.

## Decisions (answered by the owner, 15 Dec 2026)

- **SSR-D1, dwarf planets:** keep the four easter-egg dwarf planets hidden until found; the census says "five
  recognised dwarf planets" and shows only the ones found.
- **SSR-D2, moon pages:** the 19 moons large enough to be round: the Moon; Io, Europa, Ganymede, Callisto; Mimas,
  Enceladus, Tethys, Dione, Rhea, Titan, Iapetus; Miranda, Ariel, Umbriel, Titania, Oberon; Triton; Charon.
- **SSR-D3, achievements:** plan them now (the draft below, for the owner to approve).
- **SSR-D4, moons as easter eggs:** every round moon with a page is also a hidden egg: searching its name opens
  its page, and the name stays hidden in the Galleria until found (`47m-moon-eggs.js`). One reward per planet
  family, in the SOLAR SYSTEM chapter: GALILEAN MOONS (Jupiter's four) and SATURN'S SEVEN, built 15 Dec 2026;
  Uranus's five get theirs with SSR-2d, and ROUND MOONS covers all 19 at the end. A batch's moons join
  `MOON_EGGS` with their pages.

## Achievements (approved by the owner, 15 Dec 2026, as drafted)

A new chapter, **SOLAR SYSTEM**, drawn in the night sky as **Gemini**: William Herschel discovered Uranus there in
1781 and Clyde Tombaugh found Pluto there in 1930. Its badge: **THE ORRERY**. None is secret; each points at
something the milestone builds, and ships only with it. New ids go into `SHIPPED_IDS` and the account catalog.

| id | Title | How | Tier | Ships with |
|---|---|---|---|---|
| `where-people-walked` | WHERE PEOPLE WALKED | Open the Moon's profile: the only other world people have walked on. | common | SSR-2 |
| `hidden-oceans` | HIDDEN OCEANS | Open Europa, Enceladus, Ganymede and Titan, the moons NASA says have or likely have oceans under their surfaces. | rare | SSR-2 |
| `round-moons` | ROUND MOONS | Open the profiles of all 19 round moons. | epic | SSR-2 |
| `flight-log` | FLIGHT LOG | From a world's mission history, open a craft on the SPACECRAFT map. | common | SSR-3 |
| `edge-of-the-sun` | EDGE OF THE SUN | Open the outer Solar System: the Kuiper Belt, the scattered disk and the detached objects. | rare | SSR-5 |

The ocean list follows NASA's own pages at build time (Callisto is sometimes included as possible: it joins only
if NASA lists it).
