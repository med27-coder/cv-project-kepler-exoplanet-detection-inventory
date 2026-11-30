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
| **2.9.9.4 Knowledge Foundations** (done, 29 Nov: on `main`, released to players as v1.9.9.2.2 "Explorer Intelligence") | this plan |
| 2.9.9.5 Star Gazer Lab (beta) (next) | analyse a sky photo in the browser (the photo never leaves the device): possible bright stars and patterns with confidence scores, observation history, journal entries; never a discovery claim. The id `first-light` is taken, so its achievements need new ids (suggested in the notes: Sky Watcher, Pattern Hunter, Amateur Astronomer, Through the Telescope) |
| 2.9.9.6 Researcher Journal UI | the journal on the map: NASA's updates, debates, settled predictions, knowledge changes |
| 2.9.9.7 Universe Enrichment, wave 1 | the first reviewed worlds, shown on their cards |
| 2.9.9.8 Knowledge Freshness Dashboard | the World Coverage Dashboard and the audits, for explorers to see |
| 3.0 The Living Observatory | Star Gazer interactions, Colossus reviews, the Researcher Journal, Universe Enrichment, knowledge freshness, the observation archive, a living scientific history |

The user's roadmap, locked 29 November 2026. The aim it states: not more planets, but making the 4,811 worlds
already on the map feel alive, understandable and memorable.

## What runs on its own, what is drafted, what needs a person (29 November 2026)

| Category | What | Status |
|---|---|---|
| A: safe, unattended (a run writes files and a report; a person merges) | recompute similar worlds, significance, Star Gazer's notes, Colossus's reviews; validate sources, schemas, orphans, references, consistency; the knowledge tests; the World Coverage Dashboard, debate counts, knowledge growth; the audit and revisions; README numbers | built: `run_foundations.py --tests`, `kb.py check`, `kb.py coverage`, `audit.py`, `knowledge_report.py --revisions`, in the monthly refresh |
| A, in the browser only | the explorer's pace, achievement distribution, prediction performance | built: the profile's pace row, collection bars, prediction dashboard; nothing leaves the browser |
| B: drafts only, never merged automatically | discovery story drafts, Star Gazer and Colossus content drafts, the monthly Observatory Report | not built: drafts would go to `knowledge/queue/` as `pending` facts, each with its source; a draft without a source is not written |
| C: the long-term mission | the Universe Enrichment Campaign, measured by the coverage dashboard | started: computed 4,811 / 4,811, reviewed 0 / 4,811 |
| Never automatic | publishing, approving a scientific fact, renaming a planet, changing achievements or easter eggs, lore, player data | enforced: runs never commit; `kb.check` refuses unsourced or suggestion-only approved facts; runs never touch `web/src/` or saves |

## The rules (the user's safety rules)

1. Never overwrite approved knowledge: a change is a proposed revision.
2. Never auto-publish: a run writes files, a report and queue items; a person merges.
3. NASA data may update records; papers go through review; forums and players only suggest.
4. Never delete: deprecated, superseded, archived.
5. No scientific claims: derived calculations, comparisons and similarity scores only, unless an approved source
   says more.
6. No player data is touched.

## Status

Sprints 1 and 2 merged into `main` on 29 November 2026 (core infrastructure: see the decision in the planner);
Sprints 3 and 4 built on the branch `knowledge-sprint-3` the same day, not yet merged:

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
| KF-010 Monthly knowledge report | **built** | `knowledge_report.py` now runs after `run_foundations.py` in the monthly refresh: NASA's rulings with Star Gazer's and Colossus's calls, each model's record over every settled call (from the journal), debates opened and settled, worlds newly given a significance class, approved facts added, the World Coverage Dashboard |
| KF-011 Scientific audit | **built** | `audit.py`: the exported data against a fresh query of NASA's confirmed-planet table, matched by host name, then star position, then name or period; changed, missing and dropped values, Kepler planets the map lacks, confirmed planets NASA no longer lists; a report in `knowledge/reports/audits/`, also run monthly. Only what the map takes from that table is judged (the KOI table's radius, period and temperature are counted, not judged). First run (29 Nov): 2,821 planets matched, 5 values changed at NASA since the October export, 1 missing, 13 confirmed planets to check |
| KF-012 Revision history | **built** | `knowledge_report.py --revisions` (monthly): one applied revision per changed value (status, radius, period, temperature, starlight, mass, discovery year, eccentricity), before, after, source and why, matched by KOI id through renames, append only, in `knowledge/revisions/YYYY-MM.json`; `kb.py check` validates them |
| KF-013 Achievement metadata | **built** | `web/src/48e-achievement-meta.js`: difficulty (the trophy tier), category (the group), related worlds, related achievements, next steps (chains and siblings, never a secret one); the profile's SUGGESTED NEXT now prefers the next step of one already earned. Not built: rarity among explorers, which needs the account database's counts (not online) |
| KF-014 Explorer statistics | **built** | `explorerStats()` in `49h-profile.js`, a pace row on the profile: active days over days since the first find, finds per active day, finds in the last 30 days, favourite group, stars seen per day. From the dated parts of the saved progress only; nothing leaves the browser. Sessions are not stored, so there is no per-session figure |
| World Coverage Dashboard | **built** | `kb.coverage()`, `kb.py coverage`, in the run report and the monthly report |
| Showing it on the map | not yet | the export reads approved facts and the generated parts for each world's card |

## One change from the notes

The notes suggest an empty template file for every world. The engines compute the generated parts for all 4,811
planets and candidates in three files instead, and a world gets its own record only when a person writes a fact
for it (`enrich.py "<world>" --write`). Thousands of empty files would add nothing to review and make every diff
harder to read; the record shape is the same either way.
