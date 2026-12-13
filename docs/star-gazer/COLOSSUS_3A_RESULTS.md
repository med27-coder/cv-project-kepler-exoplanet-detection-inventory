# Colossus 3a: results of the pre-registered test

Run from 12 to 13 December 2026 (finished 05:53), exactly as registered in
[COLOSSUS_3A_PREREGISTRATION.md](COLOSSUS_3A_PREREGISTRATION.md): 5-fold star-grouped cross-validation on the new fold
seed 2027. Star Gazer 3 was retrained on the same folds, and the intervals come from a paired bootstrap over stars
(2,000 resamples). Nothing changed after training, and no setting was chosen by looking at these folds. Script:
`scripts/pipeline/colossus3a_cv.py`. Detailed predictions stay local (`results/colossus3a/`, git-ignored).

## Verdict: not adopted. Giants inconclusive; non-inferiority passed

Each primary endpoint is read under the four outcomes named before the run (registration, section 9: pass,
inconclusive, fail, regression). Adoption needed both endpoints to pass.

| Primary endpoint | Star Gazer 3 | Colossus 3a | Difference (95% interval) | Outcome |
|---|---|---|---|---|
| **Giants:** recall of the 184 confirmed giants at Star Gazer 3's false-positive rate on the giant set (0.71%) | 83.7% (154) | 85.3% (157) | **+1.6 points (-5.1 to +5.7)** | **inconclusive**: the interval contains no difference |
| **Non-inferiority:** accuracy of the combined system over all 7,586 KOIs, at 0.5 | 97.22% | 97.24% | **+0.03 points (-0.11 to +0.15)** | **pass**: the lower end is above -0.2 points |

So **Colossus 3a is not adopted**. Colossus 2 stays on the map as it is: EXPERIMENTAL, labelled so, and never the
model of record. Section 7 of the registration says that a result short of two passes is published and nothing
changes.

What the two results say:
- **The calibration fix worked.** Colossus 2 failed this exact accuracy requirement in October (96.69% vs 97.02%).
  Colossus 3a's combined system is as accurate as Star Gazer 3 within the margin. The power analysis gave a
  Colossus 3a exactly as accurate as Star Gazer only a 50% chance of passing, so this pass was not a foregone
  conclusion.
- **The gain on giants is too small for this test to see.** The point estimate is 1.6 points, about three giants out
  of 184. The power analysis, done before the run, gave a true 2-point gain about a 52% chance of passing at best.
  The interval is consistent with a gain of up to about 6 points and with a loss of up to about 5. The data cannot
  tell these apart, which is why the outcome is inconclusive and not a fail.

## Secondary measures (registered, reported, never used to choose)

| On the giant set (2,569 KOIs ≥ 6 Earth radii), out-of-fold | Star Gazer 3 | Colossus 3a |
|---|---|---|
| AUC | 0.984 | 0.980 |
| Brier score (lower is better) | 0.0141 | 0.0138 |
| Expected calibration error (10 bins) | 0.0062 | **0.0051** |
| False-positive rate at 0.5 | 0.71% | 0.75% |
| Recall at 0.5 | 83.7% | 85.3% |
| Recall above 15 Earth radii, at Star Gazer 3's false-positive rate (24 planets) | 41.7% (10) | 45.8% (11) |
| Overall superiority (lower end of the accuracy interval above 0) | | no |

The **Platt calibration fitted in each fold** (slope, intercept, on the inner validation giants) was 1.00 and 0.96,
0.66 and 0.26, 0.95 and 0.27, 0.77 and -0.04, 0.70 and -0.19. These are 25 to 33 validation planets a fold, so the fits
vary.

Measured like the other variants (on its own curve, at the same false-positive rate), Star Gazer 3's recall is 84.2%.
The primary endpoint uses its recall at 0.5 (83.7%), the point that defines that rate, as registered.

## Ablations (registered, descriptive only)

All from the same Stage A weights in each fold, measured on the giant set:

| Variant | Recall at Star Gazer 3's false-positive rate | False-positive rate at 0.5 | Calibration error | Combined accuracy, all KOIs |
|---|---|---|---|---|
| Stage A alone (Star Gazer's network with the physics features) | 80.4% | 0.80% | 0.0088 | |
| Colossus 2's recipe (class weights, uncalibrated) | 85.9% | 2.35% | 0.0208 | 96.89% |
| Colossus 3a without its calibration (no class weights) | 84.8% | 0.63% | 0.0079 | 97.24% |
| **Colossus 3a** (no class weights, then Platt scaling) | 85.3% | 0.75% | **0.0051** | 97.24% |

What they show:
- **Dropping the class weights did the work for accuracy.** Colossus 2's recipe on these folds still flags 2.35% of
  non-planet giants at 0.5, and its combined system is 0.33 points below Star Gazer 3, as in October. Without the
  class weights, the uncalibrated specialist already gets back to 97.24%.
- **The calibration tidied the probabilities without changing decisions much.** It lowered the calibration error
  from 0.0079 to 0.0051, and the combined accuracy stayed the same.
- **Stage A alone found fewer giants here (80.4%) than in October (86.4% on seed 42).** This is one more sign that
  a single fold split can move these numbers by several points, which is what the inconclusive interval says.

These are descriptions, not results: nothing was chosen from them.

## What this does and does not allow

- **Not allowed:** adopting Colossus 3a, re-tuning it on these folds, or reading the ablations as a new winner. A
  second look at seed 2027 would no longer be a fresh test.
- **Open, each needing its own registration first:** a larger test of the same recipe (more fold seeds, so the
  giant interval narrows), or Colossus 3b (new evidence: difference images, injected transits), as section 7 says.
  The registration's section 9 named a larger test for the opposite case (giants passing, non-inferiority
  inconclusive). It does not cover this case, so whether a larger test is worth running is the owner's decision.
- **Kept local:** the out-of-fold predictions (`results/colossus3a/cv_oof.npz`) and `analysis.json`, the source of
  every number above. The encryption tool (`scripts/tools/secure_artifacts.py`) protects only `models/v3` and
  `results/v3`, as with Colossus 2's `results/v4`, so these files are not in `secure/`.
