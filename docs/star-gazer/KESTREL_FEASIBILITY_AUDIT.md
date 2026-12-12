# Kestrel feasibility audit

**Status: part 1 done (12 December 2026); part 2 open.** Kestrel is the planned specialist for faint planets
([MODELS.md](MODELS.md)). This audit decides whether it should exist. It trains nothing and tests nothing: there is
no intervention yet, so it **estimates** (point estimates, 95% intervals, the smallest effect each sample could
reveal) and applies a decision rule fixed below. Formal hypotheses, tests and corrections belong to a Kestrel 1
pre-registration, if the audit leads to one.

## The two questions

1. **Vetting:** among the KOIs, are there planets Star Gazer misses more than others? (Part 1, Kepler data we have.)
2. **Detection:** are there planets Kepler's own pipeline never turned into KOIs, which a search could recover?
   (Part 2.) This is Kestrel's real question: Star Gazer only ever sees KOIs, so its recall cannot answer it.

## Part 1: Star Gazer's recall on confirmed planets (done)

Method: [`scripts/experiments/power_analysis.py kestrel`](../../scripts/experiments/power_analysis.py). Star Gazer 3's
out-of-fold scores at 0.5 (every labelled KOI scored by a model that never saw it): 2,748 confirmed planets, overall
recall **97.0%** (96.3 to 97.6). Each group is compared with **the rest** of the confirmed planets (not with the
overall figure, which contains the group). "Detectable drop" is the smallest drop that group's size would reveal with
80% power; a difference smaller than that is indistinguishable from chance.

| Group | Planets | Recall (95% interval) | vs the rest (points) | Detectable drop |
|---|---|---|---|---|
| under 1 Earth radius | 178 | 93.8% (89.3 to 96.5) | -3.4 | 6.0 |
| 1 to 1.5 | 487 | 96.9% (95.0 to 98.1) | -0.1 | 3.2 |
| 1.5 to 2 | 544 | 98.5% (97.1 to 99.3) | +1.9 | 3.2 |
| 2 to 6 | 1,353 | 99.2% (98.6 to 99.5) | +4.3 | 2.6 |
| 6 and above (giants) | 184 | **81.0%** (74.7 to 86.0) | **-17.2** | 5.4 |
| period over 100 days | 156 | **89.7%** (84.0 to 93.6) | **-7.7** | 6.5 |
| fewer than 10 transits | 112 | 90.2% (83.3 to 94.4) | -7.1 | 8.3 |
| signal-to-noise under 15 | 333 | **91.3%** (87.8 to 93.9) | **-6.5** | 3.7 |
| grazing (impact over 0.9) | 292 | 93.5% (90.1 to 95.8) | -3.9 | 4.2 |
| only KOI on its star | 1,282 | **95.8%** (94.5 to 96.8) | **-2.3** | 1.8 |

**What it shows.** Small radius is **not** where Star Gazer struggles: planets under 1 Earth radius may run a few
points lower, but that sample can't tell (a drop under 6 points is invisible with 178 planets). The real weak spots
are **giants** (Colossus's territory) and **sparse or weak signals**: long periods, few transits, low signal-to-noise.
Few transits has the same size of drop but too few planets to show it.

So if Kestrel exists, it should be defined by **signal strength and sparsity, not by size**: the faint and the
rarely seen, whatever their radius.

## Part 2: what the pipeline missed (open)

To be measured before any Kestrel design:
1. **Kepler's own completeness** from NASA's DR25 injection-and-recovery products: the share of injected transits
   the pipeline recovered, by signal-to-noise, period and number of transits. Low completeness in a region where
   planets are common means planets were left behind.
2. **The expected number left behind**: published occurrence rates times (1 - completeness), by region, with its
   uncertainty.
3. **Whether a search could recover them**: NASA's DR25 also holds inverted and scrambled light curves (false alarms
   with no planets), so a search's false-alarm rate can be measured too.
4. **K2**: the same questions where data allow.

## Decision rule (fixed before part 2 is measured)

Kestrel 1 is pre-registered only if **both**:
1. A region exists (by signal-to-noise, period or number of transits) where DR25's completeness is below 50% and the
   expected number of missed planets, with its uncertainty, is at least 50; **and**
2. DR25's inverted and scrambled light curves show that a search there can be run at a false-alarm rate that leaves
   most of its finds real.

Otherwise the audit's conclusion is **do not build Kestrel**, and the part 1 weak spots go to Star Gazer's own
accuracy program ([../plans/STAR_GAZER_ACCURACY.md](../plans/STAR_GAZER_ACCURACY.md)).
