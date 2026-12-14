# Colossus 3b: pre-registration

Written and committed on 14 December 2026, **approved by the owner and committed before any Colossus 3b code is written or
any network is trained on the folds below**.

Plan: [../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6. Scope approved by the owner on 14 December 2026:
the Kepler-only changes the audits and pilots earned, with TESS giants split off into **Colossus 3c** (its own
registration later). Model names and versions: [MODELS.md](MODELS.md).

## 1. The question

Colossus 3a (no class weights, Platt calibration) kept the combined system's accuracy but left the giant result
inconclusive: +1.6 points, -5.1 to +5.7 ([COLOSSUS_3A_RESULTS.md](COLOSSUS_3A_RESULTS.md)). The audits since then
point at the **data**, not the network:
- NASA's table understates false-positive giants' radii by about 26% and planets' not at all, so the table's radius
  partly encodes the label, and candidates look like false positives in this respect
  ([GAIA_RADII_AUDIT.md](GAIA_RADII_AUDIT.md));
- timing variations blur the folded views of about half the missed giants against 15% of caught ones
  ([TIMING_PILOT.md](TIMING_PILOT.md)).

**Does Colossus 3a with Gaia-uniform radii and timing-corrected views find more confirmed giants than Star Gazer 3,
without costing the combined system its accuracy?**

## 2. Honest caveats, stated up front

1. **The changes came from audits of the seed-42 and seed-2027 folds**, which are spent. 3b is judged on **new folds**
   (seed 2028), and adoption waits for the prospective test (section 7).
2. **Few giants.** About 180 confirmed planets in the Gaia-cut giant set (phase 3). 3a's power table applies: a real
   gain of about 3 points is found 4 times in 5 only if no finds are lost. A power table for the Gaia-cut set is added
   before training (section 9), as for 3a.
3. **The labels may hold errors.** 19 confirmed giants are listed by the Villanova catalogue as eclipsing binaries at
   the same period ([BINARY_NEGATIVE_AUDIT.md](BINARY_NEGATIVE_AUDIT.md)); a person is reviewing them. The labels are
   **not changed** for this run, whatever that review finds: the primary analysis uses NASA's labels, and a fixed
   sensitivity analysis leaves the conflicting KOIs out (section 5).
4. **Gaia changes the giant set itself.** Cut by Gaia radius, 41 KOIs leave the set and 121 join it. The primary giant
   endpoint uses the Gaia-cut set for both models, so the comparison stays paired; the table-cut set is reported
   beside it for comparison with 3a.
5. **The timing correction covers only the 266 KOIs** with significant timing variations in Holczer et al. 2016 (the
   catalogue's own list, not chosen from any label). Others keep the fixed ephemeris.

## 3. The model (fixed, no tuning)

Colossus 3a's recipe exactly ([COLOSSUS_3A_PREREGISTRATION.md](COLOSSUS_3A_PREREGISTRATION.md), section 3: Stage A,
Stage B without class weights, Platt scaling on the fold's inner validation giants, the hand-off at 0.5), with two
changes to its **inputs**, for every KOI whatever its label:

1. **Gaia-uniform radii.** The planet radius (`koi_prad`) becomes the table's radius times Berger et al. 2020's Gaia
   stellar radius over the table's stellar radius, and the stellar radius (`koi_srad`) becomes Gaia's, wherever Berger
   has the star (89% of labelled KOIs); otherwise the table's values stay. The same Gaia radius decides the giant set
   Stage B fine-tunes on and the hand-off (Star Gazer below 6 Earth radii, Colossus above 10, a blend between).
2. **Timing-corrected views.** For the 266 KOIs in Holczer et al. 2016's table of significant timing variations
   (VizieR J/ApJS/225/9, table 5), each cadence's time is shifted by its own transit's measured offset (table 3, O-C;
   transits without a measured offset keep none) before the views are folded. Everything else in the view pipeline
   (`kepler_cnn.views`) stays the same.

Star Gazer 3 is unchanged in every respect: the table's radii and fixed-ephemeris views. Code, written after this
file is committed and committed before any training: `scripts/pipeline/colossus3b_cv.py`, and a timing-shift option
in `kepler_cnn.views` whose default keeps the current views. It implements sections 3 to 6 as written; any difference
found while writing it is recorded in section 9 before training.

## 4. The comparison

- **New folds:** 5-fold star-grouped cross-validation (`StratifiedGroupKFold`, shuffle) with fold seed **2028**,
  never used before (42: Star Gazer 3, Colossus 1 and 2; 2026: Star Gazer 3.1; 2027: Colossus 3a).
- **Star Gazer 3 is retrained on the same folds**, with the same inner splits and seeds; paired KOI by KOI, every KOI
  scored once by the fold that held it out.
- Intervals: paired bootstrap over **stars**, 2,000 resamples, seed 2028, 95%; both primary endpoints from the same
  resamples.

## 5. Endpoints and decision rule

**Primary (both must pass), with 3a's four outcomes (pass, inconclusive, fail, regression):**
1. **Giants:** recall of confirmed giants (at least 6 Earth radii **by Gaia radius**, the table's when Gaia has none)
   at Star Gazer 3's false-positive rate on that set, Colossus 3b minus Star Gazer 3. Pass if the lower end of the 95%
   interval is **above 0**.
2. **Non-inferiority of the combined system:** accuracy over all KOIs at 0.5, the combined system minus Star Gazer 3.
   Pass if the lower end is **above -0.2 points**.

**Fixed sensitivity analysis (reported, never used to choose):** both endpoints again with the 60 confirmed KOIs whose
period matches a Villanova binary left out.

**Secondary (reported, never used to choose):** the giant endpoint on the table-cut giant set; on the 266
timing-corrected KOIs, the scores before and after; on the giants, AUC, Brier score, calibration error, recall and
false-positive rate at 0.5; candidates' Colossus scores with Gaia radii against table radii (does the bias of section 1
move them?).

## 6. Ablations (reported, never used to choose)

From the same folds and seeds: **Colossus 3a's recipe unchanged** (table radii, fixed views), **Gaia radii only**, and
**timing correction only**, each with the giant endpoint and the combined system's accuracy, so each change is
measured on its own as the owner asked.

## 7. What a result means

- **Both primary endpoints pass:** after an independent audit, Colossus 3b replaces Colossus 2 as the map's
  EXPERIMENTAL giant reviewer and scores every CANDIDATE KOI; the predictions are saved, their SHA-256 committed, and
  judged against NASA's rulings as they arrive. It joins the model of record only if it does at least as well there.
- **Otherwise:** not adopted, Colossus 2 stays, the result is published. **Colossus 3c** (TESS giants on the training
  side, the headline still on Kepler's folds) is registered on its own either way.

## 8. Reporting

Every number, pass or fail, in `docs/star-gazer/COLOSSUS_3B_RESULTS.md`; the registry updated. Detailed predictions
stay local (`results/colossus3b/`, git-ignored). Expected run time: like 3a, about 8 to 12 hours, plus about 3 hours
for the ablations; rebuilding the 266 timing-corrected views needs the light curves of about 200 stars once.

## 9. Changes after registration

**14 December 2026, while writing the code, before any training** (no 3b network trained, no result of the seed-2028
folds exists). Nothing in sections 3 to 6 changes in substance; three details are recorded:

1. **260 KOIs, not 266.** Holczer et al.'s table 5 has 266 rows but 260 distinct KOIs (6 are listed twice, once per
   fitted timing model). The correction covers those 260; the rule (the catalogue's own list) is unchanged.
2. **Which measurements count.** The catalogue's ReadMe notes could not be reached (VizieR's main site is down; data
   from its Harvard mirror). An O-C counts only when it is finite, carries no flag (`f_O-C`) and is not marked an
   outlier (`Out` = 0): 17,280 of the 19,650 transits. Each measured mid-time is the catalogue's expected time plus
   its O-C (`tn` is BJD - 2454900), and the offset is taken against the KOI table's own ephemeris, the one the views
   fold with. For Kepler-9 b that ephemeris drifts by up to 1.7 days over the mission, which the correction removes.
3. **A stated limitation.** As section 3 says, only the folding changes: the detrending still masks each KOI at its
   fixed ephemeris, so where that ephemeris drifts by more than a transit's width, some transits are detrended
   unmasked and lose part of their depth. Changing the mask would be a further change to the pipeline, not
   registered; it is left for a later version.

4. **Power on the Gaia-cut giant set** (`scripts/experiments/power_analysis.py colossus3b`, run 2026-12-13, before
   any 3b training; Star Gazer 3's seed-42 out-of-fold scores, 1,000 simulations). Gaia radii exist for 6,767 of the
   7,586 labelled KOIs; the cut moves 121 KOIs into the giant set and 41 out. The set holds 2,649 KOIs, 189 confirmed
   planets on 178 stars; Star Gazer 3 finds 83.1% of them at a 1.0% false-positive rate.

   Primary 1, chance of a pass by the true recall gain (points), if Colossus 3b also loses some of Star Gazer's finds:

   | Finds lost | +1 | +2 | +3 | +5 | +7 | +10 |
   |---|---|---|---|---|---|---|
   | none | 0.12 | 0.53 | 0.85 | 0.99 | 1.00 | 1.00 |
   | 2% | 0.09 | 0.21 | 0.39 | 0.73 | 0.94 | 1.00 |
   | 5% | 0.05 | 0.11 | 0.22 | 0.49 | 0.77 | 0.97 |

   Primary 2 (non-inferiority, margin -0.2 points), chance of a pass by the true accuracy difference, with 1% / 2% of
   KOIs discordant: -0.2: 0.03 / 0.03; -0.1: 0.15 / 0.09; 0: 0.41 / 0.21; +0.1: 0.74 / 0.43; +0.2: 0.94 / 0.68.

   Read plainly: a gain of 3 points or less is likely to come out inconclusive unless 3b keeps nearly every find
   Star Gazer makes, and a model exactly as accurate as Star Gazer passes non-inferiority less than half the time.
   An inconclusive result is therefore the expected outcome for a small real gain, not evidence against it. The
   registered tests and thresholds are unchanged.
