# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Two projects share this repo: **Star Gazer**, a Kepler exoplanet classifier (Python, TensorFlow), and the
**Kepler Star Map** (`web/`), a static pixel-art site on GitHub Pages that also hosts a collecting game.

## Environment and commands

Windows, Python venv at `.venv` (use `.venv/Scripts/python`, not `python`). The Bash tool is Git Bash.

```powershell
.venv\Scripts\python -m pytest -q                                   # everything (~2 min; browser tests need Playwright Chromium)
.venv\Scripts\python -m pytest -q tests/test_web_data.py::test_resolutions   # one test
.venv\Scripts\python -m ruff check .
.venv\Scripts\python -m mypy src/kepler_cnn scripts app.py           # "KeyError ..." from mypy = corrupt cache: delete .mypy_cache
.venv\Scripts\python scripts\starmap\build_web.py                    # after ANY edit in web/src/ (then --check)
.venv\Scripts\python -m http.server 8000 --directory web             # view the site locally
.venv\Scripts\streamlit run app.py                                  # the Star Gazer demo (Streamlit; tests use its AppTest)
.venv\Scripts\python scripts\pipeline\run_pipeline.py --list         # V3 ML pipeline steps (--from <step> resumes)
npx supabase@2.122.1 start | test db | db reset | stop             # player accounts, local only (needs Docker Desktop running)
```

Player accounts (`docs/plans/ACCOUNTS_AND_ACCESS.md`): `supabase/migrations/` is the database (tables, row-level
security, the sign-up check and the only write paths, `save_progress` and friends); `supabase/tests/` are its pgTAP
tests; `scripts/accounts/manage.py` the owner's commands (passwords and `backup`s only ever to `.secrets/`; run `backup` before `db reset`, which erases the accounts). Local only so far:
nothing is online. The local keys `supabase start` prints are Supabase's public demo keys.

CI (`.github/workflows/tests.yml`) runs ruff, mypy, pytest with coverage, `build_web.py --check` and
`node --check web/starmap.js`. Dependencies are hash-locked (`requirements*.lock`, regenerated with
`scripts/tools/lock_requirements.py`; never let it bump unrelated pins silently).

Tooling: the project enables Anthropic's `pyright-lsp`, `typescript-lsp`, `security-guidance`, `frontend-design`,
`claude-md-management` and `claude-security` plugins
(`.claude/settings.json`; configs: `[tool.pyright]` in `pyproject.toml`, root `jsconfig.json`), so edits come back
with diagnostics. Pyright is advisory (8 known numpy/pandas typing quirks); mypy is the type check of record.
The GitHub CLI (`gh`) is installed: use `gh run list` / `gh run view --log-failed` for CI.
Hooks (`.claude/hooks/`, wired in `.claude/settings.json`): `guard_secrets.py` (Bash and PowerShell) reads git commands as a
shell does and refuses staging the key folder or key, pem and env files, `commit --no-verify`, and redirecting the
hook; `precommit_secrets.py` is the git pre-commit hook that checks the real index on every commit (install once
per clone with `--install`); CI fails if a secret is ever tracked (`tests/test_repo_hygiene.py`); `check_web.py` rebuilds `web/starmap.js` after every edit
in `web/src/` and reports a syntax error at once. `/release [minor|patch|major] [notes]` (`.claude/commands/release.md`)
runs the whole release routine below.

Shell gotcha: heredocs passed through the Bash tool mangle backslashes and some quotes. For multi-line Python
patches, write a script file (scratchpad) and run it, or use the Edit tool.

## The ML side (Star Gazer V3)

- `src/kepler_cnn/` is the installed package (`pip install --no-deps -e .`); shared logic lives here, not in
  scripts. Flow: `views.py` (all-quarter light curves -> global/local/odd/even/secondary/centroid views) ->
  `star_gazer.py` (catalog features, star-grouped split, hybrid model, evaluation) -> `training.py` (variants,
  checkpoints, scoring; used by the pipeline, cross-validation and ablation scripts).
- `scripts/` is grouped by job: `pipeline/`, `starmap/`, `experiments/`, `data/`, `accounts/`, `knowledge/`, `tools/` (see `scripts/README.md`).
- `knowledge/` is the knowledge about each world (sources on every fact; nothing invented): reviewed records in `planet-knowledge/` are written only by people; `scripts/knowledge/run_foundations.py` regenerates `generated/`, the journal and debates (validates, rolls back on failure, never commits). See `knowledge/README.md`.
- The trained model (`models/v3/`) and detailed results (`results/v3/`) are git-ignored and committed only
  encrypted in `secure/` (`scripts/tools/secure_artifacts.py unlock|lock|verify`, key `.secrets/star_gazer.key`,
  never committed). `results/v3_public/` holds the few published outputs.
