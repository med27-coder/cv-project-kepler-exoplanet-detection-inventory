# Knowledge Foundations (milestone "2.9.9.4")

The user's notes of 28 November 2026 (the KF-001 to KF-014 spec, the overnight workstreams and the autonomous run
plan). Milestone names are names, not version numbers: releases keep counting one step at a time (1.9.9.2.1,
1.9.9.2.2, ...). The detailed background is [KNOWLEDGE_AND_RESEARCHERS.md](KNOWLEDGE_AND_RESEARCHERS.md).

## Decision: Knowledge Foundations before Star Gazer Lab (28 November 2026)

The user's choice, twice confirmed: the knowledge schema, the Researcher Journal, provenance, the similar-worlds
engine, Star Gazer's notes and Colossus's analysis come first, because Star Gazer Lab's observations need them
(where results are stored, how confidence is explained, how sources are recorded, how journal entries are made).

| Milestone name | What |
|---|---|
| Explorer Identity (done, v1.9.9.2 and v1.9.9.2.1) | profile, explorer card, favourite world, motto, Captain's Log, prediction dashboard, Explorer Archive |
| **2.9.9.4 Knowledge Foundations** (now) | this plan |
| 2.9.9.5 Star Gazer Lab (beta) | analyse a sky photo in the browser (the photo never leaves the device): possible bright stars and patterns with confidence scores, observation history, journal entries; never a discovery claim. The id `first-light` is taken, so its achievements need new ids (suggested in the notes: Sky Watcher, Pattern Hunter, Amateur Astronomer, Through the Telescope) |
| 3.0 The Living Observatory | the map, the researchers and the explorers growing with NASA's data |

## The rules (the user's safety rules)

1. Never overwrite approved knowledge: a change is a proposed revision.
2. Never auto-publish: a run writes files, a report and queue items; a person merges.
3. NASA data may update records; papers go through review; forums and players only suggest.
4. Never delete: deprecated, superseded, archived.
5. No scientific claims: derived calculations, comparisons and similarity scores only, unless an approved source
   says more.
6. No player data is touched.

## Status

Built on the branch `knowledge-foundations` (28-29 November 2026), not yet merged:

| Item | Status | Where |
|---|---|---|
| KF-001 Knowledge schema | **built** | `knowledge/schema/planet.schema.json` (PlanetKnowledge), `kb.compose()` joins reviewed and generated parts |
| KF-002 Provenance | **built** | `source.schema.json`, `knowledge/sources/registry.json` (7 sources), the fact shape; `kb.check()` refuses facts without source, confidence or review status |
| KF-003 Review queue | **built** | fact states pending, approved, rejected, needs-research (+ deprecated, superseded, archived); trust levels auto, review, suggestion; `knowledge/queue/` |
| KF-004 Researcher Journal | **built** (storage and generation) | `journal.schema.json`, `knowledge/researcher-journal/YYYY-MM.json`: RECLASSIFICATION and PREDICTION_SETTLEMENT from NASA's rulings, append only. No rulings recorded yet since 14 October, so it is empty |
| KF-005 Debates | **built** | `debate.schema.json`, `knowledge/debates/debates.json`: 51 open, settled once by NASA's ruling |
| KF-006 Similar worlds | **built** | closest radius, orbit, temperature, measured mass, star type (one planet per star), and overall; `generated/similar-worlds.json` |
| KF-007 Significance | **built** | Earth Analog (Earth Similarity Index, Schulze-Makuch et al. 2011), Historic Discovery, Rare Giant, Unusual Orbit, Interesting Candidate computed; Famous World and Research Landmark only from approved facts tagged so |
| KF-008 Star Gazer notes | **built** | explorer, science, discovery, historical (its own call against NASA's ruling) |
| KF-009 Colossus analysis | **built** | giant classes (gas giant, hot / warm Jupiter, cold giant, super-Jupiter, puffy world), size against Neptune and Jupiter, comparable giants, two-star and five-planet systems |
| Question menu | **built** (data) | `engines.questions()`: why it matters, what is unusual, similar worlds, what Colossus thinks |
| Run with rollback | **built** | `run_foundations.py`: snapshot, staging, validation, swap or roll back, a report per run |
| KF-010 Monthly knowledge report | partly: `knowledge_report.py` already writes the monthly pull request's report | next: add model accuracy, journal and debates to it |
| KF-011 Scientific audit | not yet | compare the map's data with a fresh NASA query (TAP), report drift, missing and stale values |
| KF-012 Revision history | schema only (`revision.schema.json`) | write before/after records from the monthly refresh |
| KF-013 Achievement metadata | not yet | difficulty, rarity, category, related worlds, suggested next (the profile already computes a suggested next) |
| KF-014 Explorer statistics | not yet | from the saved progress, in the page (no player data leaves the browser) |
| Showing it on the map | not yet | the export reads approved facts and the generated parts for each world's card |

## One change from the notes

The notes suggest an empty template file for every world. The engines compute the generated parts for all 4,811
planets and candidates in three files instead, and a world gets its own record only when a person writes a fact
for it (`enrich.py "<world>" --write`). Thousands of empty files would add nothing to review and make every diff
harder to read; the record shape is the same either way.
