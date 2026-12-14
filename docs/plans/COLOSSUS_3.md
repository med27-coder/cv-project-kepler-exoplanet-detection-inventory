# Plan: a more accurate Colossus (Colossus 3)

**Status (13 December 2026): Colossus 3a run and not adopted** (giants inconclusive, non-inferiority passed:
[COLOSSUS_3A_RESULTS.md](../star-gazer/COLOSSUS_3A_RESULTS.md)). Path A was registered as Colossus 3a,
[COLOSSUS_3A_PREREGISTRATION.md](../star-gazer/COLOSSUS_3A_PREREGISTRATION.md) (calibration by Platt scaling, no
class weights, new folds, the laptop CPU). Written as a plan on 21 October 2026: nothing is trained until the user picks a path, and then a pre-registration
comes first (like [V4B_PREREGISTRATION.md](../star-gazer/V4B_PREREGISTRATION.md)), judged on folds no earlier attempt
has seen. V3 stays the model of record either way.

## 1. What the three registered attempts taught us

| Attempt | Giants found at V3's false-alarm rate | Overall | Verdict |
|---|---|---|---|
| Colossus (catalogue numbers only, a tree model) | 72% vs V3's 81% | | failed: without the light curve it can't see the transit's shape |
| Colossus 2 (V3's network + physics features, fine-tuned on giants) | **86.4%** vs 81.0% | 96.69% vs 97.02%: **failed** | ranks giants better, but its probabilities run high |
| V3.1 (the same network for every KOI, fresh folds) | 82.6% vs 83.7% | 96.95% vs 97.18% | failed: the earlier lead did not replicate |

Two lessons stand out:

- **Ranking is not the problem; calibration is.** Colossus 2 sorts giants well (better than V3 at the same false-alarm
  rate), but at 50% it calls a binary star a planet about three times as often as V3 (2.6% vs 0.9% of giants), and on
  the map's candidates it calls 33% of giants planets where V3 calls 16%. That one flaw is what failed its test.
- **The data is small.** There are only 184 confirmed giants. A difference of a few points in recall is within the
  noise (one standard error is about 3 points), so a real gain must be large, or tested on more evidence.

## 2. Ideas, cheapest first

### A. Fix the calibration (no new model)
- **Temperature scaling or isotonic regression**, fitted on each fold's inner validation giants only (never the
  test fold), so a 50% score means about 50%. This keeps Colossus 2's ranking (its 86%) and should stop the
  over-calling that cost the combined accuracy.
- **Drop the class weights in fine-tuning** (they told it planets were rarer than they are, so it over-called), or
  use a focal loss.
- **Expected effect:** the combined system's accuracy back to V3's level or better, giant recall kept. This is the most
  likely single win.

### B. Better evidence for giants (new features)
Most giant false positives are eclipsing binaries, often a background star blended into the pixel. Signals that tell
them apart, in order of expected value:
- **Difference images**: where on the camera the light dims during transit. An offset from the target star is the
  strongest sign of a background binary. Heavier downloads (the target pixel files); a pilot on 200 KOIs first.
- **Out-of-transit variability**: ellipsoidal swelling and Doppler beaming, which a close binary shows across its
  whole orbit and a planet barely does.
- **Secondary eclipses away from phase 0.5** (eccentric binaries), widening today's secondary view.

### C. More and better training examples
- **Injection and recovery:** add synthetic giant transits and synthetic binaries into real Kepler light curves, so the
  model sees thousands of labelled giants instead of 184. A standard technique in the field (Kepler's own pipeline was
  tested this way).
