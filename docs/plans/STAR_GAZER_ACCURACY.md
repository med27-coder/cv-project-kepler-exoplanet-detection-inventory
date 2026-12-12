# Plan: improving Star Gazer's accuracy (from NASA's disagreements)

**Status: plan (12 December 2026).** Star Gazer 3 stays frozen and the model of record; everything here feeds a
future **Star Gazer 4**, registered before it is trained ([../star-gazer/MODELS.md](../star-gazer/MODELS.md),
statistical standard). The starting point is a question from the map: why does NASA sometimes score a world high
when Star Gazer scores it low?

## What the first audit found

[../star-gazer/AUDIT_NASA_DISAGREEMENTS.md](../star-gazer/AUDIT_NASA_DISAGREEMENTS.md), on Star Gazer's out-of-fold
scores:
- **A disagreement is not, by itself, a Star Gazer mistake.** On labelled KOIs the two agree 95% of the time, and when
  they disagree each is right about half the time. In the "NASA above 0.95, Star Gazer below 0.25" group, Star Gazer
  was right 62% of the time: NASA's own flags ruled most of them stellar eclipses or centroid offsets.
- **The 133 open candidates where the map shows NASA high and Star Gazer low** share the eclipsing-binary profile:
  short periods, grazing, alone on their star, often large. NASA's rulings will judge them.
- **Where Star Gazer does miss** (70 of 2,748 confirmed planets, recall 97.0%): giants (81.0%), long periods
  (89.7%), few transits (90.2%), signal-to-noise under 15 (91.3%), grazing transits (93.5%), lone KOIs (95.8%)
  ([../star-gazer/KESTREL_FEASIBILITY_AUDIT.md](../star-gazer/KESTREL_FEASIBILITY_AUDIT.md), part 1).

## Programs

### A. Explain every strong disagreement (the audit, continued)
1. A person reviews the top 100 labelled disagreements (`results/disagreement/top100_labelled.csv`) with each KOI's
   views and saliency map (`src/kepler_cnn/saliency.py`), and writes one line of cause per KOI. Causes are counted,
   not guessed.
2. The 133 candidates become a watchlist in the Research Journal: when NASA rules on them, whichever side was right
   is recorded, a prospective test of this exact disagreement.
3. On the map, the world card already shows both scores; it could add the audit's trait line ("short period,
   grazing, alone on its star: the profile Star Gazer distrusts") so the disagreement explains itself.

### B. A fixed hard-case set, defined now
Before any Star Gazer 4 exists, freeze a **hard-case set** from labelled KOIs: the disagreement groups A and B and the
weak-spot groups above, by rule (not by hand), with their KOI lists committed. Every future registration reports
recall and false-alarm rate on it as a named secondary measure, so "better on the hard cases" can never be chosen
after seeing a result.

### C. Hypotheses for Star Gazer 4 (each tested in its registration, never on the test folds)
| Weak spot | Likely cause | Candidate fix |
|---|---|---|
| long periods, few transits | the folded views average only a handful of transits, so they are noisy | a view per individual transit (consistency across transits), augmentation that drops transits |
| low signal-to-noise | the transit is near the noise floor | a finer local view, Gaia-corrected stellar density as a physics check, an ensemble over more seeds |
| grazing, binary profile | V-shaped transits look like eclipsing binaries | difference images and Gaia binarity (RUWE), shared with Colossus |
| lone KOIs | `koi_count` may encode how NASA confirmed planets (the V3 audit's concern) | report the lone-KOI subgroup separately; test a version without it on that subgroup |
| stellar values | NASA's table mixes refined and default star values (with Gaia radii, false-positive giants grow 26% and confirmed giants 0%) | Gaia-uniform stellar inputs (Berger et al. 2020) instead of the table's |

### D. Specialists voting (later)
When Colossus (and a Kestrel, if it ever exists) are calibrated, show their disagreements as "investigate" rather
than averaging them away: the map's 51 debates already do this between Star Gazer and Colossus.

## Order
1. Program A, steps 1 and 2 (no training).
2. Program B: freeze the hard-case set (a script and its committed lists).
3. The Gaia-uniform inputs and the lone-KOI check as the first Star Gazer 4 registration, judged on fresh folds, with
   the hard-case set as a named secondary measure.
