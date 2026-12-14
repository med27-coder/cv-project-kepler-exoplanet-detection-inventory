# Planner: what's next for the star map

Plans waiting to be built, in the suggested order. Each file has the details, concept art and the decisions
still open. (Merged into `main` in October 2026.)

## The roadmap in eras (29 November 2026; it replaces the three phases of 27 November)

1. **Collection Era** (done): the universe data, the map, planets, achievements, easter eggs, predictions,
   mysteries, the wardrobe and spacecraft. Plans 1 to 11 below.
2. **Explorer Era** (done): versioned saves, the Explorer Archive, the explorer profile and card, the favourite
   world, the motto, the Captain's Log, the prediction dashboard. [EXPLORER_JOURNEY.md](EXPLORER_JOURNEY.md) (13),
   [PLATFORM_HARDENING.md](PLATFORM_HARDENING.md) (14). Still open from it: the Explorer Registry and cloud sync
   (accounts, local only: [ACCOUNTS_AND_ACCESS.md](ACCOUNTS_AND_ACCESS.md), 12) and the Platform queue in
   [LOOP_BACKLOG.md](LOOP_BACKLOG.md).
3. **Knowledge Era** (now): the knowledge schema, the Researcher Journal, provenance, Star Gazer's notes,
   Colossus's reviews, scientific audits, knowledge reports, the World Coverage Dashboard.
   [KNOWLEDGE_FOUNDATIONS.md](KNOWLEDGE_FOUNDATIONS.md) (16), [KNOWLEDGE_AND_RESEARCHERS.md](KNOWLEDGE_AND_RESEARCHERS.md) (15).
4. **Star Gazer Lab** (next): photo uploads analysed in the browser, observation analysis, the observation
   journal, observation achievements (new ids).
5. **The Living Observatory** (later): Star Gazer conversations, the researchers' debates on the map, the
   Universe Enrichment Campaign, the Archivist, knowledge freshness.

**World Coverage Dashboard** (29 November 2026): how many of the map's worlds have each kind of knowledge
(computed, sourced numbers, Star Gazer's and Colossus's notes, a record started, approved facts, discovery
stories, reviewed by a person), counted from the files. It is the measurable path to the Living Observatory: in
every monthly knowledge report and run report, and `kb.py coverage`. On 29 November: computed 4,811 / 4,811,
reviewed 0 / 4,811.

**Milestone names (28 November 2026; names, not version numbers):** Explorer Identity (done in v1.9.9.2 and
v1.9.9.2.1) -> **2.9.9.4 Knowledge Foundations** (now) -> 2.9.9.5 Star Gazer Lab (beta) -> 3.0 The Living
Observatory. **Decision:** Knowledge Foundations precede Star Gazer Lab, because the knowledge schema, the
Researcher Journal, provenance, the similar-worlds engine, Star Gazer's notes and Colossus's analysis must exist
before observations can be integrated cleanly. After it: the **Universe Enrichment Campaign**, every world telling
its story (summary, discovery story, importance, facts, timeline, notes, sources, revision history), one reviewed
world at a time. **Decision (29 November 2026):** `knowledge-foundations` merged into `main`: it is core
infrastructure (tests pass, rollback protection, no player data touched, nothing published automatically) that
every later Knowledge, Star Gazer, Colossus and Observatory feature depends on, and keeping it apart would only
add merge risk. Next KF-010 to KF-014, then Star Gazer Lab (beta), then the Living Observatory.

The three layers they build: **the universe** (stars, planets, discoveries), **the explorer** (their journey) and
**the researchers** (Star Gazer, Colossus, later the Archivist).

## All plans

A plan that is fully built moves to [done/](done/), and keeps its row here.

