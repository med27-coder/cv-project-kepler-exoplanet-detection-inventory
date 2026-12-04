# What Star Gazer adds to NASA's work: the research contribution

Every number here comes from the project's own published results (`results/v3_public/`, `docs/star-gazer/`,
`knowledge/`), as of 4 December 2026. Where something is planned or still waiting for data, it says so.

## The starting point: what NASA did

NASA's Kepler mission watched about 150,000 stars for four years and found thousands of signals that might be
planets passing in front of their stars. NASA's pipeline turned those into **Kepler Objects of Interest (KOIs)**, and
its automated vetting (the Robovetter, summarised as a disposition score, `koi_score`) sorted them into candidates
and false positives; astronomers then confirmed planets one by one or statistically. The result is the authoritative
catalogue in the NASA Exoplanet Archive. Star Gazer does not replace any of this and discovers no new planets: NASA
remains the source of truth.

## What this project adds

| | NASA | Star Gazer |
|---|---|---|
| Question | which signals are real planets? | how well can an independent model learn that judgement, how honestly can it be measured, and can it call cases **before** NASA does? |
| Output | the catalogue and its dispositions | a classifier with an audited error estimate, dated predictions on every open candidate, a knowledge layer with provenance, and a public record of predictions, the model's and players' alike |
| Audience | researchers | anyone: the star map turns the catalogue into something people explore, and predict on |

### 1. An independent classifier, measured without leakage

Star Gazer V3 reads each KOI's light curve (six views: the whole orbit, the transit up close, odd and even
transits, a possible secondary eclipse, the star's centroid motion) together with 22 catalogue features, and
predicts planet or false positive. It uses **none of NASA's vetting outputs** as inputs.

The measurement is the contribution as much as the model:

- **Star-grouped splits.** Every KOI of a star is in the same split, so the model is always tested on stars it never
  saw. Splitting by KOI instead lets a model recognise the star, a common source of inflated results.
- **An independent audit** by a separate session with read-only access (`docs/star-gazer/AUDIT_V3.md`) rebuilt the
  split, recomputed the metrics, and checked for leakage (no shared stars, no inputs that encode NASA's verdict,
  near-duplicate signals tested): verdict **genuine**.
- **Result** on 1,517 test KOIs (549 planets): accuracy **97.2%** (95% interval 96.3 to 98.0%), recall 96.7%,
  AUC 0.994. Five-fold star-grouped cross-validation: **97.09% ± 0.42**. For comparison, on the same test KOIs
  NASA's own vetting score reaches 96.8% (AUC 0.981), and gradient boosting on the catalogue features alone 95.1%.
- **The stated limit:** these are cases NASA has already resolved. The 1,976 open candidates are the hard ones, so
  97% is not the accuracy to expect on them.

### 2. Pre-registered experiments, including the failures

Every attempt to improve on V3 was written down **before** training (design, data, metric, and the rule for
adopting it) and judged against that registration, so results could not be chosen after the fact:

| Experiment | Registered goal | Outcome |
|---|---|---|
| V3.1 | better on giant planets without losing elsewhere | **failed** both primary endpoints; not adopted |
| V4 "Colossus" (a giant-planet specialist) | find more giants at V3's false-alarm rate | **failed**: 72.3% vs V3's 81.0%; not adopted |
| V4b "Colossus 2" | the same, improved | primary **passed** (+5.4 points, 86.4% vs 81.0%, interval +2.2 to +9.8), but the overall-accuracy guard **failed** (96.69% vs 97.02%); not adopted |

Negative results were published in full (`docs/star-gazer/V4_RESULTS.md` and the others). V3 remains the model of
record; Colossus 2 appears on the map only labelled EXPERIMENTAL. This is ordinary good practice in science and
unusual in student machine-learning projects, where the best of many runs is usually what gets reported.

### 3. Predictions made before the answer exists

The only fully clean test of a classifier is on cases nobody knew when it was built. On **14 October 2026** Star
Gazer scored all **1,976** unresolved candidates and the scores were published with that date
(`results/v3_public/candidate_scores.csv`). From then on, `web/data/resolutions.js` records each candidate NASA
confirms or rejects, dated when first seen, and `scripts/pipeline/scoreboard.py` checks the dated predictions
against those rulings; the monthly data refresh runs it automatically.

**Status, stated honestly: no NASA ruling on these candidates has arrived yet** (the record is empty since
14 October). Kepler candidates are resolved slowly now, years after the mission. The test is built, dated and
waiting; its first data point will be the first real out-of-sample result. That is the point of a prospective test:
the result cannot be shaped by anyone, including the author.

### 4. Two models that disagree, as a research signal

Star Gazer and Colossus 2 disagree on **51** candidates (`knowledge/debates/`). Each debate is recorded before the
answer is known and settled once, by NASA's ruling. Over time this measures where a giant-planet specialist helps or
hurts, on evidence neither model has seen.

### 5. Knowledge with provenance

The `knowledge/` layer explains why each world matters, under one rule: **NASA changes the data; everything else is
reviewed; nothing is invented.** Every fact carries its source, a confidence, a review status and dates; three trust
levels separate official data (automatic), papers and agencies (a person reads the source first) and community
suggestions (ideas only, never facts). Generated content may state only derived numbers and comparisons: never
"habitable" or "scientists believe" without an approved source.

What exists today: comparisons with similar worlds for all **4,811** planets and candidates on the map, significance
classifications for **952** (for example "a giant on a 3,361-day orbit: only 41 of the 184 confirmed giants here take
100 days or more"), and a **scientific audit** that re-queries NASA's table and reports drift: the first run
(29 November 2026) matched 2,821 planets and found 5 values that NASA has since changed and 13 confirmed planets no
longer in NASA's table under that name, for a person to check. Reviewed per-world records: the structure and review
process exist; none has been written yet.

### 6. People's predictions, on the record

Players can call a candidate PLANET or NOT A PLANET before NASA rules, and see who was right: themselves, Star
Gazer or Colossus. With accounts, each call is stored with **the server's clock, never the page's**; the first call
on a candidate stands, and a call made after NASA ruled does not count as a prediction (database migration
`20261201000000_predictions.sql`). This is where the cloud deployment matters for the research: a prediction kept
only in a browser can be edited; a prediction timestamped by a server that the player cannot write to directly is
evidence. It turns the game into a small, verifiable record of human forecasts set beside two models'.

## What this project does not claim

- It has not discovered planets. NASA's catalogue is the authority.
- Its 97% is on cases NASA already decided; accuracy on open candidates is unknown until NASA rules on them.
- It does not study players' behaviour: the site collects no analytics and tracks no one, and says so. Players'
  predictions belong to them (downloadable, deletable) and are not analysed by the project.
- The knowledge layer's reviewed facts are not written yet; what exists is the provenance system, the generated
  comparisons and the audit.

## In one sentence

NASA finds and confirms the worlds; Star Gazer is an independently audited, pre-registered model that commits to
dated predictions on the worlds NASA has not decided yet, and a public observatory where people can make their own
calls on the record and see how they turn out.
