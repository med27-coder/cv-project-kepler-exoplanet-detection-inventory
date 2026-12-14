# The models: registry and versions

## Overview

The observatory has four models, each a specialist instrument with its own job and its own version numbers:

| Model | Hunts for | Status | Current version |
|---|---|---|---|
| **Star Gazer** | the generalist: is this Kepler signal a planet? | **model of record** | 3 |
| **Colossus** | giant planets, where Star Gazer is weakest | EXPERIMENTAL (shown on the map, never the model of record) | 2 (3a tested 13 Dec: not adopted) |
| **Kestrel** | faint, rarely seen planets that the standard pipeline may never have flagged | feasibility audit, part 1 done | none yet |
| **Nomad** | free-floating (rogue) planets, with no host star | feasibility study: protocol written | none yet |

Star Gazer finds what Kepler saw; Colossus judges the giants Star Gazer gets wrong; Kestrel, a small hawk that
spots what others can't, looks for the faintest worlds; Nomad looks for worlds that drift without a star.

New models are specialists beside Star Gazer, not successors to it. Star Gazer V3 stays the model of record until a
registered test says otherwise ([AUDIT_V3.md](AUDIT_V3.md): its design is frozen).

## Versioning rules

1. **Each model counts its own versions.** A new model starts at 1; Colossus 3 is the third Colossus, nothing to do
   with Star Gazer 3.
2. **Failed attempts keep their number.** A version that fails its test stays in the record and its number is never
   reused, so the next attempt takes the next number.
3. **Every version is registered before it is trained**: its design, data, metrics and decision rules, committed
   first, then judged on star-grouped folds it has never seen, and published whatever the result.
4. **Dated records are never rewritten.** Files written before this registry (12 December 2026) keep their names
   and contents; this page maps them to the new names. New files use the model's name, such as
   `COLOSSUS_3_PREREGISTRATION.md`.
5. **Model versions are not site releases.** The Kepler Star Map's numbers (1.9.9.x) count the site's releases;
   they never share numbers with the models.

## Statistical standard

How every model claim is judged, from 12 December 2026 (the earlier registrations already follow points 1 to 4):

1. **Fresh, star-grouped folds.** A registered test runs on folds no earlier attempt has used, and KOIs of one star
   always stay together (a star in both training and test would leak).
2. **Paired comparisons, clustered by star.** The challenger and its baseline score the same KOIs, and intervals
   resample **stars**, not KOIs (planets of one star are not independent). Tests built for independent samples (a
   two-proportion z-test, for example) are never used for two models scored on the same KOIs.
3. **Every number with its sample size and 95% interval**, and the effect stated as a difference with its interval.
   A point estimate alone never adopts anything.
4. **Error control that fits the claim.** When every primary endpoint must pass (an intersection-union test), each
   is judged at the 5% level and no correction is needed; when a claim rests on **any** of several endpoints,
   Holm-Bonferroni. Secondary measures and ablations are descriptive.
5. **Power before the run, never after.** Each registration states what effect its sample can detect, computed by
   [`scripts/experiments/power_analysis.py`](../../scripts/experiments/power_analysis.py) (simulation on the real
   sample where one exists). "Observed power" computed from the result itself is never reported: it adds nothing to
   the interval.
6. **Four outcomes, named in advance**: **pass** (the registered bound is met), **inconclusive** (the interval
   includes both the margin and no difference: the sample could not decide), **fail** (the estimate points the wrong
   way), **regression** (the whole interval is worse than the baseline). Only a pass adopts.
7. **Audits are descriptive.** A feasibility audit estimates and applies a decision rule fixed before it looks; it
   does not run significance tests, because nothing is being changed. Tests belong to a model's registration.
8. **A specialist must beat the baseline on its own population** and leave the whole no worse: Colossus is judged on
   giants and on the combined system's accuracy; a Kestrel would be judged on the signals it targets.

### Old names, new names