| # | Plan | Status | Next step |
|---|---|---|---|
| - | [BACKGROUND.md](done/BACKGROUND.md): pixel night-sky page background | **done** (October 2026, `web/src/55-backdrop.js`) | - |
| 1 | [WORLDS_MOONS_AND_SCREENS.md](WORLDS_MOONS_AND_SCREENS.md): hidden spacecraft until named, "lost in orbit" empty screen, a loading screen (a rock with moons), dwarf planets + their moons, exomoon candidates, water worlds from published studies | **half built** (spacecraft as lights, LOST IN ORBIT, loading rocket, dwarf planets); decisions answered (18 Oct) | build exomoons and water worlds |
| 2 | [HIGHLIGHTS.md](HIGHLIGHTS.md): accurate, explained highlights (Kopparapu habitable zone, facts vs predictions, radius errors), 9 new filters, combined filters with a results list | planned, numbers measured; **decisions answered** (18 Oct) | confirm predictions default; data first, then an independent data audit |
| 3 | [ACHIEVEMENTS_V2.md](ACHIEVEMENTS_V2.md): 13 chapters as real constellations, 35 new achievements, planets up close, Project Hail Mary (Tau Ceti, secret Erid), "What the alien doing", comets/asteroids/UFO sky events, rewards and titles | planned, concept art done; **decisions answered** (18 Oct) | build in its 5 steps |
| 4 | [CONSTELLATIONS.md](done/CONSTELLATIONS.md): the constellation data (d3-celestial, BSD) and how figures draw | data checked; pairing superseded by #2 | built as part of #2 |
| 5 | [TROPHIES_AND_DATA.md](TROPHIES_AND_DATA.md): **version updates** (semantic versions, changelog, GitHub Releases, "what's new in vX"), Gaia-based planet sizes, star types and life stages, brown dwarfs, the trophy ladder (new **nebula** tier, the **universe cup** for secrets), unique trophies, levelled achievements (DWARF KING, DWARF STAR) | planned, references fetched; **decisions answered** (18 Oct) | **version updates built: v1.0.0** (18 Oct; CHANGELOG.md, the antenna announces releases) | the nebula tier and universe cup |
| 6 | [UNIVERSE_SECTORS.md](UNIVERSE_SECTORS.md): the observable universe in sectors, ◀ ▶ / ↑ ↓ to move: a zoom-out ladder (Kepler's field → neighbourhood → Milky Way → Local Group → Laniakea → the observable universe), then the whole sky in 12 sectors with every known exoplanet | **ladder built** (October 2026, `56-universe.js`) | **Universe Navigation 2.0** (section 8, 29 Nov): scales, a purpose line per screen, explore vs atlas, the cosmic address; decisions 8a and 8b open; then the whole sky in 12 sectors |
| 7 | [FLEET_CLOSEUPS.md](FLEET_CLOSEUPS.md): spacecraft hidden as flashing lights until named, animated close-ups (probes in space, robots on Mars, the Moon, Venus, Titan, a comet, an asteroid; active or mission ended), new robot easter eggs, special trophies (STILL ROLLING, HONOUR ROLL, FIRST FLIGHT, WORLDS TOUCHED) | flashing lights **built**; NASA's five Mars rovers **built** (v1.4 to v1.9); rover roster added (18 Oct, 17 rovers); Zhurong **built** (v1.9.8); Lunokhod 1 and Yutu-2 **built** (v1.9.9) with LUNAR DRIVERS and ROVER ROSTER | the other Moon rovers, then the small bodies |
| 8 | [STAR_GAZER_V4.md](STAR_GAZER_V4.md): **Colossus**, a giant-planet specialist beside V3 (which keeps the small planets); fixes giants and deep transits (stellar density check, transit shape, Gaia RUWE, difference images), explicit missing values, calibrated "not sure" band, optional TESS (V4.1); pre-registered, with a prospective test on NASA's future rulings | **Colossus failed; Colossus 2 (18 Oct): more giants found but miscalibrated, not adopted** (`docs/star-gazer/V4B_RESULTS.md`) | **V3.1 tested 18 Oct: failed** (both primary endpoints; `docs/star-gazer/V3_1_RESULTS.md`). V3 stays. Colossus 2 shown on the map as EXPERIMENTAL (v1.9.9.1) | **next: [COLOSSUS_3.md](COLOSSUS_3.md)** (plan, 21 Oct): fix its calibration first, then new evidence; registration before training |
| 9 | [SKY_EVENTS_DRAFTS.md](done/SKY_EVENTS_DRAFTS.md): the UFO crossing space (a rare version with a passing asteroid, WHAT WAS THAT?), asteroids, comets and meteors drawn after real photos | **comets, asteroids and the UFO built** (v1.1.0, 18 Oct); **meteors built both ways** (v1.9.9: catchable from the ISS, the page background) | done |
| 10 | [COMMIT_IDENTITY.md](COMMIT_IDENTITY.md): only the med27-coder account can change the project (signed commits, rulesets, push protection) | research notes | later, when the user is ready |
| 11 | [LOOP_BACKLOG.md](LOOP_BACKLOG.md): the unattended loop's work list | in progress | top item first |
| 12 | [ACCOUNTS_AND_ACCESS.md](ACCOUNTS_AND_ACCESS.md): accounts and access (IAM): log in with a proxy account and your progress loads in any browser; roles (visitor, player, tester, owner); a landing page with sign up; Supabase chosen | decisions taken (17 Nov: the suggested answers); **step 1 built, local only**: the database (Supabase) with 52 tests, run in CI; the catalog of achievement and easter-egg ids; pilots renamed explorers (28 Nov); the owner's script (tester accounts, backup, restore); the threat model and go-online checklist ([THREAT_MODEL.md](../star-map/THREAT_MODEL.md)) | sign up / sign in / sync in the page: **needs a choice** (the page's security policy must allow the Supabase address) |
| 13 | [EXPLORER_JOURNEY.md](EXPLORER_JOURNEY.md): the explorer's journey (from the user's roadmap notes): keep the game as it is; add versioned saves, a Captain's Log and a prediction dashboard (no account needed), an explorer profile and card, the Explorer Registry (the accounts), Star Gazer's contextual notes, long-term achievement families | **partly built** (27-28 Nov): versioned saves, the Explorer Archive, the prediction dashboard (live); Captain's Log (preview, `?log`); structured transmissions | the explorer profile (D2) **live** in v1.9.9.1.3, the explorer card (star card 2) in v1.9.9.1.4; the favourite world waits for a choice |
| 14 | [PLATFORM_HARDENING.md](PLATFORM_HARDENING.md): the platform (from the user's overnight note): landing page second version, Explorer Registry UX, the security checklist against what exists, email vs the no-email decision, architecture, a safe overnight queue (LOOP_BACKLOG.md) | **overnight queue done** (27-28 Nov): landing v2 (preview, `?landing`), the database tests in CI, the threat model | going online: the checklist in THREAT_MODEL.md, when the user decides |
| 15 | [KNOWLEDGE_AND_RESEARCHERS.md](KNOWLEDGE_AND_RESEARCHERS.md): knowledge freshness with an evidence hierarchy (NASA changes data, papers need review, forums only suggest), a review queue in the repository, a knowledge report in the monthly refresh; Star Gazer and Colossus as the observatory's researchers, speaking only from real data; ASK STAR GAZER as a menu, then guarded conversations; the debates; the Researcher's Journal; Universe Enrichment | frameworks built (28 Nov): `knowledge/` (now Knowledge Foundations, 16), and the knowledge report in the monthly refresh; decisions taken: 1 hybrid (generated, a person merges) and 2 forums later (28 Nov), 4 menu first | **decisions 3, 5** open; then the first reviewed worlds |
| 16 | [KNOWLEDGE_FOUNDATIONS.md](KNOWLEDGE_FOUNDATIONS.md): the knowledge schema, provenance, review queue, Researcher Journal, debates, similar worlds, significance, Star Gazer's notes and Colossus's analysis for every world (KF-001 to KF-014), with a run that validates and rolls back | **Sprints 1 and 2 merged** (29 Nov, KF-001 to KF-009: infrastructure, decided to live on `main`); **Sprints 3 and 4 built** on the branch `knowledge-sprint-3` (KF-010 to KF-014, the World Coverage Dashboard) | merge when the user approves; then the first reviewed worlds and showing the knowledge on the map |
| 17 | [OBSERVATORY_DEPTH.md](OBSERVATORY_DEPTH.md): from a planet database to an observatory (advisor notes, 4 Dec): the generated knowledge reaches the world card first (none of it is on the page yet), then NASA's per-paper history (`ps` table), world timelines, measurements with their error bars and disagreements, the research dossier, the relationship graph, expeditions, guided tours, the Research Journal page, encyclopedia searches, achievement stories, legend lore | plan | the owner's 5 decisions at its end; then OD-001 |
| 18 | [../star-gazer/MODELS.md](../star-gazer/MODELS.md): four specialist models, each numbered on its own (V4 = Colossus 1, V4b = Colossus 2), and the statistical standard every claim follows; **Kestrel** (faint, rarely seen planets the pipeline never flagged) and **Nomad** (free-floating planets, by microlensing) | Colossus 3a run (13 Dec): not adopted (giants inconclusive, non-inferiority passed; [results](../star-gazer/COLOSSUS_3A_RESULTS.md)); Kestrel audit part 1 done; Nomad protocol written, its microlensing data collected (OS-7) ; Colossus 3b chosen (13 Dec): phases 2 to 4 done ([GIANT_FAILURES.md](../star-gazer/GIANT_FAILURES.md), [GAIA_RADII_AUDIT.md](../star-gazer/GAIA_RADII_AUDIT.md), [BINARY_NEGATIVE_AUDIT.md](../star-gazer/BINARY_NEGATIVE_AUDIT.md)); pilots done 13 Dec: timing-corrected folding earned, difference images and extra binary negatives not ([DIFF_IMAGE_PILOT.md](../star-gazer/DIFF_IMAGE_PILOT.md), [TIMING_PILOT.md](../star-gazer/TIMING_PILOT.md), [BINARY_DEPTH_PILOT.md](../star-gazer/BINARY_DEPTH_PILOT.md)) | Colossus 3b program: owner/person review of the 19 conflicting giants; phases 6 and 7 done 14 Dec ([GAIA_BINARITY_AUDIT.md](../star-gazer/GAIA_BINARITY_AUDIT.md): not earned; [TESS_GIANTS_AUDIT.md](../star-gazer/TESS_GIANTS_AUDIT.md): earned); next the 3b registration; Kestrel audit part 2; the Nomad study |
| 19 | [STAR_GAZER_ACCURACY.md](STAR_GAZER_ACCURACY.md): improving Star Gazer from the cases where NASA and it disagree (12 Dec): explain every strong disagreement, freeze a hard-case set, then a Star Gazer 4 registered with Gaia-uniform star values | plan; first audit done ([AUDIT_NASA_DISAGREEMENTS.md](../star-gazer/AUDIT_NASA_DISAGREEMENTS.md)) | a person reviews the top 100 disagreements; the hard-case set |
| 20 | [OBSERVATORY_SOURCES.md](OBSERVATORY_SOURCES.md): collecting what NASA makes public, with credit where it is due (12 Dec): Wikipedia only as a pointer to the NASA source it cites; discovery credit on every world (OS-1); then naming credit, moons and their discoverers, spacecraft facts, observations across missions (OS-2 to OS-8) | OS-1 to OS-7 built (discovery and naming credit, snapshot fingerprints, moons and their discoverers, spacecraft records, observations across missions, microlensing data for Nomad); planet profiles built (12-13 Dec); decisions answered | OS-8 the wider universe (deferred until the UNIVERSE view can show it) |
| 21 | [HUMAN_EXPLORATION.md](HUMAN_EXPLORATION.md): the human exploration layer (13 Dec): spacecraft of every country and company that explored beyond Earth orbit, found the map's worlds or hold a first (not every satellite), the space programmes and launch sites (GCAT, NSSDCA, Horizons), about 15 debris events, six images per craft copied or linked by licence, and launch-site easter eggs (HX-1 to HX-6) | import pipeline, image rules and debris events built as data (13 Dec); HX-1 the discovery telescopes built (14 Dec) | the owner answers its four questions; a person reviews the 8 queued matches and the debris reasons |
| - | [BADGES_AND_ICONS.md](done/BADGES_AND_ICONS.md) | done (October 2026) | - |
| - | [TATOOINE_AND_PROPHET.md](done/TATOOINE_AND_PROPHET.md) | done (October 2026) | - |

Concept art: `pixel-art/concepts/` (`scripts/starmap/draft_concepts.py`), references in `pixel-art/references/`.

## Tools and housekeeping

| Item | Status | Next step |
|---|---|---|
| **Pixel reader keeps translucency** (the `read_pixel_art` mod, kept outside this repo): today a cell under 50% opacity becomes fully transparent and one above becomes solid, so glows, glass and smoke are lost. Planned: keep each cell's real opacity in `native.png` and the preview, colours with opacity in the palette and `grid.txt` legend (8-digit hex, e.g. `#5f6fbf66`), near-equal opacities merged like near-equal colours, and a known half-transparent sprite added to its accuracy bench. Translucency already blended into a flat image (JPEG, screenshot) can't be separated from its background; it reads as the blended colour. | planned (2 Nov), about an hour | build when the user says go |
| **Private workshop repo** for plans while they're decided, egg spoilers, the cheat sheet and unready drafts; this repo stays public (free GitHub Pages needs it). Kept as a sibling folder, not a submodule. Never in either repo: keys, account passwords, the user's inspiration images, other local-only work. | suggested (2 Nov) | the user decides; also whether `plan/1.9.9.2` moves there |
| Running V3 without retraining: the model is only in the repo encrypted; publish it openly or host the demo on a Hugging Face Space | open question (2 Nov) | the user decides |

Still open (user): back up `.secrets/star_gazer.key`; GitHub Dependabot security updates and 2FA; finish the history purge (the "Protect main" rule must be paused for one push).
