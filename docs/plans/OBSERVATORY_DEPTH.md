# Observatory depth: from a planet database to an observatory

*Plan, 4 December 2026, from two advisor notes the owner passed on. Decisions for the owner are at the end.*

**Status (5 Dec 2026):** OD-001 to OD-006 built on this branch (`plan/observatory-depth`, not merged): each world card's RESEARCH DOSSIERS (notes, debate, similar worlds, a dated TIMELINE and MEASUREMENTS from NASA's per-paper `ps` table, a reviewed story marked not written yet), and the RELATED WORLDS graph (OD-006). The owner's decisions of 5 Dec: ship with v1.9.9.3 "Observatory Depth"; milestone-only tour achievements; tour names chosen (two held back: they claim habitability); lore semi-mythological. OD-007/008 built: the Galleria's TOURS tab, ten guided tours (each a stated rule over the map's data, `scripts/knowledge/export_tours.py`), the daily expedition (3 Earth Analog, 2 Rare Giant, 1 Historic Discovery, the same for everyone each UTC day), and four milestone achievements in a new TOURS chapter (Bootes in the night sky): FIRST TOUR, HISTORIC DISCOVERIES, EARTH ANALOG TOUR, TEN EXPEDITIONS. Waiting for the owner: a TOURS badge (new pixel art), and three tours that need written text (Introduction to Exoplanets, Reading the Night Sky, The Observatory Collection). OD-009 built: the Galleria's RESEARCH tab, the Research Journal (`scripts/knowledge/export_journal.py`
-> `web/data/journal.js`): each model's dated predictions and its record on NASA's rulings from the Researcher
Journal, the explorer's own record beside them, the 51 debates settled or waiting, and the journal's latest
entries; every count the true one (today: no rulings since 14 October 2026, so zero settled). Next: release
v1.9.9.3 (OD-010 to OD-012 after it).

## The question

Not "what feature next?" but **"what makes Star Gazer impossible to confuse with a NASA database?"** NASA provides
the data. What this project can add is **meaning, context, history and participation**, under its founding rule:
NASA changes the data; everything else is reviewed; nothing is invented (`knowledge/README.md`).

## The finding that orders everything

The Knowledge Era already computed a great deal that players cannot see. For every one of the 4,811 worlds on the
map, `knowledge/generated/` holds its similar worlds, its significance (Interesting Candidate 525, Unusual Orbit 186,
Rare Giant 185, Historic Discovery 67, Earth Analog 25), Star Gazer's notes, Colossus's review, the Earth Similarity
Index and giant classes. `knowledge/debates/` holds 51 disagreements between the models. **None of it reaches the
page today: no file in `web/src/` reads it.** So the first step is not a new system: it is opening the observatory's
existing archive to its visitors. Most of the advisor's ideas then become views of data that already exists.

## The advisor's ideas against what exists

| Idea | What exists | What is missing | Rule to respect |
|---|---|---|---|
| Research dossier per world | the Universe Enrichment Campaign (planner, Knowledge Era) and `planet.schema.json`; generated notes, significance, similar worlds; 0 reviewed records | a dossier view; reviewed records (people) | reviewed sections show "not reviewed yet", never filler |
| Discovery timeline | the discovery year; Star Gazer's dated scores (14 Oct 2026); dated NASA rulings (`resolutions.js`); dated value changes (`revisions/`, audits) | the history **before** October 2026 | only dated, sourced events |
| Research disagreements, confidence | measured or estimated mass (`mass_kind`) | the published values from different papers, and error bars | numbers and their sources only; no verdicts on papers |
| Expeditions ("tonight's route") | the significance classes above | a route picker and a view | names from derived facts: "Earth Analog" is defined by numbers, never "habitable" |
| Guided tours | the same classes; the Kepler classics (Historic Discovery) | curated lists, their names, maybe achievements | new achievement ids follow the id rules |
| World relationship graph | `similar-worlds.json` (every world's nearest neighbours) | a graph view, with Earth as an anchor | similarity is computed: say on what (size, light, orbit) |
| Research Journal interface | the prediction dashboard (the player's own calls); `researcher-journal/`; `scoreboard.py` | a public scoreboard page: Star Gazer, Colossus, players, NASA | today it truthfully shows 0 settled of 1,976: the page must make waiting look like what it is, a test in progress |
| Achievements become stories | Captain's Log entries, Night Sky stars, achievement meta and next steps (`48e`) | a short story line per achievement | no spoilers for secret ones |
| Observatory encyclopedia | search (`lookup()` in `40-home.js`) | category searches ("hot Jupiters", "Earth analogs", "multi-planet systems") with curated results | categories from the generated classes |
| Constellation lore | the Legends sky (Star Gazer, Colossus, the Explorer) | lore text, clearly told as legend | the owner's tone and art; never presented as science or as AI characters |
| Star Gazer Lab | planned as the next era | everything | the photo never leaves the browser |
| "Research assistant", "Observatory AI" | the generated notes | any free-text generation | only retrieval over sourced and reviewed facts, with citations; nothing generated may state what no source says |
| Cloud: audit logs, backup and restore, network view | built on `cloud-prototype` on 4 Dec: `demo_deploy.py audit`, `drill`, `restore`, `preflight`; the diagrams | a live network view (optional) | never on the public site: owner-side only |

## One source to add: NASA's Planetary Systems table

The timeline and the disagreements need history before October 2026. The NASA Exoplanet Archive's **Planetary
Systems** table (`ps`) keeps **one row per published solution**: each paper's values for a planet, with the paper's
reference and dates. The map today reads only the composite table (`pscomppars`: one row per planet). The `ps`
table is the same archive at the same trust level (`auto`), and turns "2016: discovered; 2019: mass measured by
paper X; 2022: radius revised by paper Y" into sourced facts, and two papers' different radii into a shown
disagreement with both references. **To verify first** (OD-002): the exact columns (reference, publication date,
default-solution flag, error bars) and the size for Kepler's planets.

## The build, in layers (player-visible first, each behind a gate)

| ID | What | Player sees | Gate |
|---|---|---|---|
| OD-001 | **Knowledge on the world card**: export the generated knowledge into lazily loaded chunks (like `data/details/`); the card gains WHY IT MATTERS (significance and its reason), Star Gazer's note, Colossus's review, SIMILAR WORLDS (clickable) | yes | page budget kept (index under 400 KB); every line on the card traces to a source id |
| OD-002 | `fetch_history.py`: the `ps` table for Kepler's confirmed planets into `knowledge/generated/history.json` | no | its default solutions match `pscomppars`; the audit's 13 missing names handled |
| OD-003 | **World timeline**: discovery, each paper's solution, Star Gazer's dated score, a debate, NASA's ruling, value revisions | yes | only dated, sourced events; an empty past says so |
| OD-004 | **Measurements and confidence**: each value with its error bar ("radius 1.34 ± 0.05 Earths, from 3 papers"), and where papers disagree, both values with their references | yes | numbers only, no verdicts |
| OD-005 | **The dossier**: OD-001, OD-003 and OD-004 as one page per world (SUMMARY computed, WHY IT MATTERS, TIMELINE, MEASUREMENTS, SIMILAR WORLDS, STAR GAZER AND COLOSSUS, SOURCES, and the reviewed sections marked "not reviewed yet"), behind a preview switch `?dossier` | yes, preview | the owner reviews three dossiers (a famous planet, a candidate, a giant) |
| OD-006 | **Relationship graph** in the dossier: two steps of similar worlds, Earth as an anchor, the reason for each link | yes | readable on a phone |
| OD-007 | **Expeditions**: a short daily route (for example 3 Earth analogs, 2 rare giants, 1 historic discovery), the same for everyone each day, followed from world to world; the Captain's Log records it | yes | new ids only with the owner's go |
| OD-008 | **Guided tours**: fixed, curated routes (the Kepler classics, rare giants, worlds with Earth-like sunlight, strange orbits) | yes | names and lists approved by the owner |
| OD-009 | **Research Journal page**: the scoreboard (Star Gazer, Colossus, the player, against NASA's rulings) and the 51 debates, each settled or waiting | yes | it shows the true count, including zero |
| OD-010 | **Encyclopedia searches**: category words in the search box give curated lists | yes | the egg searches keep priority |
| OD-011 | **Achievement stories**: one line of story per achievement, in the Captain's Log and the Night Sky star's details | yes | no spoilers, never for secret achievements |
| OD-012 | **Legend lore**: the three legends' stories | yes | the owner's tone and concept art |

After these: the reviewed records (people, one world at a time), then the Star Gazer Lab, as the planner already
orders it.

## What the advisor notes suggested that this plan does not take

- **"Earth-like", "habitable zone tour":** the knowledge rule forbids "habitable" without an approved source. Tours
  use defined, derived terms ("Earth Analog" by its numbers, "Earth-like sunlight" from the starlight received)
  until reviewed sources say more.
- **"Research importance" scored for every world:** the significance classes already do this with stated reasons;
  a second score with no reason would be invented.
- **Free-text "Observatory AI" answers:** generated prose is exactly where invented facts come from. The dossier
  assembles sourced statements instead.
- **Explorer behaviour research:** the site promises no tracking (see `docs/cloud-demo/RESEARCH_CONTRIBUTION.md`).

## Decisions for the owner

1. Start with OD-001 (knowledge on the card) as proposed, or with the dossier preview (OD-005) in one go?
2. OD-002: add NASA's `ps` table as a source (more data in the monthly refresh)?
3. Expeditions and tours: do they earn achievements (new ids, a new Night Sky chapter), or only Captain's Log entries?
4. Tour names and the first three tours.
5. The legends' lore: tone, length, and who writes it (you, or drafts for you to edit).
