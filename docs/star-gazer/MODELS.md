# The models: registry and versions

## Overview

The observatory has four models, each a specialist instrument with its own job and its own version numbers:

| Model | Hunts for | Status | Current version |
|---|---|---|---|
| **Star Gazer** | the generalist: is this Kepler signal a planet? | **model of record** | 3 |
| **Colossus** | giant planets, where Star Gazer is weakest | EXPERIMENTAL (shown on the map, never the model of record) | 2 (3a registered) |
| **Kestrel** | small, faint planets that the standard pipeline may never have flagged | planned: feasibility audit first | none yet |
| **Nomad** | free-floating (rogue) planets, with no host star | planned: feasibility study first | none yet |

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
| 3a | registered 12 December 2026 | Colossus 2 without class weights in its fine-tuning, its probabilities calibrated (Platt scaling on the inner validation giants); judged on new folds (seed 2027) | waiting for its run. [Registration](COLOSSUS_3A_PREREGISTRATION.md); plan: [../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md) |
| 3b | planned | new evidence (difference images, injected transits), registered separately | |

The limit stated up front: there are only 184 confirmed giant planets among the labelled KOIs, so a gain under about
5 points cannot be told apart from noise.

## Kestrel

**Purpose:** find small, faint planets the standard pipeline may have missed. **Status:** planned. **Current
version:** none yet.

What it is not: a second opinion on the existing small-planet KOIs. Star Gazer already finds 95.7% of Earth-sized
and 99.7% of super-Earth-sized planets among them, which leaves too little to improve measurably. The small planets
that are really missed are the signals too weak for Kepler's pipeline to ever turn into a KOI; Kestrel would search
the light curves for them (removing the known planets, searching what is left, ranking what it finds), with NASA's
DR25 injected-transit data to measure how often the search succeeds.

**First step: Kestrel feasibility audit** (no training): how many confirmed planets under 2, 1.5 and 1 Earth radii
there are, Star Gazer's recall and near-misses in each group, how many low-signal KOIs exist, what DR25's injection
and simulated data offer, and what new data would add (K2, Gaia DR3, the California-Kepler Survey).

## Nomad

**Purpose:** free-floating (rogue) planets, worlds with no host star. **Status:** planned. **Current version:** none
yet.

Nomad is a different science from the other three: these planets are found by gravitational microlensing (a brief
brightening when one passes in front of a distant star), not by transits, so it needs different data, different
signals and a different way of judging success. Microlensing needs crowded star fields such as the galactic bulge,
which the Kepler field is not; the one Kepler link is K2's Campaign 9 (2016), a microlensing campaign. Labels are soft
by nature (a "rogue planet" is a short lensing event with no host star seen), and there are few of them, so Nomad may
be an anomaly ranker ("this event looks unusual") rather than a classifier.

**First step: Nomad feasibility study** (written, no code): how many free-floating planet candidates are published,
which surveys hold public light curves (OGLE, KMTNet, MOA, K2 Campaign 9), whether labelled simulations exist (such as
the Roman telescope's microlensing data challenge), how many negatives there are, and whether classification or
anomaly ranking fits. No model is built unless the study finds the data.

## Retired and experimental models

| Model and version | State | Why |
|---|---|---|
| Star Gazer 1, 1.5, 2 | retired | superseded by Star Gazer 3 |
| Star Gazer 3.1 | not adopted | failed its registered test |
| Colossus 1 | not adopted | failed its registered test |
| Colossus 2 | **experimental** | ranks giants better than Star Gazer but is miscalibrated; shown on the map as EXPERIMENTAL, its dated calls kept for the prospective test |
