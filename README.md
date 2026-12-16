<p align="center">
  <a href="https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/"><img src="docs/media/banner.gif" width="960" alt="Kepler Star Map: the title in pixel letters next to the Kepler-90 system, its eight planets orbiting a pixel sun"></a>
</p>

<h1 align="center">Star Gazer: an exoplanet observatory built on NASA's Kepler mission</h1>

<p align="center">
  Explore 3,600+ planetary systems in pixel art, find the worlds hidden in the search, predict how NASA will rule<br>
  on open planet candidates, build your own night sky, and see how Star Gazer, a deep-learning model, judges every candidate.<br>
  <b>NASA discovers the worlds. Star Gazer helps people explore them.</b><br>
  <sub>Computer Vision, ITAI 1378 · a student portfolio project</sub>
</p>

<p align="center">
  <a href="https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/"><img alt="Play the Kepler Star Map" src="https://img.shields.io/badge/play-the%20Kepler%20Star%20Map-ffd34d?style=for-the-badge&labelColor=070b1a"></a>
</p>

<p align="center">
  <a href="https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/actions/workflows/tests.yml"><img alt="tests" src="https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/actions/workflows/tests.yml/badge.svg"></a>
  <a href="https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/"><img alt="star map deploy" src="https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/actions/workflows/pages.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="licence: PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/licence-PolyForm%20Noncommercial-4a5590"></a>
</p>

<p align="center">
  <a href="#start-here">Start here</a> ·
  <a href="#the-star-gazer-model">The model</a> ·
  <a href="#the-observatory">The observatory</a> ·
  <a href="#how-to-run-vs-code">How to run</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="#licence-and-terms-of-use">Licence</a>
</p>

## Start here

New here? Open the **[Kepler Star Map](https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/)**, then:

1. **Visit a system.** Click any pixel, or search `Kepler-90`: eight planets orbit, and the light curve dips as each one crosses its star.
2. **Make a call.** Open a candidate and say planet or not. NASA's future ruling scores you, and Star Gazer.
3. **Find a hidden world.** The gear button opens the Galleria: 46 easter eggs wait as silhouettes with clues.
4. **Take a tour.** The TOURS tab has ten guided routes and a new expedition every day.
5. **Watch your night sky.** Each of the 85 achievements lights a star in a real constellation.

<p align="center">
  <img src="docs/media/game-loop.gif" width="640" alt="The first minutes on the map: Kepler-90 opens and its planets orbit; a call of PLANET on a candidate earns two achievements; the Galleria's night sky shows them as lit stars, Polaris in Ursa Minor among them">
  <br><sub>How it plays: open a system, make a call, earn an achievement, watch its star light up</sub>
</p>

<table>
  <tr>
    <td width="40%" align="center"><img src="docs/media/map.png" width="300" alt="The Kepler field map: thousands of coloured pixels in Kepler's 21 camera squares, highlight filters below"></td>
    <td width="60%" align="center"><img src="docs/media/system.gif" width="480" alt="Kepler-90 animated: eight planets orbit a glowing star inside a green habitable zone, a light curve dips along the bottom"></td>
  </tr>
  <tr>
    <td align="center"><sub>Every star Kepler found a planet or candidate around, in its 21 camera squares</sub></td>
    <td align="center"><sub>Pick one: its planets orbit, and the light curve dips as each one crosses the star</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/media/universe.gif" width="300" alt="The UNIVERSE view stepping out: the Sun's neighbourhood, the Milky Way, the Local Group, Laniakea, the observable universe"></td>
    <td align="center"><img src="docs/media/galleria.png" width="480" alt="A Galleria card: the James Webb Space Telescope as pixel art next to its NASA photo, half pixelated by the slider"></td>
  </tr>
  <tr>
    <td align="center"><sub>UNIVERSE: zoom out sector by sector, from Kepler's field to the oldest light</sub></td>
    <td align="center"><sub>The Galleria: each easter egg's pixel art next to the real photo, with a slider between them</sub></td>
  </tr>
</table>

<sub>Pictures made by <code>scripts/starmap/make_readme_media.py</code> from the live page.</sub>

## At a glance

| Explore | Predict | Discover | Learn |
|:---:|:---:|:---:|:---:|
| **3,600+ star systems**<br><sub>4,800+ planets and candidates, every one Kepler found</sub> | **Your calls on candidates**<br><sub>scored when NASA rules, next to Star Gazer's</sub> | **46 easter eggs, 85 achievements**<br><sub>tours, daily expeditions, a night sky that grows</sub> | **A research dossier on every world**<br><sub>its history paper by paper, related worlds, every fact sourced</sub> |

**The model behind it:** Star Gazer reaches **97.1% ± 0.4** accuracy in 5-fold cross-validation on held-out stars
(test split: AUC **0.994**, ensemble accuracy 97.23%). Progress stays in your browser: no accounts, no tracking.

