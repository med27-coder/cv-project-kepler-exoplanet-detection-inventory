# Observatory sources: collecting what NASA makes public, with credit where it is due

Plan, 12 December 2026. The owner asked how to collect the public data NASA publishes about every planet,
spacecraft and moon: the free-floating planets, the named worlds, facts about the wider universe. They also asked
that discoverers, namers and the telescopes they used be credited. Advisor notes proposed a source hierarchy, a
Postgres schema for facts, snapshots and conflicts, and a discovery-attribution layer. This plan maps those ideas
onto what the project already has. It also orders what is left to build.

## The finding: most of it exists, so this plan extends what is there

The knowledge system ([knowledge/README.md](../../knowledge/README.md), [KNOWLEDGE_FOUNDATIONS.md](KNOWLEDGE_FOUNDATIONS.md))
already enforces the advisors' central rule. No fact exists without a source, and no value is silently overwritten.

| Advisor proposal | Already in the project |
|---|---|
| `source_registry`, trust tiers | [knowledge/sources/registry.json](../../knowledge/sources/registry.json), with three trust levels: `auto`, `review` and `suggestion` |
| `facts` with source, date, confidence | the fact shape in [knowledge/schema/planet.schema.json](../../knowledge/schema/planet.schema.json): source id, confidence, review status, dates |
| `source_snapshot` | each run's snapshot (commit, hashes of the data) in `knowledge/reports/runs/`; the monthly refresh pull request |
| `source_changes` | `knowledge/revisions/` (before and after, with source and reason), the Researcher Journal |
| `fact_conflicts`, store both, never overwrite | every published solution kept per paper in `knowledge/generated/history.json`; "studies disagree beyond their error bars" on the card; the monthly audit against a fresh NASA query |
| discovery paper, DOI or ADS link | the discovery paper and every later paper, with NASA's ADS link, on each world's timeline |
| retries | `fetch_extra_data.py` (2 attempts, 60 s apart); refresh failures open an issue (`alert_issue.sh`) |

The knowledge is files in git, reviewed by pull request. It never goes in the players' database. The site is static,
with a strict content-security policy. So the project takes the advisors' **rules**, but not their Postgres tables or
their Python HTML renderer. The page's JavaScript already escapes and links every source.

## Wikipedia: a pointer, never the source

The owner suggested accepting a Wikipedia fact that cites NASA without checking it. This plan does something
stricter that needs no more of the owner's time: **follow the citation and store NASA**.

- If Wikipedia cites NASA, the NASA page or table is the source. The project's `auto` sources are NASA and official
  mission data. A value from them enters automatically, by the monthly pull request, with no person checking it. So
  following the link gives the same freedom from manual checks, with a stronger source.
- Wikipedia's own text is not stored. Articles round, lag behind the archive, or cite a page that has since changed.
  Their prose is under CC BY-SA, which would require the project's text to carry the same licence. Facts are free to
  use; copied wording is not.
- Wikipedia stays useful for finding things: which paper announced a world, who named it, which mission saw it again.
  The citation it leads to is what gets recorded.

## Credit where it is due

The project does not claim discoveries. Every world credits whoever found it, with what, and where it was announced.

### OS-1 Discovery credit: built (12 Dec)

`fetch_history.py` now keeps each world's discovery credit from NASA's `ps` table: the method, facility, telescope,
instrument, space or ground, and the discovery paper's month. `history.json` records the date the table was read.
Each research dossier opens with a line like this:

> DISCOVERY CREDIT. Found by Kepler (0.95 m Kepler Telescope, Kepler CCD Array), from space by the transit method.
> Announced in Quintana et al. 2014 (2014-04). Credit as recorded by the NASA Exoplanet Archive, read 2026-12-12.

All 2,772 confirmed map worlds with a NASA record have one. Most are Kepler's (2,741). Others credit Keck (15),
"Multiple Observatories" (8), Roque de los Muchachos (4) and others. Test:
`tests/test_knowledge_web.py::test_discovery_credit_names_who_found_each_world`.

### Next layers, in order

Each layer is player-visible first. Each is behind its own gate: its tests pass and a person reads the pull request.

