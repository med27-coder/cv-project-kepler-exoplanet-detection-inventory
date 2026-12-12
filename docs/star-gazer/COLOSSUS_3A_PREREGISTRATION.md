# Colossus 3a: pre-registration

Written and committed on 12 December 2026, **before any Colossus 3a network is trained on the folds below**. The
only training so far is a plumbing check (`--quick`: one epoch on the first fold, nothing saved, no result
computed or shown). Plan: [../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md) (path A). Model names and versions:
[MODELS.md](MODELS.md) (Colossus 1 = the old V4, Colossus 2 = the old V4b).

## 1. The question

Colossus 2 found more confirmed giant planets than Star Gazer 3 at the same false-alarm rate (86.4% vs 81.0%, a
registered pass), but its probabilities run high: at 0.5 it called 2.6% of giant binaries planets against Star
Gazer's 0.9%, which cost the combined system its accuracy (96.69% vs 97.02%, a registered fail)
([V4B_RESULTS.md](V4B_RESULTS.md)). **Does Colossus 2 with honest probabilities keep its lead on giants without
costing the combined system any accuracy?** Two changes, nothing else: (1) fine-tune on the giants **without class
weights**, which told the network that planets were rarer than they are; (2) **calibrate** its probabilities on the
fold's inner validation giants.

## 2. Honest caveats, stated up front

1. **The idea came from looking at Colossus 2's results** on the seed-42 folds (a diagnosis after the fact). So it
   is judged on **new folds** (seed 2027, section 4), and adoption waits for the prospective test (section 7).
2. **Calibration cannot change the giant endpoint by itself.** Platt scaling keeps each fold's ranking, and the
   giant endpoint is a ranking measure (recall at a fixed false-alarm rate). So primary endpoint 1 tests whether
   dropping the class weights keeps Colossus 2's lead; primary endpoint 2 tests whether the calibration fixes the
   accuracy. The ablations (section 6) separate the two changes. (Each fold has its own calibration, so the pooled
   out-of-fold ranking can shift slightly; the endpoints use the calibrated probabilities, as registered.)
3. **Few giants.** 2,569 KOIs of at least 6 Earth radii, 184 of them confirmed planets (24 above 15 Earth radii).
   One standard error on giant recall is about 3 points, so a real gain smaller than about 5 points may not pass.
4. **The calibration uses the same validation giants as early stopping** (about 400 KOIs and 30 planets a fold;
   too few to split again). That can make the calibration slightly optimistic; the test fold never touches it.

## 3. The model (fixed, no tuning)

Inside each fold, with the fold's inner train/validation split (`split_train_val`, seed = fold seed + fold):

1. **Stage A**, exactly as in Colossus 2: Star Gazer 3's hybrid network (same architecture, optimiser, 60 epochs
   at most, early stopping, class weights, time-reversal augmentation, seed = fold seed + fold), with the catalog
   input widened from 22 to 31 features: Star Gazer's 22 plus the 9 registered physics features
   (`giants.PHYSICS`, `giants.PhysicsScaler`).
2. **Stage B**, as in Colossus 2 (Stage A's weights fine-tuned on the fold's giant training KOIs, at least 6 Earth
   radii: Adam at 1e-5, at most 30 epochs, early stopping on the AUC of the giant validation KOIs, patience 8),
   **except that every training example weighs 1** (no class weights).
3. **Calibration: Platt scaling.** A logistic regression (effectively unregularised, C = 1e6) of the giant
   validation KOIs' labels on the logit of Stage B's probabilities gives a slope and an intercept; Colossus 3a's
   probability is the logistic of (slope x logit + intercept). If the slope is not positive (it would reverse the
   ranking), or the validation giants hold only one class, no calibration is applied (slope 1, intercept 0).
4. **The hand-off**, as registered for Colossus 1 and 2: Star Gazer below 6 Earth radii, Colossus above 10, a
   linear blend in between (`giants.combine`). The decision threshold is 0.5.

Code: [`scripts/pipeline/colossus3a_cv.py`](../../scripts/pipeline/colossus3a_cv.py), committed with this file;
the only change to shared code is `star_gazer.train(class_weighted=...)`, whose default keeps Star Gazer 3's recipe.

## 4. The comparison

- **New folds:** 5-fold star-grouped cross-validation (`StratifiedGroupKFold`, shuffle) with fold seed **2027**,
  never used before (Star Gazer 3, Colossus 1 and 2 used 42; Star Gazer 3.1 used 2026).
- **Star Gazer 3 is retrained on the same folds** with the same inner splits and seeds, so the comparison is paired
  KOI by KOI. Every KOI is scored once, by the fold that held it out.
- Intervals: paired bootstrap over **stars**, 2,000 resamples, seed 2027, 95%; both primary endpoints from the
  same resamples.

## 5. Endpoints and decision rule

**Primary (both must hold for a pass):**
1. **Giants:** recall of confirmed giants (at least 6 Earth radii) at Star Gazer 3's false-positive rate on the
   giant set (its rate at 0.5), Colossus 3a minus Star Gazer 3. Pass if the lower end of the 95% interval is
   **above 0**.
2. **Non-inferiority of the combined system:** accuracy over all KOIs at 0.5, the combined system (Star Gazer 3 and
   Colossus 3a, section 3.4) minus Star Gazer 3. Pass if the lower end of the 95% interval is **above -0.2 points**.

**Secondary (reported, never used to choose):** overall superiority (lower end above 0); on the giants: AUC, Brier
score, expected calibration error (10 equal-width bins), false-positive rate and recall at 0.5, recall above 15
Earth radii at Star Gazer 3's false-positive rate; the slope and intercept fitted in each fold.

## 6. Ablations (reported, never used to choose)

From the same Stage A weights in every fold: **Colossus 2's recipe** (Stage B with class weights, uncalibrated) and
**Colossus 3a uncalibrated** (no class weights, before Platt scaling), each with the same giant measures and the
combined system's accuracy; and **Stage A** alone (recall at Star Gazer 3's false-positive rate). Together they show
what each of the two changes did.

## 7. What a result means

- **Both primary endpoints pass:** after an independent audit, Colossus 3 (this recipe, trained on all labelled
  KOIs as Colossus 2 was) replaces Colossus 2 as the map's EXPERIMENTAL giant reviewer, and it scores every
  CANDIDATE KOI. The predictions are saved (`results/colossus3a/prospective_<date>.csv`) and their SHA-256
  committed, then judged against NASA's rulings as they arrive (`web/data/resolutions.js`). It joins the model of
  record (the combined system in place of Star Gazer alone for giants) only if it does at least as well there.
- **Either fails:** Colossus 3a is not adopted, Colossus 2 stays on the map as it is, and the result is published.
  Colossus 3b (new evidence: difference images, injected transits) would need its own registration.

## 8. Reporting

Every number, pass or fail, in `docs/star-gazer/COLOSSUS_3A_RESULTS.md`, and the registry
([MODELS.md](MODELS.md)) updated. Detailed predictions stay local (`results/colossus3a/`, git-ignored, committed
only encrypted). Expected run time: about 8 to 12 hours on the laptop CPU (two networks of up to 60 epochs and two
short fine-tunes per fold, about a minute an epoch); a stopped run resumes from its checkpoints.

## 9. Changes after registration

(none)
