# Nomad feasibility study: protocol

**Status: protocol (12 December 2026); the study itself is not started.** Nomad is the planned model for
free-floating (rogue) planets ([MODELS.md](MODELS.md)). This is a written study: **no model is built during it**, and
it may conclude that Nomad should not exist.

## Starting position

**H0: no public dataset currently supports reliable supervised learning for free-floating planets.** The study tries
to overturn this with evidence; failing to is a valid and useful result.

Why it starts there: free-floating planets are found by gravitational microlensing (a short brightening as one passes
in front of a distant star), not by transits, so Nomad shares no data, signals or labels with Star Gazer. Its labels
are soft: a "free-floating planet" is a short lensing event with no host star seen nearby, never a confirmation in
the sense Kepler's planets have. The Kepler field is too sparse for microlensing; K2's Campaign 9 (2016) is the one
Kepler-mission microlensing campaign.

## What the study measures

1. **Inventory, per source** (OGLE, KMTNet, MOA, K2 Campaign 9, published free-floating planet papers, and labelled
   simulations such as the Roman telescope's microlensing data challenge, if still available): events with public
   light curves; free-floating planet candidates; wide-orbit planets; and usable negatives (ordinary stellar lensing
   events, binary lenses, brown dwarf events), each count with its 95% interval where it is a proportion.
2. **Features**: whether each event has an Einstein timescale, peak magnification, a finite-source measurement,
   parallax, and constraints on a host star, in a form shared across surveys.
3. **Leakage**: the same event observed by several surveys under different names (cross-identifications), and the
   same star in several events, so that any later split keeps each event and star on one side.
4. **What a test could detect**: [`scripts/experiments/power_analysis.py nomad`](../../scripts/experiments/power_analysis.py)
   gives the smallest difference a study of a given size could show (80% power, two-sided 5%, independent samples):

| Positives | Detectable AUC difference (at AUC 0.80) | Detectable recall difference (at 70%) |
|---|---|---|
| 25 | 0.22 | 37 points |
| 50 | 0.15 | 27 points |
| 100 | 0.11 | 19 points |
| 200 | 0.08 | 13 points |
| 500 | 0.05 | 8 points |

## Decision rule (fixed now, before anything is counted)

Encoded as `nomad_verdict` in the same script:
- **Proceed** (a supervised Nomad 1 may be pre-registered): at least 100 positives, at least as many usable negatives,
  and a feature set shared across sources. Below 100 positives, only differences larger than about 0.11 in AUC could be
  seen at all.
- **Proceed with restrictions** (ranking or anomaly detection, "these events look unusual", with no adoption claims):
  fewer than 100 positives, but at least 500 candidate events with event-level measurements.
- **Do not proceed**: anything less, or no shared features.

## Deliverables

A data inventory with counts and sources, a feature inventory, the leakage review, the literature it relied on (every
count cited), the verdict under the rule above, and for "proceed" or "restrictions" the candidate strategies
(classification, ranking, anomaly detection) for a Nomad 1 registration.