| ID | Layer | Source (trust) | What players get |
|---|---|---|---|
| OS-2 | **Naming credit**: who named a world and why (IAU NameExoWorlds names such as Kepler-16's; the Kepler mission's designations; Solar System names) | the IAU's NameExoWorlds list and its Gazetteer of Planetary Nomenclature (`auto` for the name and its date; the reason a name was chosen is `review`) | "NAMED BY" on the card, and the proposal's story where the IAU gives one |
| OS-3 | **Snapshot checksums**: each download records its row count and SHA-256 next to its retrieval date | (bookkeeping) | nothing visible; the audit can prove two snapshots differ, and where |
| OS-4 | **Moons and their discoverers**: each Solar System moon with its discoverer, year and size | JPL Solar System Dynamics: planetary satellite physical parameters and discovery circumstances (`auto` for the numbers) | moon cards that credit Galileo, Herschel, Voyager, Cassini and others |
| OS-5 | **Spacecraft facts**: launch date, agency, mass and mission for each craft the map draws | NASA's NSSDCA Master Catalog for the record; Horizons positions (both `auto`); mission pages (`review`, for stories) | a fact block on each spacecraft, with "contributed to" links (Kepler found, TESS observed again, Gaia refined the star) |
| OS-6 | **Observation history across missions**: which missions later studied a world | the archive's TESS and K2 tables, Gaia DR3 cross-matches (`auto`) | timeline lines such as "TESS observed it again in sector 14" |
| OS-7 | **Microlensing planets**, as data for the Nomad study | the archive's microlensing planets (`discoverymethod = 'Microlensing'`) (`auto`) | nothing until the Nomad study decides (H0: the public data is not enough) |
| OS-8 | **The wider universe** (galaxies, clusters) | NED, SIMBAD (`auto` for catalogue values) | deferred: only once the UNIVERSE view has somewhere to show it |

## Rules this plan adds

1. No fact is shown without a source and the date it was read (OS-1 adds the date to the cards).
2. A secondary site (Wikipedia, news) is a pointer: the primary source it cites is what is stored.
3. Discovery and naming credit are stored as data, not prose, so the same shape works for planets, moons and spacecraft.
4. A DOI is checked against the DOI pattern before it is shown. ADS links already come from NASA.

## Owner decisions (answered 12 Dec)

1. **JPL: `auto` for its numbers** (Horizons, the Solar System Dynamics tables: orbits, positions, sizes, moon and
   spacecraft data). Its descriptions and histories stay `review`.
2. **The IAU: `auto`** for official names, naming dates, the naming authority and the name's citation.
3. **Order:** OS-2, OS-3, OS-4, OS-5, OS-6, OS-7, OS-8. Planet profiles came right after OS-2 (below).

## OS-2 Naming credit: built for the map's worlds (12 Dec)

The IAU's NameExoWorlds list (the 2019 full table, 113 named systems, downloaded 12 Dec 2026) names **none** of the
map's worlds. So a Kepler world's names are catalogue designations, each credited to the team that gave it:

| Name | Given by | Source shown |
|---|---|---|
| KOI-571.05 | the Kepler team, when the signal was first flagged | NASA Exoplanet Archive, the KOI table |
| Kepler-186 f | at confirmation: the star's Kepler number, the planet's letter from b | NASA Exoplanet Archive |
| TOI-... | NASA's TESS team, when TESS saw it again | NASA Exoplanet Archive |
| KIC 8120608 | the Kepler Input Catalog, made before launch | Brown et al. 2011 (DOI checked) |

They show on each planet's profile under ITS NAMES, AND WHO GAVE THEM. IAU proper names will appear for the moons and
Solar System bodies (OS-4), and for any map world the IAU names in a later campaign.

## OS-3 Snapshot fingerprints: built (12 Dec)

`scripts/knowledge/fingerprint.py` runs in the monthly refresh after the downloads. For each table the map is built
from (the KOI table, the Kepler confirmed planets, Kepler names, TESS TOIs, NASA's per-paper table and the Gaia
catalogue), it records the following in `knowledge/snapshots/YYYY-MM.json` (checked by `kb.py check` against
`snapshot.schema.json`):

- the date the table was read;
- its rows and columns;
- a SHA-256 of its content in a fixed order (sorted by its key, so the same data always gives the same fingerprint);
- the fingerprint before it;
- how many rows were added, removed or changed, with up to 10 of each.

For the four tables the map reads row by row, `knowledge/snapshots/rows/<table>.tsv` keeps one short hash per row.
Git's history of that file shows which rows changed in which month.

The first records will come from the first refresh. Local copies of the tables were from October when this was
built, so they are not used as the baseline; this is the kind of drift the fingerprints make visible.

## OS-4 Moons and their discoverers: built (13 Dec)

`scripts/knowledge/fetch_moons.py` reads two public NASA JPL Solar System Dynamics pages: the discovery
circumstances of every planetary moon, and the physical parameters of the larger ones. It writes `web/data/moons.js`:
461 moons (Mars 2, Jupiter 115, Saturn 293, Uranus 29, Neptune 16, Pluto 5, and the Moon), each with the year it was
found and who found it (an astronomer, or a mission such as Voyager or Cassini), and 46 with their radius and
density. It also records the date JPL last updated the table and the date it was read.

- A moon first seen and later confirmed (Janus: 1966, then 1980) keeps both discoverers, as JPL lists them.
- The Moon is not in the discovery table, since it was never discovered, so it shows as known since prehistory.

Each Solar System planet's profile lists its moons: the largest first with their sizes, the rest in order of
discovery. A planet with none says "None in NASA JPL's table of planetary moons", not "none". JPL's table has no
moons for Eris, Haumea or Makemake, which do have moons.

