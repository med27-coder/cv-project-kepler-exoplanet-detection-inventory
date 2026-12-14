# The human exploration layer: spacecraft, agencies, launch sites and debris

Plan, 13 December 2026. The owner asked whether the map should collect every spacecraft and satellite: NASA's,
the Soviet Union's and Russia's, China's, the other countries', and SpaceX's. They asked whether that overlaps the
app's original goal, and which details work and which do not. They proposed easter eggs for space programmes: type
a country or a company and see its launch site through a window, with a building, a small vehicle carrying cargo or
crew, the suits it flies, and the craft it is best known for, with facts. An advisor's note proposed a phased scope,
a data model, images for each craft and a list of debris events. This plan takes those ideas, checks them against
the sources and their licences, and orders the work. Nothing here is built yet.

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

## Images to collect for each craft, and the rule for each

The project's image rule stays as it is. Only images whose licence allows it are copied (NASA, ESA Gaia ODbL, DSS2).
Every other agency's images are **linked, never copied**, and the map's own pixel art is drawn from references
(`pixel-art/references/`), as the rovers and Hubble were. The licences found:

| Owner | Licence | What the map does |
|---|---|---|
| NASA (and JPL) | public domain, US government work. The NASA insignia ("meatball"), the logotype and crew mission patches are **not** free: their use is restricted by law (14 CFR 1221), and NASA's guidelines bar patches from most publications | copy photos and diagrams with credit. Never copy logos; link to patches rather than show them |
| ESA | ESA copyright; some images CC BY-SA 3.0 IGO; Gaia's data ODbL | link (the project's existing rule) |
| JAXA and ISAS | copyright; non-commercial use with credit ("ISAS/JAXA"); cropping or recolouring counts as modification and is restricted | link |
| ISRO | its copyright page allows free reproduction, but its terms of use ask for permission; the two conflict | link until ISRO's position is clear |
| CNSA | no general licence published; images released per news story, for news use | link |
| Roscosmos | no clear reuse licence found | link; Soviet-era craft are often photographed in NASA's or museums' public-domain collections, use those |
| SpaceX | Flickr licence has changed (CC BY-NC in 2015, then CC BY; now per photo) | link; check each photo's own licence before copying any |

For each craft the map gathers up to six images, the same set the advisor proposed. The first one is required; the
rest are kept where they exist:

1. **The craft itself**: a photo before launch, or the agency's official illustration (required).
2. **The launch**: the rocket on the pad or in flight.
3. **The mission patch**: linked only (see above), for every agency.
4. **Where it went**: the target as that craft saw it (Saturn from Cassini, Pluto from New Horizons).
5. **Its best-known picture**: the picture the mission is remembered for (the Pale Blue Dot, the far side of the
   Moon from Chang'e 4's rover, Ryugu from Hayabusa2).
6. **How it works**: a labelled diagram of its instruments, power and antenna, where the agency publishes one.

Each image record holds: `url`, `owner`, `credit` (the exact credit line the owner asks for), `licence`, `copied`
(true only when the licence allows it), `retrieved`, and `alt` text. The gallery shows linked images as a card with
the owner's name and a link, as it does for ESA today.

For **debris**, the images are few and mostly NASA's, which is good for the map:

- impact damage on surfaces that came back from orbit: the Long Duration Exposure Facility's panels, Hubble's
  returned solar arrays, Space Shuttle windows (NASA);
- the ODPO's charts of the catalogued population over time (NASA);
- ESA's renderings of the debris cloud (linked only);
- for each debris event, the craft before it broke up, where a free photo exists.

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
