# Where does the dimming happen? (Colossus 3 program, phase 5: the difference-image pilot)

**13 December 2026. A pilot, descriptive only: nothing trained for use, nothing chosen on the test split.** Phase 5 of
the large-planet program ([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6), as the owner answered on 12
December ("a 200-KOI pilot only"). Script:
[`scripts/experiments/diff_image_pilot.py`](../../scripts/experiments/diff_image_pilot.py); the sample, the method
and the rule were written into it before any image was measured.

## The question

A background eclipsing binary a few arcseconds from the target dims different pixels than the target's own. Kepler's
pipeline measured this already (koi_dicco_msky and koi_dikco_msky), and Star Gazer uses those two numbers. So the
pilot asks: **do our own difference images, measured per quarter from Kepler's target pixel files, add anything
beyond what Star Gazer already has, for giant-sized signals?**

## The sample and the method

200 KOIs, fixed by a seed before any measurement:
- all 40 confirmed giants Star Gazer misses (phase 2);
- from the hard region of 6 to 30 Earth radii (Gaia radii; phase 3):
  - 80 other confirmed planets;
  - 60 false positives without NASA's centroid flag;
  - 20 false positives with it, as positive controls.

Every long-cadence pixel file of each star was used (about 5 GB). The method, per quarter:
- for each transit, the out-of-transit image minus the in-transit image, with the star's other KOIs masked;
- the centroid of that difference, placed on the sky with the file's coordinates;
- that centroid compared with the star's out-of-transit centroid and with its catalogue position.

Quarters count when the difference is at least 5 times its noise. Offsets are averaged on the sky over the usable
quarters, with a 0.1 arcsecond error floor. 184 KOIs had 2 or more usable quarters; the other 16 had too few.

**The rule:** leave out the centroid-flagged false positives (their labels came partly from this very test). Then add
our two offsets to Star Gazer's out-of-fold score in a logistic regression, using 5-fold cross-validation repeated 50
times and a 2,000-draw bootstrap. The difference images earn a 3b registration only if the 95% interval of the AUC
gain lies above zero.

## The method works

| Check | Result |
|---|---|
| Our offset from the out-of-transit centroid against NASA's (Spearman) | **0.85** (180 KOIs) |
| Our offset from the catalogue position against NASA's | 0.57 |
| Centroid-flagged false positives (positive controls) with a significant offset | **18 of 20**; median offset 6.3 arcseconds |

Our measurement finds what NASA's found, so a "no" below is not the method failing to see offsets.

## Result: not earned

| AUC, planet against false positive (161 KOIs, flagged false positives left out) | |
|---|---|
| Star Gazer's out-of-fold score | 0.930 |
| Our out-of-transit offset alone | 0.598 |
| NASA's dicco_msky alone | 0.618 |

| Logistic regression, cross-validated | AUC | Gain (95% interval) |
|---|---|---|
| Star Gazer's score only | 0.927 | |
| plus **our** two offsets | 0.925 | **-0.003 (-0.012 to +0.006)** |
| plus NASA's two offsets (reference) | 0.925 | -0.002 (-0.006 to +0.002) |

**The gain is zero within its interval, so the difference images do not earn a 3b registration.** Once the false
positives NASA caught with this very test are set aside, the giant false positives that remain are mostly **on
target**:

| Group | Median offset from the catalogue position | Offset significance over 3 |
|---|---|---|
| Confirmed | 0.40 arcseconds | 23 of 80 |
| False positives without the flag | 0.47 arcseconds | 20 of 51 |
| Missed confirmed giants | 0.53 arcseconds | 13 of 33 |

The dimming happens on the target star. That makes them eclipsing binaries in the target itself, or blends closer than
Kepler's 4-arcsecond pixels can split. No pixel-level test can separate those. The missed giants look like the other
planets in this respect, so difference images would not rescue them either.

(The significance column is generous: about a quarter of confirmed planets pass 3, so our error floor is too small for
bright stars. That does not change the rule's answer, which uses the offsets as continuous inputs.)

## What follows

- Difference images are **dropped from 3b**. NASA's two centroid numbers, already in Star Gazer, carry the same
  information.
- Giant false positives on target are best separated by the star itself: Gaia radii (phase 3), Gaia binarity (phase
  6) and the shape of the eclipse. That is where 3b's effort goes.
- Outputs (git-ignored): `results/diff_image_pilot/` (measurements.csv, summary.json, and images/ with each KOI's
  difference and out-of-transit images per usable quarter, for a person to look at). Pixel files are cached in
  `data/interim/tpf/` (git-ignored, about 5 GB, safe to delete).
