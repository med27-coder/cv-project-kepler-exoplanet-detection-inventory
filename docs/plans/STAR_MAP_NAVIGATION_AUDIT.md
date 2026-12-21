# Star map navigation audit: scope and method (20 December 2026)

**Status, 20 Dec 2026:** run on v1.9.9.9.9.8; 16 findings (2 high, 7 medium, 7 low). Sprint 1 (NAV-002, 004,
009, 010, 014) released in v1.9.9.9.9.9; Sprint 2 (NAV-001, 006, 007, 008, 013) built on the branch, not released.

The owner asked for an audit of how people move around the Kepler Star Map before any new navigation is built
(the proposed Sector Explorer included). This file is the scope and method, written before the audit ran. The
results are in three companion files:

- [NAVIGATION_FINDINGS.md](NAVIGATION_FINDINGS.md): what was observed, one `NAV-xxx` entry per issue, with evidence.
- [SECTOR_EXPLORER_FEASIBILITY.md](SECTOR_EXPLORER_FEASIBILITY.md): whether and how sectors fit the map.
- [NAVIGATION_IMPROVEMENT_ROADMAP.md](NAVIGATION_IMPROVEMENT_ROADMAP.md): the fixes in order, for the owner to approve.

## Ground rules

- **Read-only.** The audit changes nothing on the site or in the Star Gazer models. It runs the site in a browser
  (Playwright, Chromium) and reads the code; fixes wait for the owner's review of the findings.
- **Already built, to improve rather than rebuild** (owner, 20 Dec 2026): the UNIVERSE scales (`56-universe.js`,
  `UNIVERSE_SECTORS.md` section 8), the Captain's Log (`49g-log.js`), the explorer profile (`49h-profile.js`), the
  Star Gazer research pages (`48d-models.js`, the RESEARCH tab `49n-journal.js`, PREDICTIONS `48b-predictions.js`)
  and reduced motion (the operating system's setting, honoured by every animation).
- **Evidence, not assumptions.** Every finding names how it was seen: a browser run, a measurement or a line of code.
  Problems that were looked for and not found are recorded as such.
- Out of scope: cloud work, accounts, architecture rewrites, the Star Gazer model itself.

## What is inspected (phase A: inventory)

For each part, its job, how a player gets in and out, what it depends on, its limits and its regression risks:
the main map (the Kepler field, zoom, DEPTH, CCD chips, highlights), the UNIVERSE scales, the system view (TRUE
SCALE, KEPLER'S VIEW, FIT, zoom), planet and moon profiles, the Solar System (home view, moon pages, OUTER SOLAR
SYSTEM, EXPLORERS), search (type-ahead, easter-egg routing, `#hash` links), the Galleria tabs (Captain's Log,
profile, TOURS, RESEARCH, PREDICTIONS), the welcome screen and quick tour.

## How it is tested (phase B: journeys)

Each journey is run in a browser on a desktop (1280 x 1000, mouse and keyboard) and on a phone (390 x 844, touch),
counting the presses needed and noting dead ends, surprises and unclear controls:

1. **First-time explorer:** open the site, understand what the map is, pick a star, look at its system, open a
   planet's profile, get back to the map.
2. **Returning explorer:** search a known system, go to it, look at a planet, open the Captain's Log, carry on.
3. **Research:** find an exoplanet, read its measured values, its discovery and sources, reach Star Gazer's page
   for it.

Plus targeted checks: the browser's Back button after moving between systems, keyboard-only use (tab order,
visible focus), touch targets (WCAG 2.2's 24 x 24 pixel minimum, 2.5.8), an alternative to every drag (WCAG 2.2,
2.5.7), screen-reader labels, reduced motion, and performance.

## Performance measures

Lab measurements in Chromium on the published site, with and without 4x CPU slowdown (a stand-in for a
lower-powered phone): Largest Contentful Paint, Cumulative Layout Shift, the slowest response to a press (a lab
stand-in for Interaction to Next Paint), bytes loaded and JavaScript memory. Targets are Google's Core Web Vitals
(LCP 2.5 s or less, INP 200 ms or less, CLS 0.1 or less); they are meant for field data from real visitors, so lab
numbers are labelled as lab numbers.

## Criteria

Navigation clarity, navigation consistency, star map usability, zoom behaviour, search, accessibility,
performance, visual hierarchy, scientific navigation (profile, discovery, sources, Star Gazer), and the Sector
Explorer's feasibility.

## Finding format

```
## NAV-001: title
Area · Severity (Critical / High / Medium / Low) · Regression risk · Complexity · Recommendation
(fix now / next sprint / backlog)
Current behaviour / Expected behaviour / Steps to reproduce / Player impact / Evidence / Proposed improvement
```