- **V3's design is frozen**: never tune or pick variants on the test split (`docs/star-gazer/AUDIT_V3.md`). The headline
  estimate is the 5-fold star-grouped CV.
- `README.md` is generated from `build/readme/README.template.md` (git-ignored) by `fill_readme.py`: edit both.

## The star map (`web/`)

**Data, all generated (never hand-edit `web/data/`):**
- `scripts/starmap/export_starmap.py` builds `data/systems.js` (the index loaded up front, budget 400 KB),
  `data/details/NN.js` (32 lazily loaded chunks) and `data/resolutions.js`. Sources: the KOI table
  (`kepler_cnn` catalog), NASA `pscomppars` (matched to KOI stars **by position**, since NASA renames hosts),
  `keplernames` (Kepler IDs; extra systems found outside the KOI list, e.g. Kepler-16), TESS TOIs, Gaia, and
  Star Gazer scores. `resolutions.js` records candidates NASA confirms or rejects, dated when first seen.
- Other generators: `fetch_spacecraft.py` (JPL Horizons), `scripts/knowledge/fetch_moons.py` (`data/moons.js`, JPL's moons and their discoverers), `scripts/knowledge/fetch_craft_facts.py` (`data/craft-facts.js`, NSSDCA craft records; no e-mails), `make_earth_map.py`, `fetch_references.py` (NASA
  photos -> `pixel-art/references/` and `web/gallery/`; images credited to ESA are **linked, never copied**),
  `export_pixel_art.py` (sprites -> `pixel-art/`). A monthly workflow (`data-refresh.yml`) opens a PR with fresh data.

**Page code:** `web/src/*.js` are concatenated in filename order into one IIFE, `web/starmap.js`.
- All parts share one scope: a function name declared twice silently keeps the later one (check with grep before
  naming a new function). Function declarations are hoisted across parts, but `const`s are not: code that runs at load and calls into a
  later part must be deferred with `queueMicrotask`.