New sources: `jpl-ssd` and `iau-wgpsn`, both `auto` (the owner's decision). The monthly refresh runs the script.

## OS-5 Spacecraft facts: built (13 Dec)

`scripts/knowledge/fetch_craft_facts.py` reads NASA's NSSDCA Master Catalog record for each NASA craft the map draws
(14: Voyager 1 and 2, New Horizons, JWST, Parker Solar Probe, Juno, Europa Clipper, Lucy, Psyche, OSIRIS-APEX,
MRO, Mars Odyssey, Curiosity, Perseverance) and writes `web/data/craft-facts.js`: the catalogue ID, launch date, rocket,
launch site, mass at launch, funding agencies, and the team as NASA lists it (name, role, affiliation; 49 people).

- People's e-mail addresses are never stored; a test fails if an `@` appears in the file.
- ESA-led craft (Euclid, SOHO, Solar Orbiter, BepiColombo, JUICE, Mars Express, the ExoMars Trace Gas Orbiter) have
  no NSSDCA record: the page says so and points to the agency's own page, rather than filling the gap.
- The spacecraft page shows a "Mission records, and who ran them" block for the craft the player has found (or the
  one in focus), each record linked to NSSDCA and dated.

New source: `nasa-nssdca` (`auto`). The monthly refresh runs the script after `fetch_spacecraft.py`. Still to do from
the original row: the "contributed to" links (Kepler found, TESS observed again), which belong with OS-6.

## OS-6 Observations across missions: built (13 Dec)

`scripts/knowledge/fetch_observations.py` writes `knowledge/generated/observations.json`, and each world's card and
profile gain "OBSERVED BY, MISSION BY MISSION". Each mission is shown only as its own record lists it:

| Mission | What is shown | Source (trust) | Worlds |
|---|---|---|---|
| Kepler | the quarters of data its pipeline searched (`koi_quarters`), Q1 to Q17 | NASA's cumulative KOI table (`auto`) | 4,252 |
| TESS | its sectors, the date the TOI was alerted, the follow-up observations listed (time series, spectroscopy, imaging) | ExoFOP-TESS, the TESS Follow-up Observing Program at NExScI (`auto`; counts and dates only, never the comments) | 106 (every TOI the map matches) |
| Gaia | its star's Gaia DR3 source and RUWE | Gaia DR3 via CDS xMatch (`auto`; ESA, ODbL) | 4,720 |

- Nothing is inferred. A world with no TOI may still have crossed TESS's view, so the card says nothing about TESS
  rather than "not observed"; RUWE is shown without a verdict.
- Gaia DR3 is a fixed release that the monthly refresh does not download, so the script keeps the previous Gaia
  values when its input is absent.

New sources: `exofop-tess` and `gaia-dr3`. The monthly refresh runs the script after `fetch_history.py`. A later
step could add K2 and TESS light curves on MAST for worlds without a TOI, once it can say so without guessing.

## OS-7 Microlensing planets, as data for the Nomad study: built (13 Dec)

`scripts/knowledge/fetch_microlensing.py` writes `knowledge/generated/microlensing.json`: every planet in the
archive's composite table found by microlensing (296 on 13 Dec: KMTNet 149, OGLE 106, MOA 34, a few others, one by
K2), each with its host, discovery year, facility and paper, measured mass, orbit, host mass and distance, and the
counts by facility and by year. Nothing is shown on the map.

The file says what it is not: these are planets **bound** to a host star. The archive lists no free-floating planets
(the study's positives), no light curves and no non-planet events (its negatives), so this is one row of the study's
inventory, not an answer to it. The study itself has not started ([NOMAD_FEASIBILITY_STUDY.md](../star-gazer/NOMAD_FEASIBILITY_STUDY.md)).
The monthly refresh runs the script.

## Planet profiles (12 Dec)

Click a planet on the drawing, or its name in the table, and its profile opens over the system
(`web/src/30c-planet.js`). BACK returns to the system with focus where it was. The arrows, and the arrow keys, step
through the planets of that system only. Escape closes it. The profile shows:

- **A pixel picture that says what it is.**
  - Solar System planets: pixel art drawn from NASA's photographs.
  - Other confirmed worlds: an impression made from their size and temperature, labelled "not a photograph". The
    map's four looks are drawn large: giant bands, a lava world's glowing cracks, a cold world's ice caps, a mottled
    surface otherwise.
  - Candidates: a dithered ghost with a question mark.
  - Worlds with no measurements: grey with a question mark.
- **What is measured**, with "unknown" for anything that is not, and an estimated mass labelled as such.
- **What it is made of**, from rules on the numbers only:
  - With a measured mass, its density.
  - Otherwise by size alone, citing Rogers 2015 and Fulton et al. 2017. Badged MEASURED, SIZE ONLY or UNKNOWN.
- **Its names**, the discovery credit and the full research dossier (timeline, measurements, related worlds), which
  loads with a small version of the loading screen's picture.

An open profile is in the address bar (`#Kepler-186?planet=Kepler-186+f`), so a link opens it (13 Dec). Not yet:
showing a real photograph (no Kepler world has one).
