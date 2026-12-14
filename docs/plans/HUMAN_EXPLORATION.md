# The human exploration layer: spacecraft, agencies, launch sites and debris

Plan, 13 December 2026. The owner asked whether the map should collect every spacecraft and satellite: NASA's,
the Soviet Union's and Russia's, China's, the other countries', and SpaceX's. They asked whether that overlaps the
app's original goal, and which details work and which do not. They proposed easter eggs for space programmes: type
a country or a company and see its launch site through a window, with a building, a small vehicle carrying cargo or
crew, the suits it flies, and the craft it is best known for, with facts. An advisor's note proposed a phased scope,
a data model, images for each craft and a list of debris events. This plan takes those ideas, checks them against
the sources and their licences, and orders the work. Built so far (13 Dec): the import pipeline, the image rules and
the debris events, as data in `knowledge/exploration/`; nothing is on the page yet.

## The answer: it fits, if every craft answers one question

The map is about worlds and how people found them. A spacecraft belongs in it when it helps answer **"how do we
know what we know about this place?"** The map already works this way. It draws 21 craft from JPL Horizons
(`fetch_spacecraft.py`) and has NSSDCA records for 14 of them (OS-5). It shows each world's discovery telescope (OS-1)
and the missions that observed it later (OS-6). It already has the Mars and Moon rovers, Hubble, the ISS egg and
Tau Ceti's Hail Mary.

So the plan collects:

- **Discovery instruments**: the telescopes behind the map's worlds (Kepler, K2, TESS, CoRoT, Gaia, Spitzer, Hubble,
  JWST, CHEOPS, WISE; Roman and PLATO once launched).
- **Explorers of the Solar System**: every craft that flew past, orbited, landed on or brought back samples from
  another body, from any country. These are a few hundred craft, not tens of thousands.
- **Firsts and turning points**: the first satellite of each country, the first person in space, the first
  spacewalk, the first sample returns, the first commercial crew, the first reusable boosters.
- **Space programmes**: the agencies and the companies that launch, each with a short history.
- **A handful of debris events** that changed how people use orbit, as history, not as a tracker.

And leaves out, on purpose:

- **Every satellite.** About 40,000 objects are tracked in orbit, about 11,000 of them working satellites (ESA
  Space Environment Report 2025). Most are communications, navigation, Earth imaging or military craft. A list of
  them is a tracking service, a different product, and it would bury the few hundred craft that explored somewhere.
- **Every launch and every Starlink.** In 2025 alone there were about 324 orbital launch attempts, 165 of them by
  SpaceX's Falcon 9 and 92 by China (SpaceNews; BryceTech counts 325). The map shows records and firsts, not a log.
- **Live positions of Earth satellites and debris.** These need the US Space Force catalogue (Space-Track), whose
  user agreement limits passing the data on. They change by the minute, and a static site cannot keep up.
- **Military and classified craft**, beyond what an agency has published as history.

## Who flies: the space programmes

Countries that have put a satellite in orbit on their own rocket, with the first one. The map's table will be
generated from GCAT (below), not typed by hand; this list is the check it must pass:

| Country | First satellite on its own rocket | Year |
|---|---|---|
| Soviet Union (Russia today) | Sputnik 1 | 1957 |
| United States | Explorer 1 | 1958 |
| France | Asterix | 1965 |
| Japan | Ohsumi | 1970 |
| China | Dong Fang Hong 1 | 1970 |
| United Kingdom | Prospero | 1971 |
| India | Rohini | 1980 |
| Israel | Ofeq 1 | 1988 |
| Iran | Omid | 2009 |
| North Korea | Kwangmyongsong-3 Unit 2 | 2012 |
| South Korea | Nuri's second flight (its own rocket; Naro in 2013 used a Russian first stage) | 2022 |

ESA launches for its member states (Ariane, Vega). Counts of "launch states" differ (12 or 13 in recent lists)
because of how they treat Ukraine's rockets and Rocket Lab's launches from New Zealand. The generated table will
say which rule it follows.

The agencies with planetary and astronomy missions, the ones this layer centres on:

