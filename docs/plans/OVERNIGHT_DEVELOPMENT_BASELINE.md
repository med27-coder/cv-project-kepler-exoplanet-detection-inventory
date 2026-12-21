# Overnight development: baseline (KEP-001, 20 December 2026)

The state of the Kepler Star Map at the start of the owner's development cycle, checked in the repository and on
the live site rather than taken from earlier reports. Plan: the owner's master plan (KEP-001 to KEP-022) of
20 Dec 2026; navigation detail in [NAVIGATION_FINDINGS.md](NAVIGATION_FINDINGS.md) and
[NAVIGATION_IMPROVEMENT_ROADMAP.md](NAVIGATION_IMPROVEMENT_ROADMAP.md).

## Release and branches

| What | State |
|---|---|
| Live release | **v1.9.9.9.9.9** (main `f8ac87d`, tag and GitHub Release published 20 Dec; Pages deployed) |
| Working branch | `overnight-observatory`, level with main at the start; Sprint 2 work is committed on top of it, not released |
| Sprint 1 | live: checked on the published site (below) |
| CI on `f8ac87d` | `pytest` and `database` passed |

## Live check of v1.9.9.9.9.9 (Playwright against the published site)

| Owner's check | Result |
|---|---|
| Live script is the new version | pass (`starmap.js?v=1.9.9.9.9.9`) |
| Phone: a chip, then a map tap, bring the system into view | pass |
| MAP ↑ returns to the map and focuses it | pass |
| Mars, Jupiter, Neptune open their profiles | pass |
| Earth still opens home and finds its egg | pass |
| Pluto still its own egg; planet searches leave the Solar System egg hidden | pass |
| Keyboard skip link: the first Tab, Enter reaches the map | pass |
| Achievements still awarded | pass |
| No layout shift at load | phone pass (0.002); **wide screen fail on a first visit (0.44)**: the pixel fonts arrived after the first paint. Return visit 0.01. Not caused by the release (the audit measured with fonts cached); fixed in Sprint 2 by preloading the fonts |
| Page errors | none |

## What exists (improve, don't rebuild)

UNIVERSE scales (`56-universe.js`), Captain's Log (`49g-log.js`), explorer profile (`49h-profile.js`), Star Gazer
pages and the RESEARCH and PREDICTIONS tabs (`48d-models.js`, `49n-journal.js`, `48b-predictions.js`), reduced
motion, the Solar System with planet profiles, moon pages, FLIGHT LOG and discovery credits, Kepler's 21 CCD modules
(`data/ccd.js`, drawn by the CCD toggle).

## Navigation findings: state

| Finding | State |
|---|---|
| NAV-002, 004, 009, 010 | fixed, live (v1.9.9.9.9.9) |
| NAV-014 | fixed for return visits (live); first visits fixed on the branch (font preload) |
| NAV-001, 006, 007, 008, 013 | built on the branch (Sprint 2), not released |
| NAV-003, 005, 012 | open |
| NAV-011, 015, 016 | backlog |

## Tests

Before this cycle: 300 (pytest, the browser tests included). Sprint 2 adds 3 browser tests and extends the Captain's
Log test. Tooling: Playwright Chromium; the database tests run in CI (`database` job, Supabase locally only with
Docker Desktop).

## Safe to change / needs the owner

- Safe (Level 1): navigation fixes, tests, docs, measurements, audits.
- Owner first: any release; the MEET STAR GAZER redesign; the Sector Explorer's interaction design; changes to
  scientific values; anything touching saved progress or achievement ids.
- Out of scope: cloud infrastructure, Star Gazer V3's model.
