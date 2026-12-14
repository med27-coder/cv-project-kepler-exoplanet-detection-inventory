# Kepler eclipsing binaries as negatives (Colossus 3 program, phase 4)

**13 December 2026. Descriptive only: no model trained, nothing chosen.** This is phase 4 of the large-planet
program ([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6), towards Colossus 3b. Script:
[`scripts/experiments/binary_negative_audit.py`](../../scripts/experiments/binary_negative_audit.py).

The source is the Villanova Kepler Eclipsing Binary Catalog (Kirk et al. 2016, AJ 151, 68; revision of 8 August
2019), 2,920 binaries, downloaded from [keplerebs.villanova.edu](https://keplerebs.villanova.edu/). The catalogue is
kept local (`data/raw/`), not committed. It is matched to the KOI table by KIC number. A KOI whose period equals the
binary's (within 0.5%, or half or double it) is taken to be that binary's signal. Any other KOI on the same star is
counted apart, because a planet can orbit a binary.

## How the catalogue meets the KOI table

| | Count |
|---|---|
| Catalogued binaries | 2,920 |
| on stars with a KOI | 1,709 |
| not KOIs at all (candidate new negatives) | 1,198 |
| KOIs on catalogued binary stars | 1,851 |
| with the binary's period | 1,706 |
| with another period | 145 (67 false positives, 47 confirmed, 31 candidates) |

## Label agreement, where the periods match (1,706 KOIs)

| NASA's disposition | KOIs | Share |
|---|---|---|
| False positive | 1,571 | 92% (1,402 with NASA's stellar-eclipse flag set) |
| Candidate | 75 | 4% |
| **Confirmed planet** | **60** | 4% |

The two catalogues mostly agree. **The 60 confirmed planets that Villanova lists as binaries at the same period are
label conflicts.** For each, either the binary catalogue holds a planet (it was built from the light curves
automatically, before many confirmations), or the confirmation is doubtful. Each needs checking against its
confirmation paper, not a vote. 19 of the 60 are giants.

**They overlap the phase 2 failures.** 7 of the 40 giants Star Gazer misses
([GIANT_FAILURES.md](GIANT_FAILURES.md)) are among them, 6 of the 25 missed on both splits. Among the 144 giants it
finds, it is 12. The seven are Kepler-854 b, KOI-134.01, Kepler-488 b, Kepler-840 b, Kepler-731 b, Kepler-470 b and
Kepler-1976 b. Kepler-854 b and Kepler-840 b were already in doubt from Gaia (107 Earth radii; RUWE 4.1). Part of
what looks like Star Gazer failing on giants may be **its training labels being uncertain where a binary catalogue
disagrees with them**.

## What the 1,198 binaries that are not KOIs would add

| Morphology (0 detached, 1 contact) | Binaries |
|---|---|
| detached (under 0.5) | 165 (correction, 13 Dec: 123 of these have no measured morphology; 40 are measured detached, see [BINARY_DEPTH_PILOT.md](BINARY_DEPTH_PILOT.md)) |
| semi-detached (0.5 to 0.7) | 157 |
| contact or ellipsoidal (0.7 and up) | 876 |

828 of them have periods under a day. Most are easy negatives, plainly binaries, unlike the giant false positives
Star Gazer confuses with planets (grazing, deep, detached). **About 165 detached binaries are the useful ones** (corrected: 40 with a measured morphology, and the pilot found only 2 giant-like; [BINARY_DEPTH_PILOT.md](BINARY_DEPTH_PILOT.md)). Their
eclipse depths are not in the catalogue, so how many would look giant-sized can only be learned by building their
views. Adding them also changes the class balance the models learned, which a registration would have to handle.

## For Colossus 3b (to decide in its registration, nothing decided here)

1. **A label-quality review of the 19 conflicting giants** comes before any model is judged on them. That means a
   person reads each confirmation paper. A giant whose confirmation stands keeps its label. One that does not would be
   reported, with NASA's archive cited, never silently dropped.
2. **The detached non-KOI binaries** as extra negatives: a pilot first (build the views of the 165, see how many look
   like giant transits), measured separately, as the program requires.
3. **Report results with and without the conflicting giants**, so a gain cannot come from them alone.
4. Remaining phases before the 3b registration: 5 (the difference-image pilot), 6 (the Gaia companion flag, partly
   in hand: RUWE is already a feature) and 7 (TESS giants).