| Agency | Examples that fit the map |
|---|---|
| NASA (United States) | Voyager, Cassini, Juno, Kepler, TESS, JWST, the Mars rovers |
| Soviet and Russian programme (Roscosmos today) | Sputnik, Vostok, Luna 2 and 3, Lunokhod, Venera, Vega, Mir |
| ESA (Europe) | Gaia, CHEOPS, Rosetta, Huygens, Mars Express, JUICE, BepiColombo, PLATO |
| CNSA (China) | Chang'e 4 (first landing on the far side), Chang'e 5 and 6 (samples), Tianwen-1 and Zhurong, Tianwen-2, Tiangong |
| JAXA (Japan) | Hayabusa and Hayabusa2 (asteroid samples), Akatsuki, SLIM |
| ISRO (India) | Chandrayaan-1 to 3, Mars Orbiter Mission (Mangalyaan), Aditya-L1 |
| Others with missions beyond Earth orbit | UAE (Hope at Mars), Israel (Beresheet), South Korea (Danuri at the Moon), CSA (Canada's share of JWST and the robot arms) |
| Companies, for their firsts only | SpaceX (first landed orbital booster, Crew Dragon, Falcon Heavy, Starship tests); Rocket Lab (Electron, CAPSTONE to the Moon); Blue Origin; Intuitive Machines and Firefly (commercial Moon landers) |

SpaceX's Falcon Heavy test flight of 6 February 2018 put a Tesla Roadster, with a mannequin called "Starman", into
an orbit around the Sun that reaches just past Mars's orbit. JPL Horizons tracks it. The map can draw it with the
same code that draws Voyager: a real position, not an invented one.

## The sources, and what each one may be used for

| Source | What it gives | Licence or terms | Use |
|---|---|---|---|
| **NASA NSSDCA Master Catalog** | a record for most science craft of every country since 1957: COSPAR ID, launch date, rocket, site, mass, agency, mission, team | US government work | already used (OS-5); extend to the new craft. Some ESA-led craft have no record (seen in OS-5) |
| **GCAT** (Jonathan McDowell, planet4589.org) | every object launched: satellites, stages, debris, launch sites, rockets, organisations, launch log | CC-BY: credit "data from GCAT (J. McDowell, planet4589.org/space/gcat)" | the backbone for the programme tables, first satellites, launch sites and counts. Store the summaries, not the 60,000 rows |
| **JPL Horizons** | positions of craft beyond Earth orbit (and the Roadster) | NASA service | already used (`fetch_spacecraft.py`); add craft |
| **NASA ODPO**: History of On-orbit Satellite Fragmentations (16th edition, 2022), Orbital Debris Quarterly News | each breakup: date, cause, fragments catalogued | US government work | the debris events |
| **ESA Space Environment Report** (yearly) | how many objects are in orbit, by size and type | ESA copyright: cite the numbers, link the report, copy no figures | one "how crowded is orbit" card |
| **The agencies' own mission pages** (NASA, ESA, JAXA, ISRO, CNSA, Roscosmos) | mission goals, results, dates | each agency's terms | the source cited for each fact; linked |
| **Launch Library 2** (The Space Devs) | launches, rockets, astronauts, with images | free at 15 requests an hour; credit asked; each image has its own licence | optional cross-check only, never the source of record |
| **Wikidata** | names in other languages, COSPAR IDs (P247), NSSDCA IDs (P8913) | CC0 | to match names; like Wikipedia, a pointer, never the fact |
| **UN Register of Objects Launched** (UNOOSA) | which state registered which satellite | public | the online index is offline for maintenance; later |
| **Space-Track** (US Space Force) | the live catalogue and orbits | a user agreement that limits redistribution | not used |

## The data model

The knowledge layer's rule holds: every fact carries its source and the date it was read. The new files are
generated into `web/data/` like the others (never edited by hand). They hold six kinds of record:

- **craft**: `id` (the COSPAR ID, such as 1977-084A, or the map's own id when there is none); `name` and other names;
  `programme` (the agency or company id); `partners`; `country`;
  `kind` (one of: telescope, flyby, orbiter, lander, rover, sample return, crewed vehicle, space station, satellite,
  rocket stage); `targets` (Moon, Mars, the Sun, exoplanets...); `launched`, `ended` and `status` (operating, ended,
  lost, adrift, returned); `rocket`, `site`, `mass_kg`; `firsts` (each a short sentence with its own source);
  `worlds` (the map worlds it discovered or observed, from OS-1 and OS-6); `horizons_id` when it can be drawn;
  `nssdca_id`, `gcat_id`; `images` (below); `sources`.
- **programme**: `id`; `name`; `kind` (agency, company, or intergovernmental); `country`; `founded`;
  `first_satellite`; `first_crew`; `launches_total` and `launches_by_year` (from GCAT, dated); `known_for` (a few
  craft ids); `sites`; `suit` (the suits its crews wear: name and source); `scene` (the colours and craft for its egg,
  below); `sources`.
- **site**: `id`; `name`; `country`; `lat`, `lon`; `first_launch`; `programmes`. The same latitudes can place the
  sites on the Earth map.
- **person**, only for firsts the map tells (the first person in space, on the Moon, the first woman in space):
  `name`, `role`, `programme`, `flights`. Names only, never contact details, as in OS-5.
- **debris_event**: `id`; `date`; `kind` (anti-satellite test, accidental collision, breakup, deliberate reentry);
  `objects` (craft ids); `state`; `fragments_catalogued` and the date of that count; `consequence` (one or two plain
  sentences); `sources`.
- **orbit_census**: the yearly counts from ESA's report (tracked objects, working satellites, estimated pieces by
  size), with the report's year.

Size budget: a few hundred craft, about 40 programmes, about 60 sites and about 15 debris events. That fits in one
lazily loaded file well under 200 KB, outside the 400 KB index.

## Image licensing and attribution (IM-1, decided 13 Dec)

Images have two uses in this layer, and the rules differ for each:

- **Shown**: the image itself appears in the map: in the easter-egg section's cards, the gallery or a craft's card.
- **Reference**: the image is only looked at while drawing the map's own pixel version of a craft, a rocket, a suit
  or a launch site. The pixel art is what players see.

### Who owns what, and what each licence allows

| Tier | Owner | Licence found | Shown | Used as reference |
|---|---|---|---|---|
| 1 | NASA and JPL photos, diagrams, renders | public domain (US government work) | copied, with the credit NASA gives ("NASA/JPL-Caltech") | yes; the reference may be committed in `pixel-art/references/` |
| 1 | NASA insignia, logotype, crew mission patches | **not** public domain: restricted by 14 CFR 1221; patches barred from most publications | never copied: a link card only | never drawn: no logo or patch in the pixel art |
| 2 | ESA | ESA copyright; some images CC BY-SA 3.0 IGO | link card (the project's rule since the gallery) | looked at only, kept out of git |
| 2 | JAXA and ISAS | copyright, credit "ISAS/JAXA"; non-commercial use; cropping and recolouring restricted | link card | looked at only, kept out of git |
| 2 | ISRO | its copyright page and its terms of use conflict | link card | looked at only, kept out of git |
| 2 | CNSA | no general licence; images released for news use | link card | looked at only, kept out of git |
| 2 | Roscosmos | no reuse licence found | link card; prefer NASA's or museums' public-domain photos of Soviet craft | looked at only, kept out of git |
| 2 | SpaceX | per photo on Flickr (has changed over time) | link card, unless that photo's own page shows CC BY or CC0, then copied with its credit | per photo |
| 3 | Artists' concepts (any agency) | copyright of the artist or institution, even for a mission's official art | link card, credit to the artist and institution | looked at only |
| 4 | The map's own pixel art | the project's | shown, labelled as an interpretation | - |

The other free sources the project already uses keep their rules: ESA Gaia's data (ODbL), DSS2.

### Drawing pixel art from a reference

- A pixel craft is **redrawn**, not traced, downscaled or recoloured from one photo. Proportions and colours are
  read from several references where they exist; `read_pixel_art` reads colours, it does not copy a picture.
- References that may not be redistributed stay in a git-ignored folder (`data/interim/references/`) and are never
  committed, served or shown. Only Tier 1 references go in `pixel-art/references/`, as today.
- Each pixel image records what it is based on: the reference image ids, the facts it shows and their sources, the
  script that drew it, its version and date. Its caption says so: "Pixel art by the Kepler Star Map, drawn from
  photos by NASA and JAXA. An interpretation, not a photograph."
- Before any pixel art is replaced, the current version goes to `pixel-art/archive/` (the project's rule).

### What every shown image displays

Credit (the exact line the owner asks for), source (with a link), licence, and the date it was retrieved. A linked
image shows as a card with the owner's name, the credit and the link; a NASA image may show the picture itself. For
example:

    Credit: NASA/JPL-Caltech   Source: NASA Image and Video Library   Licence: public domain   Retrieved: 2026-12-13

### The registry

`knowledge/exploration/images.json` holds one record per image, checked on every import (`check_images`):

| Field | Meaning |
|---|---|
| `id` | the map's id for the image, stable |
| `subject` | the craft, event or world it shows (`gcat:D00578`, a debris event, a planet) |
| `kind` | hero, mission-patch, launch, destination, discovery, diagram, historical; for events: event, breakup-diagram, orbit-map; or pixel-art |
| `source_url`, `owner`, `credit`, `licence`, `retrieved` | required for every image |
| `use` | show, reference, or show-and-reference |
| `copied` | true only when the licence allows it; logos and crew patches never |
| `restricted` | logo or crew-patch, when it is one |
| `based_on`, `facts_from`, `renderer`, `generated` | required for pixel art |

The import fails if any rule is broken; a test checks each rule.

For each craft the map gathers up to six images: the craft itself (required), its launch, its mission patch (a link
card only), where it went, its best-known picture (the Pale Blue Dot, the far side of the Moon from Chang'e 4's
rover, Ryugu from Hayabusa2), and a labelled diagram where the agency publishes one. For **debris events** the
images are few and mostly NASA's: impact damage on surfaces that came back from orbit (the Long Duration Exposure
Facility, Hubble's returned solar arrays, Space Shuttle windows), the ODPO's charts of the catalogued population,
and the craft before it broke up where a free photo exists. ESA's renderings of debris clouds are linked only.

## The import pipeline (built, 13 Dec)

`scripts/knowledge/import_exploration.py` writes `knowledge/exploration/`. Its stages:

1. **Acquire**: GCAT's satellite, deep-space, lander and organisation catalogues, and NASA ODPO's fragmentation
   history, into `data/raw/` (git-ignored). `manifest.json` records each file's URL, retrieval date, size, rows,
   SHA-256 and GCAT's own "updated" stamp (the OS-3 practice).
2. **Normalise**: GCAT dates to ISO, with a flag where GCAT marks a date or a position uncertain; state codes to
   names; GCAT status codes to the words GCAT's documentation uses.
3. **Select**: every payload GCAT lists beyond Earth orbit (471, from 20 countries and ESA), and 21 Earth-orbit
   craft chosen for a stated reason (the first satellite of each launching country, the first person, woman and
   spacewalk, the space stations, Hubble, CoRoT, WISE, CHEOPS, the first company-launched crew).
4. **Cross-reference**: each record keeps every source's own identifier.
5. **Images**: the registry is checked (above).

**The gate**: every record is checked against its schema in `knowledge/schema/` (`craft`, `debris-event`, `image`) before anything is written, and one bad record refuses the whole import. The advisor proposed Pydantic models for this; the project already validates its knowledge records with JSON Schema (`kb.py`), which needs no new dependency and keeps one standard for every record. The gate caught its first problem on the first run: GCAT writes a mass of 0 when the mass is unknown, which the import now records as unknown. GCAT's trust level is `review`: an independent catalogue, so a person checks a value before a page shows it as a fact.

**Source IDs** are the sources' own identifiers with a namespace: `gcat:D00578`, `cospar:1977-084A`, `norad:10321`,
`nssdca:1977-084A`, `horizons:-31`. The advisor suggested numbers the map assigns (`NASA-NSSDCA-000001`); the plan
does not, because such numbers depend on the order of an import, and a re-import could give an id a new meaning.
The sources' own identifiers never change.

**Deduplication**: records join only on an identifier (an NSSDCA id equal to the COSPAR id joins Voyager 1's five
ids). A match on a name alone never joins: it goes to `review_queue.json` for a person. Today that queue holds 8
items: the 7 ESA-led craft the map draws, which have no NSSDCA record, and BepiColombo, which GCAT lists under
another name. Craft whose name another GCAT payload shares carry `shares_name_with` (311 of them; "Kepler" is also
a Canadian company's satellites), so nothing downstream joins on names.

## Debris: events, not objects (priorities decided 13 Dec)

The map collects about 20 events and no individual fragments. Counts come from GCAT (each fragment's parent), and
each event's date, cause and height from NASA ODPO's event page. The short reasons are the map's own words and are
marked `draft` until a person reviews them.

| Tier | Event | Catalogued fragments (GCAT, Dec 2026) | ODPO |
|---|---|---|---|
| S | Fengyun-1C, Chinese anti-satellite test | 3,533 (2,309 still in orbit) | 11 Jan 2007, deliberate, 860 km |
| S | Iridium 33 and Kosmos-2251, the first accidental collision of two intact satellites | 656 + 1,714 | 10 Feb 2009, collision, 789 km |
| S | Kosmos-1408, Russian anti-satellite test (the station's crew sheltered) | 1,806 (6 still in orbit) | 15 Nov 2021, intentional collision, 480 km |
| S | Sputnik 1's rocket stage, the first hardware in orbit that was not a working satellite | - | - |
| A | Mission Shakti (Microsat-R), Indian anti-satellite test | 129 (all reentered) | 27 Mar 2019, deliberate collision, 285 km |
| A | USA 193, destroyed by a US missile | 174 (all reentered) | 21 Feb 2008, deliberate, 248 km |
| B | the ten largest other breakups, chosen by the data (two Long March 6A upper stages, a Pegasus upper stage, NOAA 16...) | 371 to 800 each | where ODPO lists them |
| D | Station endings: Skylab (1979), Mir (2001), Tiangong 1 (2018) | - | dates from GCAT |

Left out: individual fragments, routine breakups, live positions. ISS avoidance manoeuvres are a candidate for
tier S once a source lists them as data (ODPO's newsletters report them one by one).

## How the data is organised (notebooks, and the advisor's repository layout)

The advisor suggested notebooks by domain, then a new `observatory/` repository with collectors, a shared object
schema and one pipeline. The project already has most of that, under other names, so it keeps its layout:

| Advisor's idea | Already here |
|---|---|
| `data/raw`, never modified | `data/raw/` (git-ignored), with checksums in each manifest |
| snapshots, "what changed and when" | `knowledge/snapshots/`, `knowledge/revisions/`, the monthly refresh pull request |
| `sources.yaml`, trust tiers | `knowledge/sources/registry.json` (`auto`, `review`, `suggestion`) |
| collectors by domain | `scripts/knowledge/` and `scripts/starmap/`: one script per domain (moons, craft facts, this import) |
| validate, deduplicate, review | the schemas in `knowledge/schema/`, `knowledge/queue/`, this import's review queue |
| publish profiles | the exporters to `web/data/`, the planet profile |
| one object format | the knowledge schema (`planet.schema.json`); a shared `object` schema for craft and events is the next step, in the same folder |

Notebooks stay what the advisor's last note says they should be: for exploring and checking, never the production
path. Production code stays in scripts that CI lints, type-checks and tests. The site is static and reads generated
files; a database would add a server without adding anything the players see.

## The easter eggs: launch sites through the window

The owner's idea: search a programme (a country, an agency or a company) and see its launch site through a wide
window. The scene shows a building, a small vehicle driving back and forth with cargo or crew, crew in that
programme's suits, and the craft it is best known for. A card says what it did, where it helped others and what it
flies now. It fits the map's existing eggs, such as the Mars farm and the rovers.

How to make it honest and safe:

- **Colours come from the real hardware, not from stereotypes.** Each scene takes its colours from the programme's
  real rockets, suits and buildings, read off reference photos with `read_pixel_art`. Examples are the white of a
  Soyuz rocket, the orange tank of a Space Shuttle, a crew suit's trim. A country's flag may fly on its own pad, as it
  does in the photos. No agency logo is drawn: logos are trademarks, and NASA's are restricted by law.
- **One scene per programme with real crewed or planetary history first**: NASA (Florida), the Soviet and Russian
  programme (Baikonur), CNSA (Wenchang or Jiuquan), ESA (Kourou), ISRO (Sriharikota), JAXA (Tanegashima), SpaceX
  (Florida and Starbase). Others follow, with a simpler shared scene for countries with one or two launches.
- **The suits are named and sourced**: the crew suit each programme flies, as its agency names it, drawn from a
  public-domain or linked reference photo.
- **The card holds programme facts**, each with its source: first satellite, first crew, best-known craft, missions
  it shared with other programmes (JWST with ESA and CSA, the ISS partners, Gaia and BepiColombo with JAXA), and what
  flies now. Facts about one company's founders or politics stay out: the card is about the craft.
- **"Tesla" and "Roadster"** find the car on its orbit around the Sun, drawn from Horizons with the date of its
  last close pass of Mars from the same data.
- **The search is precise**, like the other eggs: programme names, agency abbreviations, sites and best-known craft.
  New egg ids go in `SHIPPED_IDS`, each with its fun facts in `48c-egg-facts`.

## The phases

Each phase ships on its own and is visible to players before the next starts:

| Phase | What | Visible as |
|---|---|---|
| HX-1 | **The discovery telescopes**: Kepler, K2, TESS, CoRoT, Gaia, Spitzer, Hubble, JWST, CHEOPS, WISE, with NSSDCA records and a "found these worlds" count from OS-1 and OS-6 | each telescope's card lists the map worlds it found; the profile's "Discovered by" links to it |
| HX-2 | **Every explorer beyond Earth orbit**, all countries: the GCAT and NSSDCA records, drawn by Horizons where it has them (the Roadster here) | the spacecraft list grows beyond NASA; a filter by programme |
| HX-3 | **The programmes**: generated tables of agencies and companies, first satellites, launch sites on the Earth map, launches per year | a PROGRAMMES card for each; the sites on the Earth map |
| HX-4 | **The launch-site eggs**, programme by programme, drawn from references (art drafted first in `pixel-art/concepts/`, archived before any redraw) | the eggs |
| HX-5 | **Orbit and debris**: the census card and about 15 debris events (Fengyun-1C, 2007; Iridium 33 and Cosmos 2251, 2009; Cosmos 1408, 2021; and others from the ODPO history) | a "crowded orbit" card on the Earth view |
| HX-6 | **Images for each craft**, the six kinds, copied or linked by licence | the gallery and each craft's card |

## HX-1 The discovery telescopes: built (14 Dec)

The owner chose HX-1 first, then the launch-site eggs. Search TELESCOPES (or TESS, Gaia, CoRoT, CHEOPS, K2, Spitzer,
WISE) for the page; a world's discovery credit has an "about this telescope" button. It is a reference page, not an
easter egg: Kepler and Hubble keep their own eggs, and JWST stays on the spacecraft page.

- `scripts/knowledge/export_telescopes.py` writes `web/data/telescopes.js` (loaded only on this page) for the ten
  telescopes that NASA's archive credits with planets found from space: Kepler, K2, TESS, CoRoT, Gaia, Hubble,
  Spitzer, CHEOPS, JWST and WISE. For each: its confirmed planets, years and methods (one archive query), its launch
  (NASA's NSSDCA record for Kepler, K2, TESS, Spitzer, JWST and WISE; GCAT for CoRoT, Gaia, Hubble and CHEOPS, which
  have no NSSDCA record, said on the card to be not yet checked by a person), and what it did for this map: the
  worlds NASA credits to it (Kepler: 2,741, with the first eight it announced, each a link) and how many it observed
  (Kepler, TESS, Gaia from OS-6). The others found no map world; the card says why: every star here is in Kepler's
  field.
- The drawing shows a transit: a planet crosses its star and the light curve dips as it passes.
- The monthly refresh runs the export after the craft facts. Tests: `test_discovery_telescopes` (browser),
  `test_discovery_telescopes_data`.

## HX-4 The launch-site eggs: first round built (14 Dec)

Seven eggs, one per programme in the first round: `site-nasa` (Kennedy Space Center), `site-russia` (Baikonur),
`site-china` (Jiuquan), `site-esa` (Kourou), `site-india` (Sriharikota), `site-japan` (Tanegashima) and
`site-spacex` (Cape Canaveral and Starbase). Search the agency, its abbreviation, its country or its site (for
example NASA, Roscosmos, Russia, Baikonur, CNSA, China, ESA, Europe, ISRO, India, JAXA, Japan, SpaceX, Tesla).
`web/src/47j-launch-sites.js` holds the scenes and cards.

- **The window:** a sky and ground for the site (sea at the coastal ones), the assembly building, the rocket on its
  pad beside its tower, a vehicle driving back and forth (NASA's crawler-transporter, the Soyuz train, trucks, a
  bus, and the white car SpaceX crews ride to the pad), crew where the programme flies its own, and the craft it is
  known for drifting overhead (Voyager 1, Sputnik 1, Yutu-2, JUICE, Vikram, Hayabusa2, Crew Dragon; the four new
  sprites are in `46-craft-art.js`). No logos and no flags.
- **Colours** are only those the map is sure of: SLS's orange core stage, Falcon 9's black bands, the Sokol suits'
  blue trim, the orange suits NASA made for Orion. Everything else is plain white and grey.
- **Checked against reference photos (14 Dec).** The first drawing (archived in `pixel-art/archive/`) was redrawn
  after photos from NASA's image library (public domain: Artemis I at pad 39B, the VAB, the crawler, Soyuz
  rollouts and launches at Baikonur, Sokol and Orion suits, Crew-1 at 39A, Crew Dragon, Sputnik) and, for the
  others, Wikimedia Commons thumbnails looked at only, never stored in the repository (H3 at Tanegashima and its
  pads, LVM3 at Sriharikota, Long March 2F at Jiuquan, Ariane 5 at Kourou, models of Hayabusa2, Vikram). What
  changed: H3's stages are orange-tan under a white fairing; each pad has its own structures (NASA's grey mobile
  launcher on its platform, Jiuquan's blue service tower, Soyuz's orange support arms, 39A's near-black crew tower,
  lightning masts at Kourou and Sriharikota with LVM3's orange swing arms, red and white masts at Tanegashima); the
  VAB's dark side panels and pale door; the crawler's yellow handrails; the Soyuz train's blue-green locomotive;
  blue trim on the Orion suits; two dishes on Hayabusa2; black solar cells on Crew Dragon's trunk; a dark panel on
  Vikram. Still unchecked for lack of a photo: Ariane 6 itself (drawn white, as Ariane 5 is) and China's crew
  suits (plain white).
- **Cards:** five facts from each site, what the programme does with others, and a link to its own site. Every egg
  has its `48c-egg-facts` entry. The Galleria card shows the scene in small, and only the rocket while unfound.
- **Tesla and Roadster** opened the SpaceX egg until HX-2 (below); they now find the car itself. `site-spacex` keeps
  its id and answers to SpaceX, Starbase, Falcon 9 and Falcon Heavy.
- Test: `test_launch_site_eggs` (browser).

## HX-2 begins: the Tesla Roadster on its orbit (built 14 Dec)

The first craft of HX-2 drawn where NASA JPL calculates it is. Search ROADSTER, STARMAN or TESLA (egg `roadster`).

- `scripts/knowledge/fetch_roadster.py` asks Horizons for object -143205: its path every 5 days since launch (647
  points on 14 Dec), its position today, Earth's and Mars's orbits, and JPL's record of it (trajectory solution 11, a
  fit to 374 measurements from 8 Feb to 19 Mar 2018; perihelion 0.99 AU, aphelion about 1.67 AU; the close-approach
  table with each pass's 3-sigma range). Written to `web/data/roadster.js`, loaded only when the egg opens; the
  monthly refresh runs it.
- The scene draws the Sun, Earth's and Mars's orbits, every lap of the car's path, the three where they are today,
  and a glint replaying the path from launch to today with the year on the strip.
- The card gives today's distances, the laps completed (5 on 14 Dec, counted from Horizons' positions), one lap's
  length from Kepler's third law with JPL's numbers (about 560 days), every close pass with its range where the
  range is wide (Mars, 22 Apr 2035: 2.4 million km, anywhere from 0.76 to 4.2 million), and the plain caveat that
  nobody has seen the car since March 2018.
- New sprite `roadster` (a new ink, `R`, its cherry red). Test: `test_roadster_on_its_orbit`.
- Next in HX-2: every explorer beyond Earth orbit from GCAT and NSSDCA, drawn by Horizons where it has them, with a
  filter by programme (built below).

## HX-2 continues: every explorer beyond Earth orbit (built 14 Dec)

Search EXPLORERS (or SPACE PROBES, DEEP SPACE PROBES). Not an easter egg: a reference page, `web/src/47l-explorers.js`.

- `import_exploration.py` now also reads GCAT's `hcocat.tsv` (each craft's phases round the Sun) and writes two new
  fields on each craft beyond Earth orbit: `visits` (every destination in order with GCAT's arrival date: the
  Moon or a Sun-Earth Lagrange point from deepcat, then each heliocentric leg's target; an Earth flyby is kept) and
  `carried_by` (the craft it rode on, from GCAT's Parent). The craft schema has both.
- `scripts/knowledge/export_explorers.py` writes `web/data/explorers.js` (46 KB, loaded only by the page): 341
  explorers from 16 programmes, each once; the 121 craft that rode on them (Huygens on Cassini, Pragyan on Vikram
  on Chandrayaan-3, sample capsules) listed under their carrier with where each landed. A later GCAT record with an
  earlier one's name (Luna-16's return rocket leaving the Moon) is that craft's next phase, not another explorer.
  The monthly refresh runs it.
- The filter: by space programme (GCAT's state codes in its own country names) and by world (High Earth orbit, the
  Moon, the Sun and its L1 and L2 points, each planet, small worlds, and beyond: Pluto, Arrokoth and the way out of
  the Solar System). The drawing puts the worlds in a row out from the Sun with how many explorers went to each, and
  a probe flies from Earth to the chosen one.
- The 11 craft joined to the map's Horizons craft by identifier (COSPAR) open there (ON THE MAP) with their NASA
  NSSDCA record; the 8 joined by name only wait in the review queue and get no link.
- No spoilers: a craft that is itself an easter egg (the SPACECRAFT page's craft, the rovers, Kepler, the Roadster)
  shows as ??? with its name's words blanked from its row until the explorer finds it, as the SPACECRAFT page does.
- Every row is GCAT's, said on the page to be an independent catalogue not yet checked by a person. GCAT's
  deepcat end date (the end of a craft's Earth-centred phase, not of its mission) is not shown.
- Tests: `test_explorers_data`, `test_explorers_beyond_earth_orbit`.
- Still to come in HX-2: more craft drawn where Horizons puts them (built below), and NSSDCA records beyond the
  map's 19 craft.

## HX-2: more craft drawn by Horizons (built 14 Dec)

- `fetch_spacecraft.py` has a second list, `OTHERS`: 12 craft from five agencies with a Horizons trajectory today,
  written to `data/spacecraft.js` as `others` (with their Horizons id). Hayabusa2, Hope (Emirates Mars Mission),
  Hera, STEREO-A, ACE, Wind and DSCOVR are tracked; Gaia, Spitzer, Ulysses, Pioneer 10 and Pioneer 11 are retired or
  silent, so `tracked` is false and the page says the position is where JPL's last trajectory predicts it.
- Left out on purpose: DART (destroyed at Dimorphos in 2022, though Horizons still answers for its id), Kepler (an
  easter egg with its own page), Moon orbiters (Chandrayaan-2, Danuri: drawn on top of Earth at this scale), and
  craft whose Horizons trajectory ends before today (MAVEN, Akatsuki, Rosetta, Cassini and others).
- They are not easter eggs: the SPACECRAFT page draws them as steady dim dots (grey when no longer tracked), named
  only away from the Sun where there is room, and lists them under MORE EXPLORERS ON THE MAP. The found count
  still counts only the 19 easter-egg craft.
- Their GCAT records are joined by name only, so all 12 wait in `review_queue.json` (20 items now) for a person
  to confirm; until then EXPLORERS gives them no ON THE MAP link.
- ESA moved its mission pages in 2026: the map's ESA links (Euclid, BepiColombo, JUICE, Mars Express, and Gaia
  here) now use `esa.int/missions/about-us/directorates/science/...`, ExoMars its exploration site.
- Tests: `test_spacecraft_snapshot` (the others), `test_more_explorers_on_the_spacecraft_map`.

## HX-2: NASA's records for the explorers (built 14 Dec)

- `scripts/knowledge/fetch_explorer_records.py` asks NASA's NSSDCA Master Catalog for the record of every craft
  beyond Earth orbit that GCAT gives a COSPAR id (357 ids), joined on that id, never on a name. Kept: title, launch
  date, vehicle, site, mass and funding agencies, in `knowledge/exploration/nssdca.json`; no people (the SPACECRAFT
  page's records credit the teams). A record whose launch date differs from GCAT's is listed for a person and not
  shown. The catalogue answers some ids with an error page every time (many Soviet probes, Hayabusa2, Gaia,
  DSCOVR, Hope, Hera, Ulysses on 14 Dec): those are listed as `unanswered`, never guessed, and asked again only
  with `--refresh`. The monthly refresh fetches only new ids.
- EXPLORERS rows show the launch vehicle, site and mass and link the NASA record.
- `fetch_craft_facts.py` now also holds the records of six of the map's other explorers (Pioneer 10 and 11,
  STEREO-A, ACE, Wind, Spitzer), so the import joins them to GCAT by identifier: on EXPLORERS their ON THE MAP
  opens the SPACECRAFT page (they are not easter eggs, so their names always show).
- Tests: `test_explorer_records_join_on_identifiers`, and `test_explorers_data` and
  `test_explorers_beyond_earth_orbit` check the records on the page.

## Rules this plan adds

1. A craft is collected only if it explored beyond Earth orbit, observed the map's worlds, or holds a first. A plain
   working satellite is counted in the census, not listed.
2. No live satellite or debris positions; no Space-Track data.
3. Every image record states its owner, credit and licence. Only those whose licence allows it are copied; logos and
   crew patches never are.
4. Facts about programmes come from the agency or GCAT, dated. Wikipedia and Wikidata are pointers only.
5. People appear by name and role only, as in OS-5.

## Questions for the owner

1. Is the scope right: explorers, discovery telescopes and firsts, without every satellite?
2. Order: HX-1 first (it strengthens the planet profiles at once), or the launch-site eggs (HX-4) first because
   players will notice them most?
3. Which programmes get their own launch-site scene in the first round? The plan suggests NASA, Russia, China, ESA,
   India, Japan and SpaceX.
4. GCAT is CC-BY. Is crediting it on the PROGRAMMES card and in the README enough, as with the other sources?

## Sources read for this plan (13 Dec 2026)

- ESA Space Environment Report 2025: https://www.esa.int/Space_Safety/Space_Debris/ESA_Space_Environment_Report_2025
- GCAT and its licence: https://planet4589.org/space/gcat/
- 2025 launches: SpaceNews via AIAA, https://aiaa.org/2026/01/05/spacex-and-china-power-record-breaking-year-for-orbital-launches/ ;
  BryceTech, https://www.brycetech.com/reports/report-documents/global-orbital-activity-2025/BryceTech_Orbital_Launches_2025.pdf
- NASA ODPO, History of On-orbit Satellite Fragmentations, 16th edition: https://orbitaldebris.jsc.nasa.gov/library/HOOSF_16e.pdf
- NASA insignia rules: https://www.ecfr.gov/current/title-14/chapter-V/part-1221 ; https://www.nasa.gov/nasa-brand-center/brand-guidelines
- JAXA and ISAS image terms: https://www.isas.jaxa.jp/en/imagepolicy/ ; https://global.jaxa.jp/policy.html
- ISRO copyright and terms: https://www.isro.gov.in/Copyright_Policy.html ; https://www.isro.gov.in/TermsofUse.html
- UNOOSA register: https://www.unoosa.org/oosa/en/spaceobjectregister/index.html
- Launch Library 2: https://thespacedevs.com/llapi
- The Roadster: NASA history, https://www.nasa.gov/history/5-years-ago-first-flight-of-the-falcon-heavy-rocket/
