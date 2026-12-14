# More confirmed giants from TESS (Colossus 3 program, phase 7)

**14 December 2026. Descriptive only: nothing trained, nothing chosen.** Phase 7 of the large-planet program
([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6). Script:
[`scripts/experiments/tess_giants_audit.py`](../../scripts/experiments/tess_giants_audit.py); the rule was written into
it before the run.

Kepler's hard region of giant sizes (6 to 30 Earth radii) holds only **183 confirmed planets** against 652 false
positives, and Colossus's giant results have been too uncertain to decide because of it (Colossus 3a: +1.6 points,
-5.1 to +5.7). TESS has looked at the whole sky, and giants are what it finds most easily.

## The data

- The TOI table from ExoFOP (retrieved 13 December 2026, 8,183 TOIs), with the TESS Follow-up Observing Program's
  dispositions (TFOPWG).
- NASA's planetary systems table (`pscomppars`), matched by TIC ID, for how each planet's mass is known.

## What TESS adds

| TOIs of 6 to 30 Earth radii | Count |
|---|---|
| All | 5,257 |
| Confirmed (CP) or known planets (KP) | **787** |
| of which matched to NASA's table | 738 |
| of which mass measured to 3 sigma or better | **651** (88% of those matched) |
| of which not on a Kepler (KOI) star | **615** |
| False positives (FP) | **849** |
| False alarms (FA) | 25 |
| Still candidates (PC, APC) | 3,590 |

**The rule** (fixed before the run): TESS giants are worth adding to 3b's training data if the planets with a mass
measured to 3 sigma, and not on a KOI star, number at least 183 (double Kepler's), with at least as many false
positives. **615 and 849: earned.** TESS would more than quadruple the confirmed giants.

## Label quality

- **Planets: strong.** 88% of the matched planets have a measured mass. A measured mass
  is the strongest confirmation there is, stronger than the statistical validation many Kepler planets have.
- **False positives: less transparent.** ExoFOP's comments give a reason for about half: 188 mention a nearby
  eclipsing binary, 157 an eclipsing binary, 95 a V shape, 82 a centroid or off-target signal, 68 a secondary
  eclipse, 54 an odd-even difference. **395 (47%) mention none of these.** Their labels stand on the TFOPWG's
  decision, which is the community standard, but the reason is not recorded in a form this audit can check.
- **Radii: no sign of Kepler's bias.** The TOI radius and NASA's adopted radius agree for planets (median ratio
  1.006). TOI radii come from the TESS pipelines, worked out the same way for every TOI whatever its label. That
  avoids the bias Kepler's table has, where planets' stars were refined and false positives' were not (phase 3).

## Differences from Kepler to plan for

- **Nearby binaries.** TESS's pixels are 21 arcseconds wide, against Kepler's 4, so a nearby eclipsing binary blends
  in more often. These are the largest named group of TESS false positives (188). A model could learn TESS-specific
  cues, so the mission must be tracked in the evaluation.
- **Light curves.** 3,883 of the giant TOIs come from full-frame images only (the QLP pipeline), 1,366 have 2-minute
  SPOC light curves. The median TOI has 3 sectors, often 27 days each: fewer transits than Kepler's four years.
  Star Gazer's views carry over to TESS data, though noisier ([EXPERIMENTS_V3.md](EXPERIMENTS_V3.md), TESS transfer
  test).
- **Brightness.** Median TESS magnitude 11.5 for planets and 11.3 for false positives: similar, so brightness is not
  an easy shortcut.

## Kepler stars seen by both missions

81 giant TOIs lie within 2 arcseconds of a KOI star: 70 known planets (mostly Kepler's own), 7 candidates and 4 false
positives. **Each must sit on the same side of every split as its Kepler star, or be left out.** Otherwise the same
planet would be in training and test under two names. 3b leaves them out: the 615 count already does, and 4 of the 849 false positives drop out too.

## What follows for 3b

- **TESS giants join 3b's training data as a separately measured change.** The 615 planets with measured masses not on
  Kepler stars, and the 845 false positives not on Kepler stars, with views built from TESS light curves.
- The headline stays on Kepler's star-grouped folds, so that 3b is compared with 3a on the same ground. TESS examples
  only ever join the training side, and results on TESS giants are reported separately.
- TESS candidates (PC, APC) are not labels and stay out.
- Outputs (git-ignored): `results/tess_giants/` (giants.csv, summary.json).