> **V3 "Star Gazer" (October 2026):** every Kepler quarter of every labelled star (~7,586 KOIs), AstroNet / ExoMiner-style views, and NASA catalog parameters in one hybrid network: **97.23% test accuracy, AUC 0.994**, up from 73.3% / 0.830 in V2. See [Results across versions](#results-across-versions) and [How to Run](#how-to-run-vs-code). Use is subject to the [Terms of Use](TERMS_OF_USE.md).

<!-- predictions:start -->
| Star Gazer's open predictions | |
|:---|:---|
| Candidates scored | **1,976** by Star Gazer, 289 by Colossus (experimental), on 14 October 2026 |
| NASA rulings since then | **0** |
| Star Gazer's record | none settled yet |
| Colossus's record | none settled yet |
| Debates between the two | 51, 0 settled |
| Data from NASA's archive as of | 15 December 2026 |

<sub>Updated by the monthly data refresh from NASA's archive. Every prediction, with its date, is in the Research Journal ([the map](https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/), Galleria, RESEARCH tab).</sub>
<!-- predictions:end -->

> **For researchers.** Each model is numbered on its own: Star Gazer (the model of record) and Colossus (giant
> planets, experimental); their versions and the old names are in [MODELS.md](docs/star-gazer/MODELS.md). The
> headline estimate is **97.1% ± 0.4** accuracy in 5-fold cross-validation grouped
> by star (no star in both training and test; AUC 0.994 on the held-out test split). The design is frozen and
> never tuned on the test split. An independent audit rebuilt the split, recomputed every metric and checked
> for leakage: [AUDIT_V3.md](docs/star-gazer/AUDIT_V3.md). Every later model was pre-registered before training
> and its result published as it came out, failures included: Star Gazer 3.1 failed and was not adopted
> ([registration](docs/star-gazer/V3_1_PREREGISTRATION.md), [results](docs/star-gazer/V3_1_RESULTS.md)); Colossus 1
> failed its primary endpoint ([registration](docs/star-gazer/V4_PREREGISTRATION.md),
> [results](docs/star-gazer/V4_RESULTS.md)); Colossus 2 was mixed and not adopted
> ([registration](docs/star-gazer/V4B_PREREGISTRATION.md), [results](docs/star-gazer/V4B_RESULTS.md)). The data:
> [DATA_ANALYSIS.md](docs/star-gazer/DATA_ANALYSIS.md); the experiments behind V3:
> [EXPERIMENTS_V3.md](docs/star-gazer/EXPERIMENTS_V3.md).

## Why Star Gazer exists

NASA's Kepler mission found thousands of worlds, and NASA's archive is where they are recorded. Star Gazer starts
from that record and adds what a catalogue can't: a place to explore it, context for why a world matters, and a
way to take part in discoveries still being made. It began as one question, "is this Kepler signal a planet?",
and grew into an observatory around the answer.

**What makes it different:**
- **An independent second opinion.** Star Gazer judges every open candidate from its light curve, without NASA's
  own vetting scores, and its dated predictions wait for NASA's rulings in public, right or wrong.
- **Two models that disagree.** Colossus, an experimental giant-planet specialist, argues with Star Gazer on 51
  candidates; NASA's ruling settles each one.
- **Context for every world.** Each world card carries a research dossier: why it matters, both models' notes,
  its history paper by paper from NASA's archive, where studies disagree, and a graph of related worlds, every
  fact with its source.
- **A public scoreboard.** The Research Journal keeps every dated prediction, the models' and yours, until
  NASA's rulings settle them.
- **Exploration as a game.** Achievements become stars in real constellations, and your own predictions are scored
  against NASA's.
- **Honest measurement.** Star-grouped splits, an independent audit, and experiments registered before training,
  failures published too.

**Why it matters.** NASA's archive records what was found. The observatory tries to show why a world is
interesting: how it compares with Earth and with its neighbours, what makes it rare, and what is still unknown.
Every world's card shows it, with its sources: its research dossier.

## Contents

1. [The Observatory](#the-observatory): the Kepler Star Map and its game
2. [What's next](#whats-next): the models' blind spots, credit where it is due, every fact traced to its source
3. [The next mission](#the-next-mission-from-a-classifier-to-a-living-observatory): knowledge about every world, with its sources
4. [The Story](#the-story): from a 59% classifier to an observatory
5. [The Star Gazer model](#the-star-gazer-model): results, ablation, cross-validation, explainability, architecture, data
6. [Architecture](#architecture): how the pieces fit
7. [How to run](#how-to-run-vs-code), [repository structure](#repository-structure), [contributing](#contributing)
8. [Security](#security), [licence and terms of use](#licence-and-terms-of-use)
9. [Course record](#course-record): plan vs. implementation, weekly log, risks, AI usage


---

## The Observatory

The observatory's front door is the **Kepler Star Map**, a static pixel-art site anyone can open in a browser.

**[Open the star map](https://med27-coder.github.io/cv-project-kepler-exoplanet-detection-inventory/)** (or open `web/index.html` straight from disk).

<sub>Pictures of the map: [Start here](#start-here).</sub>

A pixel map of the Kepler field with every star that has a planet or planet candidate (3,600+, including the
planets Kepler found outside its usual candidate list, like Kepler-16 b, a real "Tatooine" with two suns). Search a system (`Kepler-90`, `KOI-351`, `K00351.01` or a Kepler ID), click a pixel or use the arrow keys, and the system pops up as pixel art: a limb-darkened star coloured by temperature, shaded planets sized by radius and coloured by temperature (banded giants, icy caps, lava worlds), eccentric orbits that follow Kepler's equation, an approximate habitable zone, a companion star in multi-star systems, and a live light curve that dips whenever a planet crosses its star, the way Kepler found them. Each system can be zoomed and dragged, fitted to show its whole habitable zone, or switched to true scale (real distances and sizes, with a scale bar and Earth's orbit for comparison). Behind the map is the real Milky Way (ESA Gaia DR3); each system has real sky photos (DSS2, Pan-STARRS, 2MASS infrared), star facts (mass, age, metals, distance), TESS re-detections, and a table with masses, orbits, sunlight and discovery years. Systems whose only planets are unscored candidates show *"Soon to cross the stars"*; once Star Gazer has scored them, they are drawn and coloured by its verdict.

The **UNIVERSE** button zooms out in seven sectors (◀ ▶ or the arrow keys): Kepler's field, the Solar System out to Sedna (the Kuiper Belt and scattered disk from NASA), the Sun's neighbourhood (every star with confirmed planets within 13 light-years, from NASA's table), the Milky Way, the Local Group (real galaxy distances, McConnachie 2012), Laniakea and the observable universe, each with its sources.

**It's also a game.** The gear button opens the **Galleria**: 38 hidden easter eggs to find by name (each shows its
pixel art next to the real NASA photo, with a slider that turns one into the other, plus fun facts and why it was
hidden), 85 achievements with trophies by difficulty, set badges and a hologram close-up of every trophy. The
**NIGHT SKY** tab turns them into stars: REAL SKY places each group in a real constellation (Ursa Minor, Cygnus,
Lyra...) whose stars light up as you earn them, and LEGENDS draws three figures of our own from the same stars:
Star Gazer, Colossus, the hunter of giants, and a final legend. Some eggs open their own animated scenes (the rovers at work on Mars and the Moon, a farm on Mars, the
dwarf planets), comets and asteroids cross the map to be caught, and a lost astronaut collects a wardrobe of rare
outfits. Your achievements grow **your star** in the page header, from stardust to a black hole for the final
mission (open every system on the map, its progress shown from day one). Visitors can **make their own predictions** on candidates (planet or
not?), scored when NASA rules, and there's a **daily mystery star**. Progress stays in your own browser (no
accounts, no tracking) and can be backed up to a file. A first-visit tour shows the way around, and the antenna
on the page's edge holds a note from the maker and every update, version by version
([CHANGELOG.md](CHANGELOG.md)); each release is tagged on GitHub.

Everything is drawn from numbers on small canvases (about 1.8 MB of data for all systems, loaded in pieces as
you open them) and hosted free on GitHub Pages. The data comes from the NASA Exoplanet Archive (KOI,
confirmed-planet, Kepler-names and TESS TOI tables; NASA's rulings on candidates are recorded every month),
Berger et al. 2020 (Gaia stellar properties), NASA JPL Horizons (spacecraft positions), NASA's Image and Video
Library (Galleria photos) and Star Gazer's candidate scores:

```powershell
.venv\Scripts\python scripts\starmap\export_starmap.py      # -> web/data/systems.js
.venv\Scripts\python scripts\starmap\make_sky_backdrop.py   # -> web/sky.png (only if the star list changes)
```

One familiar system is hidden in the search even though it isn't in the Kepler field. Hint: every star on the map is seen from there. There are many more: the Galleria shows each one as a silhouette with a clue. (Spoilers: [docs/star-map/EASTER_EGGS.md](docs/star-map/EASTER_EGGS.md).)

Roadmap: [docs/star-map/STARMAP_PLAN.md](docs/star-map/STARMAP_PLAN.md). The game's design: [docs/star-map/STAR_GAZER_MISSION.md](docs/star-map/STAR_GAZER_MISSION.md). Data files: [docs/star-map/DATA_DICTIONARY.md](docs/star-map/DATA_DICTIONARY.md). All documentation: [docs/README.md](docs/README.md). Contributing (architecture, setup, checks): [CONTRIBUTING.md](CONTRIBUTING.md).

## What's next

Star Gazer started with one question: can a network tell Kepler's planets from its false alarms? It can (97.1% in
star-grouped cross-validation). The question now is which worlds it still cannot see, and what the public record
says about each one.

- **The models' blind spots.** Audits show Star Gazer misses giant planets that resemble eclipsing binaries, and
  weak or sparse signals, not small planets ([AUDIT_NASA_DISAGREEMENTS.md](docs/star-gazer/AUDIT_NASA_DISAGREEMENTS.md),
  [KESTREL_FEASIBILITY_AUDIT.md](docs/star-gazer/KESTREL_FEASIBILITY_AUDIT.md)). Colossus, a giant-planet specialist,
  had its pass criteria registered before training; its latest test (3a) fixed its accuracy but showed no gain on
  giants that the test could see, so it was not adopted ([COLOSSUS_3A_RESULTS.md](docs/star-gazer/COLOSSUS_3A_RESULTS.md)). Kestrel (signals the pipeline
  never flagged) and Nomad (free-floating planets) begin as feasibility studies ([MODELS.md](docs/star-gazer/MODELS.md)).
- **An observatory, not a database.** Every world credits who found it, with which telescope, and the paper that
  announced it, and each has a profile showing what is measured and what is not.
- **Every fact traced to its source.** Data from NASA, JPL and the IAU comes in automatically; anything else is
  reviewed by a person; Wikipedia is used only to find the original source
  ([OBSERVATORY_SOURCES.md](docs/plans/OBSERVATORY_SOURCES.md)).

Plans: [docs/plans/](docs/plans/README.md).


---

## The next mission: from a classifier to a living observatory

Star Gazer started as one question, "is this Kepler signal a planet?", and the star map turned its answers into a
place to explore. The next mission is for the project to keep **learning about the worlds themselves**, not only
to improve the models: every world on the map should eventually tell its story, with every fact traceable to
where it came from. The rule that makes this safe: **NASA changes the data; everything else is reviewed by a
person; nothing is invented.**

**What already runs:**
- **NASA freshness.** A monthly workflow (`.github/workflows/data-refresh.yml`) pulls the NASA Exoplanet Archive
  again and opens a pull request with a knowledge report: new rulings on candidates (and whether Star Gazer had
  called them right), new confirmations and systems, objects no longer in the data and values that changed by more
  than 5% (`scripts/knowledge/knowledge_report.py`). A person reviews and merges it.
- **Knowledge Foundations** (`knowledge/`, `scripts/knowledge/`): one record shape for every world
  (`knowledge/schema/`), a source registry with trust levels (NASA and values computed from it are trusted;
  papers need a person's review; forums and player suggestions are only ever ideas), and a validator that refuses
  any fact without its source, confidence and review status. One run (`run_foundations.py`) computes, for all
  4,811 planets and candidates on the map, in a few seconds:
  - the most similar confirmed worlds by radius, orbit, temperature, mass and star type, and overall;
  - why a world matters, as scored classes with the computed reason (Earth analog by the Earth Similarity Index,
    historic discovery, rare giant, unusual orbit, interesting candidate): 952 worlds have one today;
  - Star Gazer's notes (explorer, science, discovery, its own call) and Colossus's reviews of giant worlds and
    unusual systems (910), written only from the numbers and the models' scores;
  - the Researcher Journal (NASA's rulings and each model's settled predictions, append only) and the debates
    where the two models disagree on a candidate (51 open, settled only by NASA's ruling).

  It snapshots the reviewed knowledge first, validates everything, and rolls back with a failure report if
  anything is wrong; it never commits, publishes or touches player progress. No reviewed facts have been written
  yet: that is the next step, one world at a time.
- **Research dossiers on every world card** (v1.9.9.3, [Observatory Depth](docs/plans/OBSERVATORY_DEPTH.md)).
  Open a system and its card says why each world matters (the class and its computed reason), Star Gazer's
  notes, Colossus's review, the two models' debate where they disagree, a dated timeline and the measurements of
  every study in NASA's per-paper table (where studies disagree beyond their error bars, and which values NASA
  uses), and a graph of related worlds by size, orbit, warmth, mass and star, with Earth as an anchor. Each line
  carries its sources and "not yet reviewed by a person" (`scripts/knowledge/export_knowledge_web.py`,
  `fetch_history.py` -> `web/data/knowledge/`, loaded with the system).
- **Planet profiles and credit where it is due.** Click a planet, on the drawing or in the table, for its
  profile: a pixel picture that says what it is (pixel art from NASA's photographs for the Solar System, an
  impression from size and temperature for other worlds, a ghost with a question mark for a candidate), what is
  measured and what is not, what the numbers say it is made of, every name it goes by and who gave it, and the
  discovery credit: the facility, telescope, instrument, method and discovery paper, as NASA's archive records them
  (`web/src/30c-planet.js`, `fetch_history.py`). BACK returns to the system; the arrows step through its planets.
  IF YOU COULD GO THERE says what its numbers would feel like (gravity, your age in its years, its star in its
  sky, when its light left), each line tagged KNOWN, ESTIMATE or LIMIT; a mass NASA gives only as a bound is never
  read as a measurement.
- **The discovery telescopes** (v1.9.9.6, [Human Exploration](docs/plans/HUMAN_EXPLORATION.md) HX-1). Search
  TELESCOPES for the ten telescopes in space that found planets (Kepler, K2, TESS, CoRoT, Gaia, Hubble, Spitzer,
  CHEOPS, JWST, WISE): NASA's count of their planets, their launch record, and the map's worlds each found. A
  world's discovery credit opens its telescope (`scripts/knowledge/export_telescopes.py`).
- **The space programmes** (HX-4, building). Seven easter eggs show where journeys to space begin, drawn from
  reference photos (NASA's images copied; others only looked at), with facts from each agency. Behind them, a data
  layer of 492 spacecraft from GCAT (J. McDowell, CC-BY), major debris events dated by NASA's Orbital Debris
  Program Office, and an image registry that copies only freely licensed pictures (`import_exploration.py` ->
  `knowledge/exploration/`).
- **The explorers beyond Earth orbit** (v1.9.9.8, HX-2). Search EXPLORERS for every craft from every country
  that left Earth orbit (341 from 16 space programmes, and 121 more that rode on them), each with the worlds it
  went to in order, where it landed, and its launch from NASA's NSSDCA records, filtered by programme and by world; search ROADSTER for the Tesla on its
  orbit from NASA JPL Horizons; the SPACECRAFT map also draws 12 more craft from five agencies, the Pioneers
  among them (v1.9.9.9; `export_explorers.py`, `fetch_roadster.py`, `fetch_spacecraft.py`).
- **The welcome screen** (v1.9.9.6.1). Every visit opens at a campsite under Kepler's sky, whatever link brought
  the explorer (the linked page waits underneath); it shows their showcase trophies, badges and latest achievements,
  and Settings opens it again. Accounts are greyed out for now: everyone plays as a guest.
- **The app for iPhone and Android.** GET THE APP (on the welcome screen and in Settings) asks which phone, then
  installs the map from the browser: its own home-screen icon, full screen, and it works offline (a web app:
  `web/manifest.webmanifest`, `web/sw.js`, `web/src/49o-app.js`; no app store needed).
- **Tours, expeditions and the Research Journal** (v1.9.9.3). Ten guided tours, each a stated rule over the
  map's data, and a daily expedition the same for everyone (`export_tours.py`); the Research Journal, a public
  scoreboard of each model's dated predictions, the explorer's own, and the 51 debates, settled only by NASA's
  rulings (`export_journal.py`). The monthly refresh regenerates all of it.
- **Audits and revision history.** Every month the map's data is audited against a fresh query of NASA's
  confirmed-planet table (`audit.py`: the first audit, on 29 November 2026, matched 2,821 planets and found 5
  values NASA had updated since the October export and 13 confirmed planets to check), and every changed value is
  recorded with its before, after, source and why (`knowledge/revisions/`). The monthly report also gives each
  model's record on NASA's rulings and the debates settled.
- **The World Coverage Dashboard** (`kb.py coverage`), the measure of the mission: on 29 November 2026, 4,811 of
  4,811 worlds have computed knowledge and numbers from NASA's archives; 0 have been reviewed by a person yet.

**What is planned** ([docs/plans/README.md](docs/plans/README.md), milestone names, not version numbers):
- **Universe Enrichment:** each world's summary, discovery story, scientific importance, interesting facts and
  research timeline, written from NASA pages and peer-reviewed papers, each fact with its source, and shown on
  the world's card in the map.
- **Star Gazer Lab (beta):** analyse a photo of the night sky in the browser (the photo never leaves your device)
  and suggest the bright stars and patterns it may show, with confidence scores and never a discovery claim.
- **The Living Observatory:** the map, the researchers and the players' own journeys growing together as NASA's
  data grows.

Details: [docs/plans/KNOWLEDGE_FOUNDATIONS.md](docs/plans/KNOWLEDGE_FOUNDATIONS.md) and [knowledge/README.md](knowledge/README.md).


---

## The Story

NASA's Kepler Space Telescope watched more than 150,000 stars for four years, waiting for the tiny dip in light
when a planet crosses in front of its star. It recorded thousands of such signals, the Kepler Objects of Interest
(KOIs). Some are planets. Many are false alarms: two stars eclipsing each other, light from a neighbouring star,
noise in the instrument. Telling them apart takes time and judgement, and every signal needs a verdict.

This project began in March 2026 as a computer-vision course exercise with one question: can a small neural
network learn that judgement from a light curve? The first version saw one quarter of data from 320 stars and was
right 59% of the time. Each version added data and ideas, until V3, **Star Gazer**, read every quarter of every
labelled star in six views, together with NASA's catalogue parameters, and reached 97%:

| Version | Input | Model | Result |
|---|---|---|---|
| **V1** (Mar 2026, Colab) | One Kepler quarter per star, folded to 201 points; 320 curves | 1D CNN (AstroNet-inspired) | 59.4% accuracy, AUC 0.573 |
| **V1.5** (May 2026, Colab) | Same, 794 curves; caching and parallel downloads | Same CNN | 70.4%, AUC 0.771 |
| **V2** (Oct 6, 2026, VS Code) | Same, 3,576 curves; local package, duplicates removed | Same CNN | 73.3%, AUC 0.830 |
| **V3 Star Gazer** (Oct 7, 2026) | **All quarters** per star; global, local, odd/even, secondary-eclipse and centroid views; NASA catalog parameters; ~7,586 KOIs | Multi-branch CNN + feature MLP | **97.23%, AUC 0.994** |

Then the answers needed a place to live. Star Gazer's scores became a pixel-art map of every star Kepler found a
planet around; the map became a game, with hidden worlds, achievements and a night sky that grows as you explore;
and the game is becoming an observatory, where every world will tell its story with its sources, and where
predictions, the model's and the players', wait in public for NASA's rulings.

### How it works

```mermaid
flowchart LR
  LC["Kepler light curves<br/>MAST, up to 4 years per star"] --> V["Detrend and fold<br/>six views per KOI"]
  CAT["NASA KOI catalog<br/>22 parameters"] --> SG
  V --> SG["Star Gazer<br/>multi-branch CNN + MLP<br/>5-network ensemble"]
  SG --> P["P(planet) for every KOI<br/>and the open candidates"]
  P --> MAP["Kepler Star Map<br/>static site, GitHub Pages"]
  NASA["NASA Exoplanet Archive<br/>Gaia, TESS, JPL"] --> MAP
```


---

## The Star Gazer model

Everything about the model: how well it works, what it looks at, and how it was built. The headline is the
5-fold cross-validation on held-out stars, **97.1% ± 0.4**. The design is frozen and was audited independently
([docs/star-gazer/AUDIT_V3.md](docs/star-gazer/AUDIT_V3.md)): it is never tuned on the test split.

### Results across versions

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="results/version_progress_dark.png">
  <img alt="Line charts of test accuracy, precision, recall and ROC AUC for V1, V1.5, V2 and V3, and a bar chart of usable light curves per version. Accuracy rises from 59.4% (V1) to 70.4%, 73.3% and 97.23% (V3); AUC from 0.573 to 0.771, 0.830 and 0.994." src="results/version_progress.png">
</picture>

*Regenerate with `.venv\Scripts\python scripts\experiments\plot_version_progress.py` (reads `results/v2/metrics.json` and `results/v3/metrics.json`).*

| Metric | Target | V1 | V1.5 | V2 | V3 Star Gazer |
|---|---|---|---|---|---|
| Test Accuracy | >80% | 59.38% | 70.44% | 73.32% | **97.23%** |
| Test AUC | >0.85 | 0.573 | 0.771 | 0.830 | **0.994** |
| Precision | >80% | 59.57% | 72.73% | 73.84% | **95.68%** |
| Recall | >80% | **80.00%** | 73.56% | 71.55% | **96.72%** |
| Prediction speed | <1s per curve | **7.4 ms** | **7.4 ms** | **9.0 ms** | **under 1 s** (after a one-time ~10 s download of the star's light curves) |
| Test set size | — | 64 | 159 | 716 | 1,517 KOIs on held-out stars |

All numbers are on a held-out test set at the 0.5 decision threshold. Bold: meets the project's target.

**How to read the jump to V3.** Three things changed at once, and the ablation below separates them:

1. **All quarters instead of one.** V1–V2 folded ~90 days of data, so a planet with a long period showed one or two transits buried in noise (Kepler-90 g, P = 210 d, could not be folded at all). V3 stitches up to 18 quarters (~4 years), so every transit is averaged in.
2. **Views that show what a false positive looks like.** Odd- vs even-transit depth, a secondary eclipse and a centroid shift are the classic signatures of eclipsing binaries, which are the most common false positives. V1–V2 could not see any of them.
3. **NASA catalog parameters** (period, duration, depth, planet radius, stellar properties…). The columns that encode NASA's own decision (dispositions, `koi_score`, `koi_fpflag_*`) are never used as inputs.

Two caveats keep the comparison honest. V3 uses every labelled KOI, so its classes are not balanced like V1–V2's 50/50 samples (about 64% are false positives). It also splits **by star**: no star contributes KOIs to both training and test.

#### V3 ablation: which inputs matter?

Every variant was trained on the same star-grouped split (4,855 train / 1,214 validation / 1,517 test KOIs):

| Variant | Inputs | Test accuracy | Test AUC |
|---|---|---|---|
| Global + local transit view (AstroNet baseline) | light curve | 93.21% | 0.975 |
| All light-curve views | + odd/even, centroid, secondary eclipse | 96.37% | 0.988 |
| Catalog features only | 22 NASA catalog parameters, no light curve | 92.35% | 0.978 |
| **Star Gazer** (final model) | all views + catalog parameters | **97.23%** | **0.994** |
| Star Gazer + NASA diagnostics | adds NASA's Robovetter statistics (partly circular, ablation only) | 96.64% | 0.994 |

**Reading the ablation.** The light-curve views carry most of the signal: the odd/even, centroid and secondary-eclipse views lift the AstroNet-style baseline from 93.2% to 96.4%. The 22 catalog numbers alone reach 92.4%, and combining both gives the best model. Two notes keep this fair. First, Star Gazer's row is the 5-network ensemble while the other rows are single networks; Star Gazer's own single networks score 96.5–97.4%, so roughly half a point of its lead comes from averaging. Second, single-split differences move by about ±0.4 points from seed to seed, so only gaps of about a point or more mean anything. Adding NASA's own Robovetter diagnostics doesn't help (96.6%, same AUC): the light curves already hold that information. Feature ablations are in [docs/star-gazer/EXPERIMENTS_V3.md](docs/star-gazer/EXPERIMENTS_V3.md): adding Gaia stellar properties lands within the normal seed-to-seed range (no clear gain), and removing `koi_count` barely changes anything, so the model doesn't lean on that flagged input.

The decision threshold that maximises validation accuracy is 0.70. At that threshold the test accuracy is 97.63%. The web app uses this threshold.

The final model is an **ensemble of 5 networks** (same architecture, different random seeds) whose probabilities are averaged. That makes it more stable and better calibrated: its Brier score is 0.021 (0 is perfect), and the calibration curve is in `results/v3/evaluation.png`.

#### Cross-validation: how stable is the result?

A single test split can be lucky. `scripts/pipeline/cross_validate.py` repeats training 5 times so that every star is in the test set exactly once (still grouped by star):

| Variant | Accuracy (mean ± std) | AUC (mean ± std) |
|---|---|---|
| Global + local view (AstroNet baseline) | 92.95% ± 0.60 | 0.976 ± 0.004 |
| **Star Gazer** (single network) | 97.09% ± 0.42 | 0.993 ± 0.002 |

**Main estimate:** a single Star Gazer network scores **97.1% ± 0.4** across the 5 folds, in line with the headline split (fold 1 *is* the headline split; the other four are new). The 5-network ensemble adds roughly half a point on top. Cross-validation here trains single networks, not the ensemble.

**Independently audited:** a separate review rebuilt the split, recomputed every metric and checked for leakage, test-set tuning and repeated re-runs; verdict, caveats and baselines in [docs/star-gazer/AUDIT_V3.md](docs/star-gazer/AUDIT_V3.md). In short: genuine (95% interval for accuracy ≈ 96.4–98.1%), measured on already-resolved KOIs, not on brand-new signals.

#### Comparison with published models

| Model | Data and labels | Result |
|---|---|---|
| AstroNet ([Shallue & Vanderburg 2018](https://arxiv.org/abs/1712.05044)) | Kepler DR24 TCEs, Autovetter labels; 1,523 test TCEs | AUC 0.988, precision 0.93, recall 0.95 |
| ExoMiner ([Valizadegan et al. 2022](https://arxiv.org/abs/2111.10009)) | Kepler Q1–Q17 DR25 TCEs, cross-validated | Recall 0.936 at precision 0.99 |
| **Star Gazer (this project)** | Kepler cumulative KOI table, CONFIRMED vs FALSE POSITIVE; 1,517 test KOIs on held-out stars | AUC 0.994, precision 95.68%, recall 96.72%; recall 0.907 at precision 0.99 |

The label sets differ (TCEs vs KOIs, Autovetter vs archive dispositions), so this is context, not a head-to-head ranking. Star Gazer also uses catalog parameters, which AstroNet does not.

#### Explainability: what does the model look at?

`src/kepler_cnn/saliency.py` hides one small window of a view at a time, or one catalog feature, re-runs the model and records how much P(planet) drops. Blue regions pushed the score towards "planet", red towards "false positive". The web app shows this for any KOI ("Explain this prediction").

![Saliency map for a confirmed planet](results/v3_public/saliency_planet.png)

![Average saliency over test KOIs](results/v3_public/saliency_average.png)

**What the saliency shows.** On average the evidence for "planet" sits in the transit itself: the dip in the global view and the transit window in the close-up, with the odd- and even-transit channels both supporting it (a planet's transits are identical; an eclipsing binary's alternate). The centroid channel argues slightly against "planet" when it moves, as it should. The secondary-eclipse view contributes little on average, about 1/100 of the transit's effect, because only a minority of false positives show one. Among the catalog numbers the largest effects come from the star's metallicity and the number of KOIs on the star. The independent audit flags the second as partly reflecting how NASA confirmed planets (multi-planet systems were validated in bulk). False positives also more often carry default stellar values, so part of the metallicity signal may be the same kind of bookkeeping artefact rather than astrophysics. The `no-koi-count` ablation measures it.

**Through another telescope (TESS).** For 40 confirmed Kepler planets that NASA's TESS satellite saw again, views built from TESS light curves give the same verdict as Kepler's own for 85% (7 of 7 for planets never seen in training). It also exposed a weakness: these are mostly giant planets with deep transits, and even with Kepler data only 75% of them are called planets, well below the 96.7% recall on the full test set. Details: [docs/star-gazer/EXPERIMENTS_V3.md](docs/star-gazer/EXPERIMENTS_V3.md).

**Where it succeeds and fails.** Broken down by planet size, signal strength, period and star ([docs/star-gazer/DATA_ANALYSIS.md](docs/star-gazer/DATA_ANALYSIS.md)), Star Gazer finds 96–100% of small planets (under 4 Earth radii) but only 1 of the 7 real giant planets above 15 Earth radii in the test set, because nearly every KOI that big is an eclipsing binary. That is the main target for V4.

#### Scoring the unlabelled candidates

NASA still lists 1,977 KOIs as CANDIDATE (neither confirmed nor ruled out). `scripts/pipeline/score_candidates.py` scores the 1,976 that have usable views: **737 (37%)** score above the threshold, and Star Gazer agrees with NASA's own Robovetter score (`koi_score`, never a model input) on 61% of them. The ten most planet-like:

| KOI | Period (d) | Radius (R⊕) | Star Gazer P(planet) | NASA `koi_score` |
|---|---|---|---|---|
| K03444.01 | 12.67 | 0.76 | 0.999 | 1.000 |
| K01590.01 | 12.89 | 1.93 | 0.999 | 0.998 |
| K04032.05 | 7.24 | 0.82 | 0.999 | 0.790 |
| K01053.02 | 46.25 | 2.46 | 0.999 | 0.908 |
| K02926.05 | 75.73 | 3.47 | 0.999 | 0.889 |
| K01151.05 | 21.72 | 0.80 | 0.998 | 0.795 |
| K01590.03 | 4.75 | 1.30 | 0.998 | 0.996 |
| K02449.01 | 53.36 | 3.41 | 0.998 | 1.000 |
| K06132.01 | 33.32 | 13.00 | 0.998 | 0.996 |
| K01628.03 | 37.84 | 1.76 | 0.998 | 0.000 |

> [!NOTE]
> These are model outputs for an educational project, **not** discoveries or classifications (see the [Terms of Use](TERMS_OF_USE.md)).

### Technical Approach

| Field | V1 – V2 | V3 Star Gazer |
|---|---|---|
| **CV technique** | Binary time-series classification | Multi-view time-series classification + tabular features |
| **Model** | 1D CNN — 4 conv blocks (16→32→64→128) + dense head | AstroNet global/local towers + secondary-eclipse tower + feature MLP, merged by a dense head |
| **Framework** | TensorFlow 2.x / Keras, scikit-learn | Same; `lightkurve` + direct MAST downloads; `cryptography` for private artifacts |
| **Why** | 1D CNNs capture local patterns in sequential flux data (AstroNet) | Each view targets one false-positive mechanism (ExoMiner); catalog parameters add physical context the light curve alone lacks |

### Dataset

| Field | Details |
|---|---|
| **Source** | NASA Exoplanet Archive (KOI cumulative table) + MAST (Kepler long-cadence light curves) |
| **Labels** | Pre-labeled by NASA: `CONFIRMED` (class 1) vs `FALSE POSITIVE` (class 0) |
| **Size (V1)** | 400 light curves sampled (200 per class) → 320 usable after filtering |
| **Size (V1.5)** | 1,000 light curves sampled (500 per class) → 794 usable after filtering |
| **Size (V2)** | 4,000 light curves sampled (2,000 per class) → 3,576 unique usable curves (1,771 planets, 1,805 false positives) |
| **Size (V3)** | **All** 7,587 labelled KOIs → 7,586 with usable views (2,748 planets, 4,838 false positives) on 6,640 stars |
| **Quality filters (V1–V2)** | Download success, NaN rate <10%, signal variance check, final NaN sanitisation |
| **Processing (V3)** | Quality-flagged cadences removed, per-quarter normalisation, all known transits masked, Savitzky–Golay detrending, 3σ upward-outlier clipping, then six binned views per KOI ([details](data/README.md#v3-star-gazer-data)) |
| **NASA Archive** | https://exoplanetarchive.ipac.caltech.edu |
| **MAST** | https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html |
| **lightkurve docs** | https://docs.lightkurve.org |

> [!NOTE]
> No data files are committed to this repository. Light curves are streamed from NASA MAST on demand and cached locally under `data/`. See [data/README.md](data/README.md).

### Model Architecture

**V1 – V2: single-view 1D CNN**

```
Input (201, 1)
    ↓
4 × [Conv1D(k=5) → BatchNorm → ReLU → MaxPooling1D(2)]   filters 16 → 32 → 64 → 128
    ↓
Flatten → Dense(512) → Dropout(0.5) → Dense(256) → Dropout(0.3)
    ↓
Dense(1, sigmoid) → Planet probability (0–1)
```

**V3: Star Gazer**

```
global view (2001, 1)            local views (201, 4)                secondary view (201, 1)    catalog features (22)
whole orbit, phase-folded        transit / odd / even / centroid     deepest off-transit dip    period, depth, radius, star…
        ↓                                ↓                                   ↓                          ↓
5 × [2×Conv1D(k=5) → MaxPool]    2 × [2×Conv1D(k=5) → MaxPool]       2 × [Conv1D → MaxPool]     Dense(64) → Dense(64)
filters 16 → 256                 filters 16 → 32                     filters 8 → 16
        └────────────────────────────────┴──────────────── concatenate ──────┴──────────────────────────┘
                                                              ↓
                                Dense(512) → Dense(256) → Dense(128), each + Dropout(0.3)
                                                              ↓
                                                Dense(1, sigmoid) → P(planet)
```

**Training config:**

| | V1 – V2 | V3 |
|---|---|---|
| Optimizer | Adam (lr 1e-4), ReduceLROnPlateau (×0.5, patience 4) | Same |
| Loss | Binary cross-entropy | Binary cross-entropy with class weights |
| Epochs | Max 60, EarlyStopping (patience 8, val AUC) | Same |
| Batch size | 32 | 64 |
| Augmentation | — | Random time reversal of the views (AstroNet) |
| Split | 68 / 12 / 20, stratified by label | ~64 / 16 / 20, stratified **and grouped by star** |
| Threshold | 0.5 | 0.5 reported; best-validation threshold saved for the app |

### Data Sources

No data files are committed to this repository.

| # | Dataset | Source | How It's Loaded |
|---|---|---|---|
| 1 | NASA KOI Cumulative Table (V1–V2 columns) | [NASA Exoplanet Archive TAP API](https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+kepid,kepoi_name,koi_disposition,koi_period,koi_time0bk+from+cumulative&format=csv) | `kepler_cnn.data.load_catalog()` |
| 2 | NASA KOI Cumulative Table (all columns, V3) | [NASA Exoplanet Archive TAP API](https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+*+from+cumulative&format=csv) | `scripts/pipeline/build_full_dataset.py` → `data/raw/koi_cumulative_full.csv` |
| 3 | Kepler Light Curves | [NASA MAST Archive](https://mast.stsci.edu/) via `lightkurve` (V1–V2) and direct MAST file downloads (V3) | `kepler_cnn.data` (V1–V2), `kepler_cnn.views` (V3) |
| 4 | Confirmed planets in the Kepler field (`pscomppars`): masses, distances, discovery years, planets found by other methods | [NASA Exoplanet Archive TAP API](https://exoplanetarchive.ipac.caltech.edu/) | `scripts/starmap/export_starmap.py` → `data/raw/ps_kepler_planets.csv` (star map) |
| 5 | Gaia-based stellar properties for 186,301 Kepler stars ([Berger et al. 2020](https://ui.adsabs.harvard.edu/abs/2020AJ....159..280B)) | [VizieR J/AJ/159/280](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/AJ/159/280) | `scripts/data/fetch_extra_data.py`; star mass, age and metals on the star map (feature experiment planned) |
| 6 | Sky photos around each star (DSS2, Pan-STARRS1, 2MASS) | [CDS hips2fits](https://alasky.cds.unistra.fr/hips-image-services/hips2fits) | Fetched live by the star map, 40×40 pixels; nothing stored |
| 7 | TESS Objects of Interest in the Kepler field | [NASA Exoplanet Archive TAP API](https://exoplanetarchive.ipac.caltech.edu/) (`toi` table) | `scripts/starmap/export_starmap.py` → `data/raw/toi_kepler_field.csv` (star map) |
| 8 | Milky Way colour map (ESA Gaia DR3) | [CDS hips2fits](https://alasky.cds.unistra.fr/hips-image-services/hips2fits) | `scripts/starmap/make_sky_backdrop.py` → `web/sky.png` (star map background) |


---

## Architecture

```mermaid
flowchart LR
  MAST["MAST<br/>Kepler light curves"] --> SG["Star Gazer V3<br/>the model of record"]
  NASA["NASA Exoplanet Archive<br/>KOI, planets, TESS"] --> SG
  NASA --> EXP["export_starmap.py"]
  SG --> SC["Dated candidate scores<br/>results/v3_public/"]
  CO["Colossus<br/>experimental, giants"] --> SC
  SC --> EXP
  EXT["Gaia, JPL Horizons,<br/>NASA images"] --> EXP
  EXP --> MAP["Kepler Star Map<br/>static site, GitHub Pages"]
  NASA --> KB["knowledge/<br/>similar worlds, significance,<br/>notes, debates, journal"]
  SC --> KB
  KB --> REP["Monthly knowledge report<br/>a pull request a person reviews"]
```

| Part | Where | What it does |
|---|---|---|
| **Star Gazer** | `src/kepler_cnn/`, `scripts/pipeline/` | builds the light-curve views, trains and scores; the trained model is committed only encrypted (`secure/`) |
| **Colossus** | `docs/star-gazer/V4_RESULTS.md` | an experimental giant-planet specialist; shown on the map labelled EXPERIMENTAL, never the model of record |
| **The star map** | `web/` | the static site: data generated by `scripts/starmap/`, page code in `web/src/` built into one file |
| **The knowledge layer** | `knowledge/`, `scripts/knowledge/` | what is known about every world, each fact with its source, confidence and review status |
| **The monthly refresh** | `.github/workflows/data-refresh.yml` | downloads NASA's tables again, re-exports the map and the knowledge, and opens a pull request; nothing merges by itself |


---

## How to Run (VS Code)

**Requirements:** VS Code with the *Python* and *Jupyter* extensions (recommended automatically when you open the folder), and **64-bit x64 Python 3.10–3.12**.

> [!TIP]
> On Windows-on-ARM laptops, use the x64 Python build. TensorFlow has no native ARM64 Windows wheels, but the x64 build runs fine under emulation. No GPU is needed.

1. **Create the environment** (VS Code terminal, from the repo root):
   ```powershell
   py -3.12 -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   ```
   This also installs the project's own package (`src/kepler_cnn`) in editable mode, so the scripts, app and notebooks can import it.
2. **Accept the [Terms of Use](TERMS_OF_USE.md).** The notebooks ask in their first cell. Scripts prompt in the terminal, or you can set `KEPLER_ACCEPT_TERMS=1` for batch runs.

### V3 Star Gazer

3. **Build the dataset** (a few hours; resumable, so you can stop and re-run):
   ```powershell
   .venv\Scripts\python scripts\pipeline\build_full_dataset.py            # add --limit 20 for a quick test
   ```
4. **Train** all ablation variants and the final 5-network ensemble (CPU, a few hours):
   ```powershell
   .venv\Scripts\python scripts\pipeline\train_star_gazer.py --diagnostics --ensemble 5
   ```
   This writes `models/v3/` and `results/v3/` (metrics, figures, saliency maps, test predictions). Use `--variants hybrid --quick` for a 5-epoch plumbing test.
5. **(Optional) Cross-validate and score the candidates:**
   ```powershell
   .venv\Scripts\python scripts\pipeline\cross_validate.py                      # 5 folds, a few hours
   .venv\Scripts\python scripts\pipeline\build_full_dataset.py --candidates     # views for the CANDIDATE KOIs
   .venv\Scripts\python scripts\pipeline\score_candidates.py                    # -> results/v3/candidates.csv
   ```
6. **Explore** `notebooks/Exoplanet_Detection_V3_StarGazer.ipynb` (`.venv` kernel): views, features, evaluation, ablation and predictions.
7. **Web demo:**
   ```powershell
   .venv\Scripts\streamlit run app.py                 # Star Gazer at http://localhost:8501
   .venv\Scripts\streamlit run app.py -- --model v2   # the V2 CNN
   ```
   Or use **Run and Debug ▸ "Star Gazer app (local)"**. The demo is a Streamlit app (it replaced Gradio in October 2026, when Gradio would not allow the Pillow release with security fixes); it stays on your computer unless you host it (see Terms §6). Tick **"Explain this prediction"** for a saliency map. The app refuses a model trained on an older view recipe than the current code builds; retrain it, or start the app with `-- --allow-stale`.
8. **(Optional) Host the demo for free on Hugging Face Spaces** (CPU basic tier, no subscription): `scripts\tools\make_hf_space.py` builds `build/hf_space/`. Its docstring lists the upload commands and the `STAR_GAZER_KEY` secret to set. The model is uploaded only in encrypted form.

**Using the committed V3 model instead of retraining:** the trained model and detailed results are stored encrypted (AES-256-GCM) in `secure/`: parts of up to 90 MB (GitHub's file limit is 100 MB), each authenticated together with its position in the bundle, plus a `MANIFEST.json` with every part's SHA-256. With the key (`.secrets/star_gazer.key` or the `STAR_GAZER_KEY` environment variable):
```powershell
.venv\Scripts\python scripts\tools\secure_artifacts.py unlock    # -> models/v3 + results/v3
```
Without the key, retrain with step 4. After retraining, `secure_artifacts.py lock` re-encrypts. Other commands: `verify` (check the parts against the manifest), `rotate` (re-encrypt with a new key), `protect` (add a passphrase to the key file) and `status`.

### V2 (single-quarter CNN)

1. **(Optional) Reuse your Colab files.** Download the `exoplanet_checkpoints` folder from Google Drive, then:
   ```powershell
   .venv\Scripts\python scripts\data\import_colab_checkpoints.py "C:\path\to\exoplanet_checkpoints"
   ```
   - `X_raw.npy` + `y_raw.npy` become the **v2** dataset, with duplicates removed.
   - `X_lightcurves.npy`, `y_labels.npy` and `exoplanet_cnn_model.keras` become the **v1_5** dataset and model.
   - `nasa_koi_catalog.csv` goes to `data/raw/`.
2. **Open** `notebooks/Exoplanet_Detection_V2.ipynb`, select the **`.venv`** kernel, set `ACCEPT_TERMS = True` in Cell 0.2, and choose **Run All**.
   - Without cached data, Step 4 downloads about 1,000 light curves from MAST (10–30 min), resuming if interrupted.
   - `DATASET = 'v2'` (default) trains in about a minute on CPU, then loads from `models/v2/`. Set `RETRAIN = True` to train again.
   - `DATASET = 'v1_5'` loads the V1.5 Colab model and reproduces its reported metrics.

**Tests:** `.venv\Scripts\python -m pytest`

## Repository Structure

<details>
<summary>The folder tree, with what each part does</summary>

```
cv-project-kepler-exoplanet-detection-inventory/
├── README.md                     ← You are here
├── SECURITY.md                   ← Security measures and how to report a problem
├── TERMS_OF_USE.md               ← Terms of Use (accepted in notebooks / scripts / app)
├── LICENSE, NOTICE.md           ← PolyForm Noncommercial 1.0.0; third-party material and its terms
├── requirements.txt              ← Local (VS Code) dependencies
├── pyproject.toml                ← `pip install -e .` + pytest config
├── app.py                        ← Streamlit web demo: Star Gazer, V2 or V1.5 (local by default)
├── .vscode/                      ← Interpreter, notebook root, launch configs, recommended extensions
├── .github/                      ← CI: tests, star map deploy, CodeQL, dependency audit, Dependabot
├── cspell.json                   ← Project words for the VS Code spell checker
├── src/kepler_cnn/
│   ├── config.py                 ← Paths & constants (single source of truth)
│   ├── data.py                   ← V1–V2: catalog, download/fold, quality filters, dataset cache
│   ├── model.py                  ← V1–V2: 1D CNN, training, evaluation, prediction
│   ├── views.py                  ← V3: all-quarter download, detrending, the six views
│   ├── star_gazer.py             ← V3: features, star-grouped split, hybrid model, train/evaluate
│   ├── training.py               ← V3: training variants, checkpoints, scoring (shared by the scripts)
│   ├── saliency.py               ← V3: occlusion saliency (what drove a prediction)
│   ├── giants.py                 ← V4 (Colossus): giant-planet physics features and the specialist
│   ├── runtime.py                ← Low CPU priority + TensorFlow thread limits for long runs
│   ├── plots.py                  ← All figures
│   └── terms.py                  ← Terms of Use acceptance gate
├── scripts/                      ← Grouped by job; index in scripts/README.md
│   ├── pipeline/                 ← V3: build views, train, cross-validate, score candidates, scoreboard (run_pipeline.py runs them all)
│   ├── starmap/                  ← Star map data and art: export (NASA tables), sky backdrop, spacecraft, Earth map, reference photos, pixel-art exports
│   ├── experiments/              ← Ablations, TESS transfer, error analysis, the cross-version chart
│   ├── knowledge/                ← Knowledge Foundations: similar worlds, significance, researchers' notes, journal, debates (run_foundations.py)
│   ├── data/                     ← Extra datasets, NASA schema check, Colab import
│   └── tools/                    ← Encrypted model (secure_artifacts.py), hash-locked dependencies, Hugging Face demo
├── notebooks/
│   ├── Exoplanet_Detection_V3_StarGazer.ipynb  ← Current notebook (V3)
│   ├── Exoplanet_Detection_V2.ipynb            ← V2 notebook (VS Code)
│   └── archive_colab/                          ← Original Colab notebooks (V1, V1.5, V2 draft, exploration), unchanged
├── knowledge/                    ← What the map knows about each world: schemas, sources, reviewed records, generated comparisons, journal
├── web/                          ← Pixel star map (static site, deployed by .github/workflows/pages.yml)
├── pixel-art/                    ← The map's sprites enlarged (solar-system/, spacecraft/, icons/), concept art (emblems/, concepts/), official reference photos (references/)
├── tests/                        ← pytest suite (run on every push by .github/workflows/tests.yml)
├── data/                         ← Local data cache (git-ignored); see data/README.md
├── models/                       ← models/<version>/ (git-ignored)
├── secure/                       ← star_gazer_v3.partNN.enc (encrypted model + results) + MANIFEST.json
├── results/
│   ├── version_progress*.png     ← Cross-version chart (light / dark)
│   ├── v1_5/                     ← Figures from the V1.5 Colab run (reported metrics)
│   ├── v2/                       ← Figures written by the V2 notebook
│   ├── v3/                       ← Written by the V3 scripts (git-ignored; committed encrypted)
│   └── v3_public/                ← A few V3 figures shown in this README
└── docs/
    ├── README.md                 ← Index of all docs
    ├── star-gazer/               ← The model: V3 audit, data analysis, experiments; V4 (Colossus) pre-registrations and results
    ├── star-map/                 ← The site: data dictionary, easter eggs (spoilers), the game's design, roadmap
    ├── plans/                    ← Plans for upcoming features (plans/README.md is the planner); built ones in plans/done/
    ├── media/                    ← README banner, screenshots and link previews (generated)
    ├── archive/                  ← Older notes kept for the record (the October hand-off and backlog)
    └── presentation/             ← Portfolio slides (.pptx) and the PDF
```

</details>

## Contributing

Ideas, bug reports and corrections are welcome as GitHub issues. [CONTRIBUTING.md](CONTRIBUTING.md) explains the
architecture, the setup and the checks every change passes (tests, lint, types, the built page). One rule covers the
science: NASA changes the data; everything else is reviewed by a person; nothing is invented.

## Security

[![CodeQL](https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/actions/workflows/codeql.yml/badge.svg)](https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/actions/workflows/codeql.yml) [![dependency audit](https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/actions/workflows/dependency-audit.yml/badge.svg)](https://github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/actions/workflows/dependency-audit.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory/badge)](https://scorecard.dev/viewer/?uri=github.com/med27-coder/cv-project-kepler-exoplanet-detection-inventory)

The star map is a static site with a strict Content Security Policy (only its own scripts, styles and self-hosted fonts; no inline code, cookies or analytics). The web demo validates every input, limits concurrent use and loads models in Keras safe mode. The trained model is committed only encrypted, and the key never enters the repository. GitHub Actions are pinned to commit SHAs with least-privilege permissions; CodeQL, a weekly dependency audit and Dependabot run automatically. Details and how to report a problem: [SECURITY.md](SECURITY.md).

## Licence and terms of use

> [!IMPORTANT]
> Free for personal, educational and research use with credit; commercial use needs permission.

The project's own code, pixel art and docs are licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE) (free for personal, educational and research use with credit; commercial use needs permission); third-party data and images keep their own terms ([NOTICE.md](NOTICE.md)). Use is also governed by [TERMS_OF_USE.md](TERMS_OF_USE.md): educational / non-commercial use, model output is **not** a scientific classification, no warranty, and responsible use of NASA/MAST services. The notebooks, scripts and web app ask for acceptance before downloading data or making predictions.


---

## Course record

The project began as coursework. The record of how it was planned and built:

<details>
<summary><b>Team</b></summary>

- Francisco Medina — franciscomed927@gmail.com

</details>

<details>
<summary><b>Project tier</b></summary>

**Tier 2 — Advanced Project**

I train convolutional neural networks from scratch on real NASA Kepler mission data, with a custom data pipeline that downloads, cleans, detrends, phase-folds and bins stellar light curves directly from the NASA Exoplanet Archive and MAST. V3 goes further: it processes all ~4 years of data for ~6,000 stars and builds the multi-view inputs used in published exoplanet-vetting research (AstroNet, ExoMiner). This goes well beyond using a pre-trained model on a packaged dataset.

</details>

<details>
<summary><b>Original plan vs. actual implementation (V1 to V3)</b></summary>

The project evolved across four versions. V2 began as a Colab notebook titled "V3" that was never finished. It is archived as `notebooks/archive_colab/Exoplanet_Detection_V2_colab_draft.ipynb`, and its dataset is the V2 dataset. The real V3 is Star Gazer.

| Component | V1 (Original Plan) | V1.5 (What Was Implemented) | Reason for Change |
|---|---|---|---|
| **Dataset size** | 200 per class (400 total) | 500 per class (1,000 total) | V1 results showed the model was underfitting; more data improves generalization |
| **Data persistence** | No caching; re-download every run | Google Drive checkpoints for arrays + catalog CSV | Colab session timeouts during 30-min downloads made caching essential |
| **Downloads** | Sequential (`tqdm` loop) | `ThreadPoolExecutor` with 15s timeout | Sequential was too slow for 1,000 KOIs |
| **EDA** | Not included | Step 2.5 added: orbital period, transit duration, and depth distributions | Visual justification for CNN approach; helps diagnose data quality |
| **Example FP** | KOI-203 (KIC 5358624) | KOI-114 (KIC 6721123) | KOI-203 returned inconsistent light curves from MAST during testing |
| **Gradio frontend** | Not in scope | Step 12 added: interactive web app for live KOI prediction | Extended the project into a usable demo tool |
| **Model save format** | `.h5` (legacy Keras) | `.keras` (native format) | TensorFlow 2.x deprecation warnings; `.keras` is the recommended format |
| **Before/After comparison** | Not included | Cell 14.5: untrained vs. trained model side-by-side | Concrete proof that learning happened; presentation-ready output |

#### V2 — VS Code / local version

| Component | V1.5 | V2 | Reason |
|---|---|---|---|
| **Environment** | Google Colab + Drive mount, `!pip` in cells | Local `.venv`, `requirements.txt`, VS Code settings/launch configs | Run anywhere without Colab session limits |
| **Code layout** | Everything in one notebook | Shared package `src/kepler_cnn/` (config, data, model, plots, terms) used by the notebook and the app | One source of truth; the app no longer depends on notebook state |
| **Downloads** | Each job was submitted and then awaited before the next one, so they ran one at a time | Truly parallel (`as_completed`), one cached `.npy` per KOI, resumable, failed KOIs remembered | Faster, and an interrupted run resumes where it stopped |
| **Dataset** | 794 curves (500 sampled per class) | 3,576 unique curves (2,000 sampled per class), from the Colab draft. `DATASET = 'v1_5'` still reproduces V1.5 | More data; the Colab arrays held 624 repeated rows, which are removed to avoid train/test leakage |
| **Reusing old runs** | Drive folder only | `scripts/data/import_colab_checkpoints.py` moves Colab files into `data/processed/<dataset>/` and `models/<dataset>/` | Avoid re-downloading ~4,000 light curves |
| **Threshold analysis** | — | Precision / recall / F1 vs. decision threshold (ported from the Colab draft) | 0.5 is arbitrary; shows the trade-off |
| **Example KOIs** | Hard-coded IDs/period/epoch | Looked up by KOI name in the catalog | The V1.5 values did not match the catalog: "Kepler-90g" used P=14.45 d (the catalog lists 210.6 d), and the "KOI-189" and "KOI-203" false-positive examples are confirmed planets (Kepler-13 b, Kepler-428 b). This explains the "inconsistent" KOI-203 results |
| **Evaluation plots** | Plotted `y_test` against predictions from the NaN-filtered `y_test_eval` | One consistent test set | Prevents misaligned confusion matrix / ROC |
| **Catalog API** | Legacy NStED API | NASA TAP API (NStED kept as fallback) | NStED is the deprecated interface |
| **Web app** | Gradio notebook cell, `share=True` by default | `app.py`, local-only by default; Streamlit since October 2026 (no public relay) | Safer default; doesn't block the notebook |
| **Terms of Use** | — | [TERMS_OF_USE.md](TERMS_OF_USE.md), enforced in the notebook and app | Clarifies educational scope, data-provider etiquette, no-warranty |

#### V3 — Star Gazer

| Component | V2 | V3 | Reason |
|---|---|---|---|
| **Light curves** | First quarter only (~90 days) | All long-cadence quarters (up to 18, ~4 years), fetched directly from MAST with retries | Long-period planets need many transits; this was V2's main known limitation |
| **Dataset** | 3,576 curves (balanced sample) | Every CONFIRMED / FALSE POSITIVE KOI (7,587) → 7,586 usable | Use all labelled data |
| **Pre-processing** | Normalise + fold | Mask all known transits, Savitzky–Golay detrend, clip outliers | Remove stellar variability without erasing the transit |
| **Inputs** | One 201-point folded curve | Global (2001), local, odd, even, centroid and secondary views + 22 catalog parameters | Each view exposes one false-positive signature |
| **Model** | Single 1D CNN | Multi-branch CNN + MLP (`src/kepler_cnn/star_gazer.py`) | Mirrors AstroNet / ExoMiner |
| **Split** | Random, stratified | Grouped by star | KOIs on the same star share a light curve, which would leak between splits |
| **Evaluation** | One model | Ablation of 5 variants on the same split, threshold tuned on validation | Shows what each input contributes |
| **Speed** | ~30 min downloads | Resumable 6-worker build (`scripts/pipeline/build_full_dataset.py`), raw FITS deleted after each star (~200 MB of views) | A full-catalog build takes a few hours on a laptop |
| **Web app** | V2 CNN | Star Gazer by default (`--model v2` / `v1_5` still available), cached views, progress bar | Same app serves every version |
| **Artifacts** | Model git-ignored | Model + detailed results committed only encrypted (`secure/star_gazer_v3.partNN.enc` + `MANIFEST.json`) | Public repo, private trained model; headline metrics stay public |
| **Tests** | — | `pytest` suite in `tests/` (views, model plumbing, project checks) | Catch regressions in the pipeline |

</details>

<details>
<summary><b>Week-by-week log</b></summary>

| Week | Date | Tasks |
|---|---|---|
| Week 1 | Feb 17 | Get dataset, set up Colab environment, install dependencies |
| Week 2 | Feb 24 | Train and fine-tune 1D CNN model architecture |
| Week 3 | Mar 3 | Test, evaluate results, and complete documentation |
| Week 4 (V1 Completed) | Mar 6 | V1 finished — 59.38% accuracy, 0.573 AUC; targets not met, began planning V1.5 |
| Week 5 | Mar 10 | V1.5 planning: identified dataset size, caching, and parallelism as key improvements |
| Week 6 | Mar 17 | Implemented Google Drive checkpointing and ThreadPoolExecutor downloads |
| Week 7 | Mar 24 | Expanded dataset to 500 per class (1,000 total); added EDA step (Step 2.5) |
| Week 8 | Mar 31 | Added Before/After training comparison (Cell 14.5); fixed KOI-203 → KOI-114 FP example |
| Week 9 | Apr 7 | Built Gradio web frontend (Step 12); switched model save format to `.keras` |
| Week 10 | Apr 14 | Full V1.5 training run; evaluated results and compared against V1 baseline |
| Week 11 | Apr 21 | Documentation pass: cleaned notebook, added data source comments and markdown cell |
| Week 12 | Apr 28 | Portfolio deliverables: README updated, PPTX presentation created |
| Week 13 (V1.5 Completed) | May 8 | V1.5 finished — 70.44% accuracy, 0.771 AUC; +11% and +0.198 improvement over V1 |
| V2 (Colab draft) | Mar 21–22 | Started V2 on Colab (titled "V3"): 2,000 KOIs per class, augmentation and diffusion experiments; not finished |
| V2 (Completed) | Oct 6 | Migrated to VS Code with the 3,576-curve dataset: local package, resumable parallel downloads, Colab-file import, duplicate removal, corrected example KOIs, Terms of Use. 73.32% accuracy, 0.830 AUC |
| V3 Star Gazer (Completed) | Oct 7 | All-quarter views for every labelled KOI, catalog features, multi-branch model, star-grouped split, ablation, encrypted artifacts, tests. 97.23% accuracy, 0.994 AUC — all targets met |
| Kepler Star Map | Oct 12 | Pixel star map of 3,611 Kepler stars and 1,975 drawn systems, live on GitHub Pages; code-review fixes; security hardening (CSP, pinned CI, CodeQL, dependency audit) |

</details>

<details>
<summary><b>Resources</b></summary>

| Resource | Details |
|---|---|
| **Compute** | Local laptop CPU (no GPU). V1/V1.5 used Google Colab (T4 GPU). The V3 dataset build takes a few hours (network-bound) and training a few more |
| **Cost** | $0 — NASA data is public |
| **APIs** | None requiring keys — NASA Exoplanet Archive and MAST public APIs |

</details>

<details>
<summary><b>Risks and mitigation</b></summary>

| Risk | Probability | Mitigation |
|---|---|---|
| Light curves with too many NaN values or gaps | High | V1–V2: 4-stage quality filter. V3: quality-flag masking, per-quarter normalisation, KOIs that cannot be folded are logged and skipped |
| Model fails to hit accuracy targets | Resolved in V3 | All quarters, multi-view inputs, catalog features; ablation shows each one's contribution |
| Information leakage (inflated scores) | Medium | Split by star; NASA disposition / score / false-positive flag columns never used; Robovetter diagnostics only in a labelled ablation |
| NASA MAST unavailable / rate limiting | Medium | Resumable per-KOI cache, retries with backoff, modest worker count (Terms §3), failed stars logged for `--retry-failed` |
| Web page or CI abused (script injection, compromised action, vulnerable dependency) | Low | Strict CSP and escaping; SHA-pinned actions with minimal permissions; CodeQL, pip-audit and Dependabot ([SECURITY.md](SECURITY.md)) |
| Losing the encryption key | Low | Back up `.secrets/star_gazer.key` (e.g. in a password manager); otherwise retrain with `train_star_gazer.py` |
| TensorFlow install on Windows-on-ARM | Medium | Use the x64 Python build (runs under emulation) |

</details>

<details>
<summary><b>AI usage log</b></summary>

| Date | Tool | Task | Notes |
|---|---|---|---|
| Feb 24, 2026 | Claude (Anthropic) | Notebook setup, debugging | Used for code generation and error fixing |
| Mar 6, 2026 | Gamma AI | Slide design & visualization | Used to design and structure project presentation slides from written content |
| May 2026 | Claude (Anthropic) | README, cleaned notebook, portfolio PPTX | Used to generate portfolio documentation deliverables |
| Oct 6, 2026 | Claude Code (Anthropic) | V2 migration to VS Code | Repo reorganisation, `src/kepler_cnn` package, V2 notebook, Colab import script, Terms of Use |
| Oct 7, 2026 | Claude Code (Anthropic) | V3 Star Gazer | All-quarter view pipeline, hybrid model, training/ablation script, encrypted artifacts, tests, V3 notebook, cross-version chart, README |
| Oct 12, 2026 | Claude Code (Anthropic) | Kepler Star Map, code-review fixes, security | Pixel star map web page and its data export, GitHub Pages deploy, saliency/CV/candidate scripts, code-review fixes, security hardening and CI scanning |

</details>

## Contact

- **Email:** franciscomed927@gmail.com
- **GitHub:** [med27-coder](https://github.com/med27-coder)
- **LinkedIn:** [Francisco Medina](https://www.linkedin.com/in/francisco-medina-9b015b380/)
