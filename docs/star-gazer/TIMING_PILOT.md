# Do timing variations smear the views of missed giants? (Colossus 3 program, timing pilot)

**13 December 2026. A pilot, descriptive only: nothing trained, no model scored.** It follows the lead in phase 2
([GIANT_FAILURES.md](GIANT_FAILURES.md)) of the large-planet program ([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md),
section 6). Script: [`scripts/experiments/timing_pilot.py`](../../scripts/experiments/timing_pilot.py); the sample
and the rule were written into it before the run.

## The question and the rule

Star Gazer folds every transit at one fixed period. A planet tugged by a neighbour arrives early or late, so its folded
transit blurs: shallower and wider, less like a planet. The pilot measured each transit's time for the **40 confirmed
giants Star Gazer misses** and, as a control, **40 confirmed giants it catches** (drawn at random with a fixed seed).
It used each star's long-cadence light curve, detrended as the views are, and slid a box of the catalogue's depth and
duration. What is left after a straight-line ephemeris is the timing variation.

**The rule:** a KOI's views are *smeared* when its timing scatter (robust: 1.4826 times the median absolute deviation)
is over 10% of its transit duration. Timing-corrected folding earns a place in 3b if smeared views are at least twice
as common among missed giants as among caught ones, and folding at the measured times gives a deeper transit for most
of the smeared missed giants.

## Result: earned by the rule, with two caveats

| | Missed giants | Caught giants |
|---|---|---|
| Measured (3 or more transits) | 39 of 40 | 39 of 40 |
| **Smeared** (scatter over 10% of the duration) | **21 (54%)** | **6 (15%)** |
| Deeper when folded at the measured times | 15 of the 21 | 4 of the 6 |
| Median timing scatter over duration | 0.11 | 0.04 |

Smeared views are 3.5 times as common among the missed giants, and most get deeper when corrected. By the rule fixed
in advance, **timing-corrected folding earns a place in the 3b registration**.

The clearest cases are known timing-variation systems. With the catalogue's fixed ephemeris, the transit nearly
vanishes from the fold:

| KOI | Timing scatter | Folded depth, fixed then corrected (ppm) |
|---|---|---|
| KOI-134.01 | 7 hours | 223 then 4,594 |
| Kepler-9 b | 113 minutes | 359 then 3,355 |
| Kepler-9 c | 113 minutes | 85 then 252 |
| Kepler-87 c | 4.3 hours (4 transits) | 964 then 1,004 |

Kepler-24 e, Kepler-359 d and Kepler-1659 b also show variations over an hour. Among the caught giants, Kepler-46 b and
Kepler-419 b are known timing-variation planets that Star Gazer catches anyway: deep, long transits survive some blur.

**Caveat 1: timing noise is counted as variation.** Kepler's long cadence is 29.4 minutes, and on short or grazing
transits (Kepler-1 b, Kepler-76 b, Kepler-785 b, Kepler-1520 b, Kepler-447 b) a scatter of 11 to 18 minutes is more
likely the box fit's own noise than a real variation. As a check (not the rule): counting only scatter over 30 minutes
leaves **10 missed giants against 4 caught**, still 2.5 times as common.

**Caveat 2: the corrected depth is biased upward.** Each transit's time is chosen where the box fits best, which makes
the folded transit deeper even when there is no real variation. So "deeper when corrected" is weak evidence by itself.
The large gains above (Kepler-9 b, KOI-134.01) are far beyond that bias; the small ones are not.

## What follows for 3b

- The 3b registration should include **timing-corrected folding as its own measured change**, with transit times from
  a published catalogue (Holczer et al. 2016, ApJS 225, 9: transit times of about 2,600 KOIs), not from these box
  fits. That avoids both caveats. KOIs not in the catalogue keep the fixed ephemeris.
- The correction must be applied to every KOI the same way, whatever its label, so it cannot leak the label.
- Kepler-87 c gains little: with only 4 transits its blur is not the main problem (its Gaia radius is under 6 Earth
  radii, phase 3, so it leaves the giant set).
- Outputs (git-ignored): `results/timing_pilot/` (timing.csv, summary.json). Light curves are cached in
  `data/interim/lc/` (git-ignored).