- **Augmentation** of the real giants (small phase shifts, added noise at Kepler's noise level).

### D. Combine instead of hand off
- **Stacking:** a small calibrated model that takes V3's and Colossus's scores (plus the planet's radius) and learns
  how much to trust each, fitted on inner folds. Replaces the fixed 6 to 10 Earth-radii blend.
- **A few seeds averaged** (an ensemble) to steady a model trained on so few giants.

## 3. How it would be judged (the registration's backbone)

- **New folds:** a fold seed never used by V3, Colossus, Colossus 2 or V3.1.
- **Primary endpoints, both required:** (1) recall of confirmed giants at V3's false-alarm rate, better than V3;
  (2) the combined system's accuracy over all KOIs no worse than V3's minus 0.2 points.
- **Secondary:** Brier score and expected calibration error on giants (the flaw being fixed), AUC, recall above 15
  Earth radii.
- **The prospective test:** NASA's rulings since 14 October 2026 (`web/data/resolutions.js`) on candidates neither
  model has seen ruled. Small at first, but it can't be shaped by any choice we make.
- **Honest limits stated up front:** with 184 giants, a gain under about 5 points is not distinguishable from noise.

## 4. Suggested path

1. **Colossus 3a = A only** (calibration and no class weights), registered and run first: days on the laptop CPU, no
   new data, and it targets the exact reason Colossus 2 failed.
2. If it passes, it can replace Colossus 2 as the EXPERIMENTAL switch on the map, and it becomes a candidate to adopt.
3. Then **B** (a difference-image pilot) and **C** (injections) as a Colossus 3b, each with its own registration.

## 5. Decisions for the user

1. Start with 3a (calibration only), or go straight to a bigger 3b with new features?
2. Difference images: worth the heavier downloads (a pilot first, recommended)?
3. Injection and recovery: add synthetic giants to training (more work, likely the biggest long-term gain)?
4. Compute: keep to the laptop CPU (days per attempt), or use a free cloud GPU for 3b?

**Answered (12 December 2026):** 1. 3a first; 2. a 200-KOI pilot only; 3. yes, later in 3b, measured separately
from any other change; 4. the laptop CPU, a cloud GPU only if the difference-image work grows.

## 6. The large-planet program, after 3a (12 December 2026)

The giant problem looks like a **data** problem more than an architecture one: 184 confirmed giants, and most giant
false positives are eclipsing binaries. Each phase below is measured before the next, and anything that trains a
model is registered first ([../star-gazer/MODELS.md](../star-gazer/MODELS.md), statistical standard).

**What the numbers already say** (`scripts/experiments/disagreement_audit.py`, Gaia check of 12 December 2026):
- 35 confirmed giants are missed by Star Gazer (`results/disagreement/giant_failures.csv`, local, with Colossus 2's
  score beside each).
- **Stellar radii are uneven.** Re-scaled with Gaia's uniform stellar radii (Berger et al. 2020), false-positive
  giants grow by a median 26% while confirmed giants do not change (NASA refined the stars of confirmed systems and
  left defaults elsewhere): the table's radius partly encodes the label. 12% of confirmed "giants" fall below 6 Earth
  radii with Gaia, so they belong to Star Gazer's side of the hand-off.
- **Above about 30 Earth radii nothing is a planet**: 1,604 KOIs reach that size with Gaia radii, 6 of them
  confirmed. The hard region is roughly 6 to 20 Earth radii, where Colossus's effort should go.

| Phase | What | Output | Trains a model? |
|---|---|---|---|
| 1 | **Colossus 3a**: calibration, no class weights | run 13 Dec: not adopted ([results](../star-gazer/COLOSSUS_3A_RESULTS.md)) | yes (registered) |
| 2 | **Giant failure inventory**: each missed giant with its views, saliency, Gaia radius and NASA's flags; one line of cause each | **done 13 Dec**: [GIANT_FAILURES.md](../star-gazer/GIANT_FAILURES.md) (40 missed on either split, 25 on both; grazing and over-20-radii giants stand out; leads: hot Jupiters' own light, timing variations; reading the views is left for a person) | no |
| 3 | **Gaia-uniform radii and the hand-off**: re-cut the giant set by Gaia radius; how many KOIs move, how the 6 to 10 blend changes | **done 13 Dec**: [GAIA_RADII_AUDIT.md](../star-gazer/GAIA_RADII_AUDIT.md) (giants' table radii run 26% small for false positives, not for planets: use Gaia radii in 3b, and train on the Gaia-cut set) | no |
| 4 | **Villanova eclipsing binaries** (about 2,900 Kepler binaries): overlap with the KOI false positives, how many new negatives they add, whether their labels agree with NASA's | **done 13 Dec**: [BINARY_NEGATIVE_AUDIT.md](../star-gazer/BINARY_NEGATIVE_AUDIT.md) (92% of period-matched KOIs are false positives; 60 confirmed planets conflict, 19 giants, 7 of them among the missed; about 165 detached non-KOI binaries are useful negatives; corrected below: 40 measured, 2 giant-like) | no |
| 5 | **Difference-image pilot** (200 KOIs from Kepler's pixel files): does the location of the dimming separate binaries the views cannot? | **done 13 Dec**: [DIFF_IMAGE_PILOT.md](../star-gazer/DIFF_IMAGE_PILOT.md) (not earned: the method agrees with NASA's offsets, but adds nothing to Star Gazer, gain -0.003 (-0.012 to +0.006); the remaining giant false positives dim on target; dropped from 3b) | pilot: no |
| 6 | **Gaia binarity** (RUWE, the non-single-star catalogue; `scripts/data/fetch_gaia_ruwe.py` exists): a companion flag | **done 14 Dec**: [GAIA_BINARITY_AUDIT.md](../star-gazer/GAIA_BINARITY_AUDIT.md) (not earned: gain +0.0009, -0.0004 to +0.0022; missed giants carry companion signs as often as false positives, so the flag would push them down) | no |
| 7 | **More confirmed giants**: TESS planets confirmed by follow-up (hot Jupiters), with their label quality, and stars seen by both missions kept on one side of every split | **done 14 Dec**: [TESS_GIANTS_AUDIT.md](../star-gazer/TESS_GIANTS_AUDIT.md) (earned: 615 giants with masses measured to 3 sigma, not on Kepler stars, and 845 false positives; they join 3b's training side as a separately measured change, the headline stays on Kepler's folds) | no |
| 8 | **Colossus 3b**: the features and data the phases above justify, plus injected giant transits, each change measured separately | registration, then run | yes (registered) |

**Two more pilots (13 December 2026)**, from the phase 2 and 4 leads, each with its rule fixed before the run:
- [TIMING_PILOT.md](../star-gazer/TIMING_PILOT.md): transit-timing variations smear the views of 54% of the missed
  giants against 15% of caught ones (10 against 4 counting only scatters over 30 minutes). **Earned**: 3b includes
  timing-corrected folding with published transit times (Holczer et al. 2016), as its own measured change.
- [BINARY_DEPTH_PILOT.md](../star-gazer/BINARY_DEPTH_PILOT.md): only 2 of the 40 measured detached non-KOI binaries
  look like 6-to-30-Earth-radii transits (30 needed). **Not earned**: no extra binary negatives in 3b. (It also
  corrects phase 4's count: 123 of its 165 had no measured morphology.)

**Owner's decision (14 December 2026):** the 3b scope is approved (Gaia radii, the Gaia-cut giant set,
timing-corrected folding), and TESS giants are split off into **Colossus 3c**, registered separately, so each gain
can be traced to its source. Registration (committed 14 Dec, before any 3b code or training): [COLOSSUS_3B_PREREGISTRATION.md](../star-gazer/COLOSSUS_3B_PREREGISTRATION.md).

The order puts the no-training audits (2 to 4) before the expensive work (5, 7), and every new feature or data source
earns its place in a measured pilot before it reaches a registration.
