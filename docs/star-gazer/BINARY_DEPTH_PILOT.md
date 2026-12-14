# Would the detached non-KOI binaries look like giants? (Colossus 3 program, binary-depth pilot)

**13 December 2026. A pilot, descriptive only: nothing trained, nothing chosen.** It follows phase 4
([BINARY_NEGATIVE_AUDIT.md](BINARY_NEGATIVE_AUDIT.md)) of the large-planet program
([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6). Script:
[`scripts/experiments/binary_depth_pilot.py`](../../scripts/experiments/binary_depth_pilot.py); the rule below was
written into it before the run.

## The question and the rule

Kepler eclipsing binaries that never became KOIs could be extra negatives for Colossus, but only if their eclipses look
like a giant planet's transit: 6 to 30 Earth radii on their star, with no obvious secondary eclipse. **The rule:** they
earn a place in 3b if at least 30 such binaries are found (about 5% of the 652 false positives in that size range of
V3's labelled set).

## A correction to phase 4

Phase 4 counted "about 165 detached" non-KOI binaries. That count included the 123 whose morphology the Villanova
catalogue leaves unmeasured (written as -1, which fell into the "under 0.5" bin). **Only 40 have a measured
morphology under 0.5.** The phase 4 report keeps its number with a note pointing here.

## Result: not earned

| Equivalent size (sqrt of the primary depth times the star's Gaia radius) | Binaries |
|---|---|
| under 6 Earth radii | 15 |
| **6 to 30 Earth radii** | **4** (2 with no secondary seen) |
| 30 to 100 | 7 |
| over 100 | 13 |
| no Gaia radius | 1 |

**2 binaries pass where 30 were needed.** Most detached non-KOI binaries are much too deep: eclipses of 5% to 50% of
the light, often on giant stars of 6 to 18 solar radii, where any model already says "binary".

The "under 6" row is mostly a measurement failure, not small eclipses: 11 of the 15 have periods of 300 to 1,100 days,
so only one or two eclipses fall in the data, and the fold at the catalogue epoch often misses them (half-depth widths
of 30 to 350 hours are noise, not eclipses). Even if all 15 belonged in the 6 to 30 band, the count would be 19, still
under 30. The conclusion does not depend on them.

## What follows

- The detached non-KOI binaries are **not** a source of giant-like negatives for 3b. The 123 with unmeasured morphology
  were left out by the rule; measuring them is possible, but the 40 measured ones give little reason to expect many
  giant-like eclipses among them.
- Negatives for 3b stay the KOI false positives, with injected transits (phase 8) as the way to add examples.
- Outputs (git-ignored): `results/binary_depths/` (depths.csv, summary.json). Light curves are cached in
  `data/interim/lc/` (git-ignored).