| Old name (in files written before 12 December 2026) | Name now |
|---|---|
| V1, V1.5, V2, V3 | Star Gazer 1, 1.5, 2, 3 |
| V3.1 | Star Gazer 3.1 |
| V4, "Colossus" (`V4_PREREGISTRATION.md`, `V4_RESULTS.md`, `scripts/pipeline/v4_giants_cv.py`) | Colossus 1 |
| V4b, "Colossus 2" (`V4B_PREREGISTRATION.md`, `V4B_RESULTS.md`, `scripts/pipeline/v4b_colossus2_cv.py`) | Colossus 2 |
| `results/v4/` (git-ignored) | Colossus 1 and 2's detailed results |

## Star Gazer

**Purpose:** decide whether a Kepler signal (a KOI) is a real planet or a false positive, from its light curves and
NASA's catalog values. **Status:** model of record. **Current version:** 3.

| Version | Date | What it was | Result |
|---|---|---|---|
| 1 | March 2026 | one Kepler quarter per star, 1D CNN (Colab) | 59.4% accuracy, AUC 0.573 |
| 1.5 | May 2026 | same network, more curves, caching | 70.4%, AUC 0.771 |
| 2 | 6 October 2026 | same network, 3,576 curves, local package | 73.3%, AUC 0.830 |
| **3** | 7 October 2026 | every quarter per star; global, local, odd/even, secondary-eclipse and centroid views; 22 catalog values; ensemble of 5 networks | **97.23%, AUC 0.994** on the test split; **97.1% ± 0.4** in 5-fold star-grouped cross-validation (the headline). Independently audited: [AUDIT_V3.md](AUDIT_V3.md) |
| 3.1 | 18 October 2026 | Star Gazer 3 plus physics features, judged on fresh folds | **failed, not adopted**: both primary endpoints failed (giants 82.6% vs 83.7%; overall 96.95% vs 97.18%). [Registration](V3_1_PREREGISTRATION.md), [results](V3_1_RESULTS.md) |

Strengths and weaknesses: [DATA_ANALYSIS.md](DATA_ANALYSIS.md) (Earth-sized planets found 95.7% of the time,
super-Earths 99.7%, giants above 15 Earth radii 1 in 7). Follow-up experiments: [EXPERIMENTS_V3.md](EXPERIMENTS_V3.md).
Its dated predictions on the 1,976 open candidates (14 October 2026) wait for NASA's rulings in the Research Journal.

## Colossus

**Purpose:** a giant-planet specialist, because above 15 Earth radii almost every KOI is an eclipsing binary and
Star Gazer finds only 1 of 7 real giants. **Status:** EXPERIMENTAL: Colossus 2 is shown on the map, labelled so, and
argues with Star Gazer on 51 candidates; it is never the model of record. **Current version:** 2.

| Version | Date | What it was | Result |
|---|---|---|---|
| 1 | 17 October 2026 | catalog values only, a tree model | **failed**: 72% of giants found at Star Gazer's false-alarm rate, vs 81%. [Registration](V4_PREREGISTRATION.md), [results](V4_RESULTS.md) |
| 2 | 18 October 2026 | Star Gazer's network with physics features, fine-tuned on giants | **mixed, not adopted**: more giants found (86.4% vs 81.0%), but its probabilities run high, so overall accuracy failed (96.69% vs 97.02%). [Registration](V4B_PREREGISTRATION.md), [results](V4B_RESULTS.md) |
| 3a | registered 12 December 2026 | Colossus 2 without class weights in its fine-tuning, its probabilities calibrated (Platt scaling on the inner validation giants); judged on new folds (seed 2027) | **not adopted** (13 December 2026): giants **inconclusive** (+1.6 points, -5.1 to +5.7; 85.3% vs 83.7%), non-inferiority **passed** (97.24% vs 97.22%, +0.03 points, -0.11 to +0.15): the calibration fixed Colossus 2's accuracy problem, but the gain on giants is too small for this test to see. [Registration](COLOSSUS_3A_PREREGISTRATION.md), [results](COLOSSUS_3A_RESULTS.md) |
| 3b | registered 14 December 2026 | Colossus 3a's recipe with Gaia-uniform radii (Berger 2020) and timing-corrected views for the 266 KOIs with significant timing variations (Holczer et al. 2016); judged on new folds (seed 2028) | registered, not yet run (training waits for the review of the 19 conflicting giants). [Registration](COLOSSUS_3B_PREREGISTRATION.md) |
| 3c | chosen 14 December 2026 | TESS giants with measured masses on the training side ([TESS_GIANTS_AUDIT.md](TESS_GIANTS_AUDIT.md)); the headline on Kepler's folds | to be registered after 3b |

