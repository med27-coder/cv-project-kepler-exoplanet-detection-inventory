# The giant failure inventory (Colossus 3 program, phase 2)

**13 December 2026. Descriptive only: no model trained, nothing chosen.** This is phase 2 of the large-planet
program ([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6), the first step towards Colossus 3b. Script:
[`scripts/experiments/giant_failures.py`](../../scripts/experiments/giant_failures.py). The per-KOI table is local
(`results/giant_failures/`, git-ignored), because its scores come from the encrypted V3 results.

## What was counted

Every confirmed KOI of at least 6 Earth radii (184) that Star Gazer 3 scores under 0.5, out of fold, on **either**
of two fold splits: V3's own (seed 42) and its retrained copy in the Colossus 3a run (seed 2027). The candidate causes
come from rules written in the script before the table was read. They are drawn from the earlier audits
([AUDIT_NASA_DISAGREEMENTS.md](AUDIT_NASA_DISAGREEMENTS.md), [KESTREL_FEASIBILITY_AUDIT.md](KESTREL_FEASIBILITY_AUDIT.md)).

| | Giants |
|---|---|
| Missed on either split | **40** of 184 |
| on both splits | 25 |
| on one split only (seed 42: 10, seed 2027: 5) | 15 |
| of the 30 missed on seed 2027, found by Colossus 3a at 0.5 | 8 |

**15 of the 40 misses depend on the split.** For these giants Star Gazer's answer moves with which stars it trained
on, so a few points of recall on giants is within the noise, as the Colossus 3a interval said.

## Candidate causes: missed giants against the 144 found

| Rule (fixed in the script) | Missed (40) | Found (144) |
|---|---|---|
| grazing transit (impact over 0.9): V-shaped, like a binary | **15 (38%)** | 11 (8%) |
| very large: over 20 Earth radii with Gaia radii | **10 (25%)** | 0 |
| deep: over 1% of the star's light | 12 (30%) | 35 (24%) |
| possible companion star (Gaia RUWE over 1.4) | 5 (13%) | 8 (6%) |
| crowded (another Gaia source within 2 arcseconds) | 5 (13%) | 12 (8%) |
| not a giant with Gaia radii (under 6 Earth radii) | 5 (13%) | 16 (11%) |
| few transits (under 10) | 5 (13%) | 26 (18%) |
| weak signal (signal-to-noise under 15) | 4 (10%) | 0 |
| none of the listed causes | 7 (18%) | 57 (40%) |

A giant can match several rules. Two rules separate the missed from the found:
- **Grazing transits.** These are V-shaped, as most eclipsing binaries are, and a grazing planet's transit looks the
  same.
- **Sizes over 20 Earth radii.** None of the 144 found giants is that large.

Depth, crowding and few transits are about as common among the found giants, so on their own they do not explain the
misses.

## Leads the rules did not anticipate (exploratory, to check against the papers and the views)

Looking at the names after the table was made (so these are leads, not results):
- **Hot Jupiters whose own light is seen.** Kepler-1 b (TrES-2), Kepler-13 b and Kepler-76 b are missed on both
  splits. All three are known for measured occultations or phase curves: the planet's own light, or the star
  swelling and beaming, over the orbit. These are signals that Star Gazer's secondary-eclipse and odd/even views
  learned from binaries. If this holds, a strong planet signal is being read as a binary's.
- **Transit-timing variations.** Kepler-9 b and c, and Kepler-87 c, are known for large timing variations. Folding at
  a fixed period blurs such a transit, which could make its shape look wrong.
- **Label and radius quality.** Kepler-854 b reaches 107 Earth radii (about 10 Jupiter radii) with Gaia's stellar
  radius, which is not a planet's size. Kepler-2002 b and Kepler-840 b have Gaia RUWE of 10.0 and 4.1. For giants like
  these the measured size or the star itself is in doubt. They belong in phase 3 (Gaia-uniform radii), and possibly
  in the label-quality review, before any model is blamed.

## What this means for Colossus 3b (each still to be measured, nothing decided)

1. The **difference-image pilot** (phase 5) should include the grazing and crowded misses. Those are where the
   location of the dimming would tell a background binary from a planet.
2. **Timing-corrected folding** (folding each transit at its measured time) is a candidate fix for the timing-variation
   systems. It is cheap to test on these few before any registration.
3. **Phase-curve and occultation knowledge** could stop hot Jupiters being read as binaries. Each candidate change is
   measured separately, as the program requires.
4. **Phase 3** (Gaia-uniform radii) comes next. It also decides how to treat the 5 "giants" under 6 Earth radii with
   Gaia, and the 10 over 20.

Not done here: reading each miss's views and saliency maps one by one. That is the second half of this phase, for a
person with the plots, and it may turn these leads into causes or rule them out.