- Roles: `30c-planet.js` the planet profile (click a planet: picture, measurements, names, dossier; BACK and the arrows); `30d-water-moons` the water worlds and candidate moons (only from named studies; density pairs NASA's mass with `mass_radius`, never the KOI radius); `30e-moon-page` a round moon's own page (OPEN in its planet's moon list; `data/solar.js` from `scripts/knowledge/build_solar_system.py`, NASA's lines quoted word for word and checked; a moon gets a page only once it has them), `30f-moon-art` the round moons' art grids (generated by `scripts/starmap/make_moon_art.py` from NASA's photos in `pixel-art/references/`; drafts `pixel-art/concepts/draft_<moon>.png` go to the owner first), `30h-moon-visit` IF YOU COULD GO THERE on a moon's page (arithmetic on the moon's and its planet's measured values only; no temperature or air where the data has none), `30i-links` ON THE WAY (craft still travelling to a world, from each mission's page via `NEXT_MISSIONS` in `build_solar_system.py`; an egg craft stays ???) and a moon page's links to its sibling moons, `30g-flight-log` a world's FLIGHT LOG on its profile and moon page (every craft GCAT records reaching it, from `data/explorers.js`; GCAT's own words on how a trip ended, never "landed" for a craft that missed). `40-home.js` `lookup()` routes searches (easter eggs before the catalog). `48-gallery.js` owns progress,
  achievements and easter eggs. `48b-predictions`, `48d-models` (the Star Gazer / Colossus pages and score switch), `48c-egg-facts` (each egg's fun facts and why it's here; every egg needs one), `48e-achievement-meta` (related achievements and next steps; never a secret one), `49-ranks` (emblems, badges, header), `49b-trophies`,
  `49c-ui`, `49d-connect` add on to it; `49e-thanks` is the antenna's thank-you note. `49f-landing` is the welcome screen, shown on every visit over whatever link was opened (under tests only with `?landing`; sign-in greyed out, guests only), the campsite scene `49l-campsite` draws, then the tour; `49g-log` is the Captain's Log, `49h-profile` the explorer profile (favourite world, motto), `49i-night-sky` the NIGHT SKY tab (achievements as stars in real constellations, `data/sky.js` from `make_constellations.py`; unfound secrets never shown; REAL SKY and LEGENDS), `49m-tours` the TOURS tab (guided tours and the daily expedition, `data/tours.js` from `scripts/knowledge/export_tours.py`; each tour a stated rule over the map's data), `49n-journal` the RESEARCH tab (the Research Journal: each model's dated predictions and record, the debates, the journal's entries; `data/journal.js` from `scripts/knowledge/export_journal.py`), `49o-app` the installable app (GET THE APP: IPHONE or ANDROID; registers `web/sw.js`, the network-first offline worker; `web/manifest.webmanifest`, icons from `make_app_icons.py`), `49k-legends` the legends (Star Gazer, Colossus, the Explorer: original figures made of achievement stars, never secret ones). `56-universe.js` is the UNIVERSE view (sectors on their own canvas); `47b-dwarfs` the dwarf planets;
  `47c-astronaut` the lost astronaut and outfits, `47d-martian` the Mars farm, `47e-rovers` the Mars rovers at work, `47f-hubble` Hubble on its orbit, `47g-tauceti` Tau Ceti and the Hail Mary, `47h-moon` the Moon rovers (their entries join `ROVERS`), `47i-telescopes` the discovery telescopes, `47j-launch-sites` the launch-site eggs, `47k-roadster` the Tesla Roadster, `47m-moon-eggs` the round moons as hidden eggs (a search opens the moon's page; a moon joins once it has one), `47n-outer` the OUTER SOLAR SYSTEM page (the Kuiper Belt, scattered disk and detached objects in NASA's words; finds still being checked labelled TENTATIVE or CANDIDATE with their studies' dates; all from `data/solar.js`), `47l-explorers` the EXPLORERS page (every craft beyond Earth orbit; an egg craft's name stays hidden until found) (anything a `#hash` search needs must load before `50-wiring`). `60-loop.js` is the only animation loop (it stops when idle or hidden;
  every drawing hooks into it).
- **Strict CSP**: no inline scripts, styles or `style=` attributes in HTML strings (set `el.style` from JS);
  escape every interpolated value with `esc()`.
- The canvas pixel font (`GLYPHS` in `20-system.js`) has only A-Z, digits, space and `. - / ? % : ,`.
- **Saved progress** lives in `localStorage` key `starmap.progress.v1`. Achievement and easter-egg ids must
  never be renamed or removed (`SHIPPED_IDS` in `tests/test_web_data.py`); add new ids there, and run
  `scripts/accounts/build_catalog.py` (the account database's catalog migration; a test fails until you do).
- **Saved journeys** (tours, expedition, expeditions, moons) have their rules twice: the page's `// parity:` block in
  `48-gallery.js` (`JOURNEY_LIMITS`, `realDay`, `fitJourneys`, which every merge and save runs) and the database's
  `journey_ok`. Change both together, never a third copy at a write site, then run
  `scripts/accounts/build_journey_cases.py` (CI's database job saves every page-shaped case). A new rule must cover
  all four ways in: a value the page makes, a merge or import, a save, and rows already stored.
- Browser tests (`tests/test_browser.py`, Playwright) run on a fixed clock (time-of-day achievements), and
  `navigator.webdriver` skips the first-visit tour. Pop-ups queue, so waits must allow for that.

## Conventions

- **Releases** (`CHANGELOG.md`, `/release`): add the version at the top of `HISTORY` in `web/src/00-version.js` (it
  sets the version; 1 to 3 player-facing notes starting "New:" or "Fixed:", no spoilers, no security details; the
  antenna announces it and lists every version in its UPDATES tab), add the CHANGELOG entry, run `build_web.py`
  (stamps `?v=` on index.html's links), push, then `git tag vX.Y.Z` + `gh release create vX.Y.Z`. **Versions count up
  one step per release (1.9.1, 1.9.2, 1.9.3...; after 1.9.9 a fourth number: 1.9.9.1, 1.9.9.2...; a small follow-up to a release
  before the next planned one adds a number: 1.9.9.1 -> 1.9.9.1.1) so players read them in order; never
  1.9.10 or 2.0.**
- Docs are grouped: `docs/star-gazer/` (the model: audit, analysis, V4 pre-registrations and results),
  `docs/star-map/` (the site: data dictionary, easter eggs, game design, roadmap).
- Plans for upcoming features live in `docs/plans/` (`docs/plans/README.md` is the planner); some are kept on
  local plan branches until building starts. A fully built plan moves to `docs/plans/done/` (fix links to it);
  superseded notes go to `docs/archive/` with their month in the name. Spoilers and the game design: `docs/star-map/EASTER_EGGS.md`,
  `docs/star-map/STAR_GAZER_MISSION.md`.
- Pixel art: concept drafts in `pixel-art/emblems/` and `pixel-art/concepts/` (generated by `draft_*.py`);
  hand-made drafts are `draft_*.png`. **Before replacing, redrawing or dropping any pixel art (sprites, drafts, `web/og.png`,
  the loading screen), copy the current version into `pixel-art/archive/`** with a row in its README. Only commit images whose licence allows it (NASA, ESA Gaia ODbL, DSS2).
