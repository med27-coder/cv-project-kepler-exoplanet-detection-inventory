# Knowledge: what the map knows about each world, and where it comes from

Knowledge Foundations ([docs/plans/KNOWLEDGE_FOUNDATIONS.md](../docs/plans/KNOWLEDGE_FOUNDATIONS.md)): the
structure that lets the map say why a world matters, where each fact came from and how far to trust it. This
folder is universe data. It never goes in the players' database.

## The rule: NASA changes the data; everything else is reviewed; nothing is invented

| Trust level | Sources | What it may do | Review |
|---|---|---|---|
| `auto` | the NASA Exoplanet Archive and the Kepler archive, official mission data, values computed from them, the project's own models' scores (as scores) | the numbers, statuses and rulings; the generated comparisons and notes | none: the monthly data refresh brings them, by pull request |
| `review` | peer-reviewed papers, ESA, JPL | stories, history, why scientists care | a person reads the source before a fact is approved |
| `suggestion` | forums, community sources, player submissions | ideas for the review queue only | never the source of an approved fact |

Every fact carries its **provenance**: its source (an id in [sources/registry.json](sources/registry.json)), a
confidence (high, medium or low), a review status (pending, approved, rejected, needs-research) and the dates it
was added and last reviewed. Nothing is deleted: a fact or source that no longer holds moves to deprecated,
superseded or archived. Generated text may state only derived numbers, comparisons and scores: never "habitable",
"contains life" or "scientists believe" without an approved source.

## The folders

| Folder | What it holds | Written by |
|---|---|---|
| [schema/](schema/) | the JSON Schemas: `planet` (PlanetKnowledge, with the fact shape), `source`, `journal`, `revision`, `debate` | a person |
| [sources/](sources/) | the source registry: id, name, type, link, trust level, last reviewed, status | a person |
| `planet-knowledge/` | one reviewed record per world (`kepler-22-b.json`), facts with provenance; none written yet | a person, by pull request |
| [templates/](templates/) | `planet.json`, the empty record (`enrich.py "<world>" --write` starts one) | a person |
| `generated/` | `history.json` (each confirmed planet's discovery, its discovery credit (method, facility, telescope, instrument) and every published solution from NASA's per-paper `ps` table, by `fetch_history.py`), `observations.json` (which missions observed each world: Kepler's searched quarters, TESS's sectors and follow-up from ExoFOP-TESS, its star in Gaia DR3, by `fetch_observations.py`), `microlensing.json` (the archive's microlensing planets, data for the Nomad study; bound planets only, by `fetch_microlensing.py`), `similar-worlds.json`, `significance.json`, `notes.json` (Star Gazer's notes, Colossus's reviews, the Earth Similarity Index, giant classes) for every planet and candidate on the map | `run_foundations.py` only |
| `researcher-journal/` | the scientists' history, one file a month: NASA's rulings, each model's settled predictions (append only) | `run_foundations.py`, from real changes |
| `debates/` | candidates where Star Gazer and Colossus disagree; NASA's ruling settles each one, once | `run_foundations.py` |
| `revisions/` | the before and after of each change, one file a month (proposed for reviewed knowledge, applied for NASA's values), with its source and why | `knowledge_report.py --revisions`, in the monthly refresh |
| `snapshots/` | each downloaded NASA table's fingerprint per refresh: read date, rows, columns, SHA-256, and which rows were added, removed or changed (OS-3) | `fingerprint.py`, in the monthly refresh |
| `reports/runs/` | each run's report: what it computed, the World Coverage Dashboard, its checks, open items for a person | `run_foundations.py` |
| `reports/audits/` | the scientific audit: the map's data against a fresh query of NASA's table (changed, missing, dropped values; planets to check) | `audit.py`, in the monthly refresh |
| [queue/](queue/) | suggestions waiting for a person | anyone |

## The commands

```powershell
.venv\Scripts\python scripts\knowledge\run_foundations.py            # compute, validate, swap in (or roll back)
.venv\Scripts\python scripts\knowledge\run_foundations.py --dry-run  # compute and validate only
.venv\Scripts\python scripts\knowledge\run_foundations.py --tests    # and run the knowledge tests, restoring on failure
.venv\Scripts\python scripts\knowledge\kb.py check                   # validate everything here
.venv\Scripts\python scripts\knowledge\kb.py coverage                # the World Coverage Dashboard
.venv\Scripts\python scripts\knowledge\export_knowledge_web.py       # the generated knowledge for the world cards (web/data/knowledge/; --check)
.venv\Scripts\python scripts\knowledge\audit.py                      # the scientific audit (queries NASA; --cached, --print)
.venv\Scripts\python scripts\knowledge\knowledge_report.py           # the monthly report (--revisions records the changes)
.venv\Scripts\python scripts\knowledge\kb.py show "Kepler-442 b"     # one world's composed record
.venv\Scripts\python scripts\knowledge\enrich.py "Kepler-22 b"       # a readable preview of its computed fields
```

A run takes a snapshot (its id, the commit, a hash of the reviewed folders and of the map's data), builds every
output in a staging copy, and swaps it in only if the map's data is complete, every record passes `kb.py check`
and the reviewed folders are unchanged; otherwise it keeps the last good files and writes a `-FAILED` report. It
never commits: a person reads the diff and merges.

## How a world's page grows

1. `enrich.py "<world>" --write` starts its record, with no facts.
2. A person writes facts one section at a time (summary, discovery story, scientific importance, interesting
   facts, research timeline, Star Gazer's and Colossus's reviewed notes), each with its source id, `pending`.
3. A pull request; a person checks every fact against its source and marks it `approved` with the date; merge.
4. Later (not built yet), the map's export reads the approved facts and the generated parts and shows them on the
   world's card.
