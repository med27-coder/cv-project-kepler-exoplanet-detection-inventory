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

## Owner decisions

1. **JPL's trust level.** The registry lists JPL as `review` today. This plan proposes `auto` for JPL's **numbers**
   (Horizons, the Solar System Dynamics tables): they are NASA's own navigation and physical data. Their text would
   stay `review`.
2. **The IAU** as an `auto` source, for names and their dates only.
3. **Order.** Recommended: OS-2, then OS-4 and OS-5 (credit for the Solar System's discoverers and craft), then OS-6.