The limit stated up front: there are only 184 confirmed giant planets among the labelled KOIs. The power analysis
(12 December 2026) puts the detectable gain at about 3 points if a challenger loses none of Star Gazer's finds (82%
power), but about 5 to 7 points if it loses 2 to 5% of them; and it shows the 0.2-point non-inferiority margin is
as wide as the interval itself, so a challenger exactly as accurate as Star Gazer passes it only half the time
([COLOSSUS_3A_PREREGISTRATION.md](COLOSSUS_3A_PREREGISTRATION.md), section 9).

## Kestrel

**Purpose:** find faint and rarely seen planets the standard pipeline may have missed. **Status:** feasibility audit,
part 1 done ([KESTREL_FEASIBILITY_AUDIT.md](KESTREL_FEASIBILITY_AUDIT.md)). **Current version:** none yet.

Part 1 of the audit changed its definition: Star Gazer's misses among confirmed planets are not about size (under 1
Earth radius: 93.8%, a gap that sample cannot distinguish from chance) but about **weak and sparse signals**: long
periods (89.7%), few transits (90.2%), signal-to-noise under 15 (91.3%), against 97.0% overall.

What it is not: a second opinion on the existing small-planet KOIs. Star Gazer already finds 95.7% of Earth-sized
and 99.7% of super-Earth-sized planets among them, which leaves too little to improve measurably. The small planets
that are really missed are the signals too weak for Kepler's pipeline to ever turn into a KOI; Kestrel would search
the light curves for them (removing the known planets, searching what is left, ranking what it finds), with NASA's
DR25 injected-transit data to measure how often the search succeeds.

**Next: part 2 of the audit** (no training): Kepler's own completeness from DR25's injected transits, the expected
number of planets left behind, and whether a search could recover them at a tolerable false-alarm rate; its decision
rule is fixed in the audit.

## Nomad

**Purpose:** free-floating (rogue) planets, worlds with no host star. **Status:** feasibility study, protocol written
([NOMAD_FEASIBILITY_STUDY.md](NOMAD_FEASIBILITY_STUDY.md)). **Current version:** none yet.

Nomad is a different science from the other three: these planets are found by gravitational microlensing (a brief
brightening when one passes in front of a distant star), not by transits, so it needs different data, different
signals and a different way of judging success. Microlensing needs crowded star fields such as the galactic bulge,
which the Kepler field is not; the one Kepler link is K2's Campaign 9 (2016), a microlensing campaign. Labels are soft
by nature (a "rogue planet" is a short lensing event with no host star seen), and there are few of them, so Nomad may
be an anomaly ranker ("this event looks unusual") rather than a classifier.

The study starts from **H0: no public dataset currently supports reliable supervised learning for free-floating
planets**, and its verdict (proceed, proceed with restrictions, do not proceed) follows a rule fixed before anything
is counted. No model is built unless the study finds the data.

## Retired and experimental models

| Model and version | State | Why |
|---|---|---|
| Star Gazer 1, 1.5, 2 | retired | superseded by Star Gazer 3 |
| Star Gazer 3.1 | not adopted | failed its registered test |
| Colossus 1 | not adopted | failed its registered test |
| Colossus 2 | **experimental** | ranks giants better than Star Gazer but is miscalibrated; shown on the map as EXPERIMENTAL, its dated calls kept for the prospective test |
