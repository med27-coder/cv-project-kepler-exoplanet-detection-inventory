# Gaia-uniform radii and the hand-off (Colossus 3 program, phase 3)

**13 December 2026. Descriptive only: no model trained, nothing chosen.** This is phase 3 of the large-planet program
([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6), towards Colossus 3b. Script:
[`scripts/experiments/gaia_radii_audit.py`](../../scripts/experiments/gaia_radii_audit.py). Each of the 7,586
labelled KOIs has its radius re-scaled with Berger et al. 2020's uniform Gaia stellar radius: planet radius times
Gaia's star radius over the table's. 6,767 KOIs have a Gaia radius; the other 819 (11%) keep the table's.

## The table's radii partly encode the label

| Median ratio, Gaia radius to the table's | Confirmed | False positives |
|---|---|---|
| All labelled KOIs | 1.02 | 1.19 |
| Giants (6+ Earth radii in the table) | **1.00** | **1.26** |

Confirmed systems had their stars refined, so Gaia barely changes them. False positives mostly kept the catalogue's
default stars, and Gaia makes them about a quarter larger. So the table's radius carries some of the label: a model
learns "a refined radius looks like a planet". **NASA's candidates were not refined either**, so they look like the
false positives in this respect. This bias would bite exactly where the map uses the models, on candidates. It is
the strongest argument for using Gaia radii in Colossus 3b, both as its feature and as the line it uses.

## What moves when giants are cut by Gaia's radius

| | Confirmed | False positives |
|---|---|---|
| Giants by the table's radius (as registered) | 184 | 2,385 |
| Giants by Gaia's radius (KOIs with one; 10 confirmed and 277 false-positive giants have none) | 179 | 2,183 |
| leave the giant set (under 6 with Gaia) | 21 | 20 |
| join it (6 or more with Gaia only) | 26 | 95 |
| In the 6 to 10 blend: table, then Gaia | 85, then 73 | 126, then 128 |
| 20 Earth radii or more with Gaia | 10 | 1,836 |
| 30 Earth radii or more with Gaia | 6 | 1,598 |

- **The giant set changes by about 6%** (41 leave, 121 join, of 2,569). With the table's radius kept where Gaia has
  none, there would be 189 confirmed giants: 21 of today's 184 drop out and 26 others come in.
- **Above 20 Earth radii, 99.5% of KOIs are false positives** (10 confirmed of 1,846). The 10 confirmed include the
  phase 2 doubts (Kepler-854 b at 107). This is the region where a simple size rule already does most of the work,
  and where the remaining planets need checking more than modelling.
- Which bands the KOIs move between (rows: the table's radius; columns: Gaia's):

| Table radius \ Gaia radius | under 6 | 6 to 10 | 10 to 20 | 20 to 30 | 30 and up |
|---|---|---|---|---|---|
| under 6 | 4,364 | 87 | 29 | 1 | 4 |
| 6 to 10 | 34 | 100 | 50 | 4 | 4 |
| 10 to 20 | 6 | 12 | 197 | 70 | 47 |
| 20 to 30 | 0 | 1 | 31 | 127 | 220 |
| 30 and up | 1 | 1 | 8 | 40 | 1,329 |

## The hand-off with Gaia radii (exploratory, on folds already spent)

On the Colossus 3a run's seed-2027 predictions, the combined system scores 97.24% when the hand-off uses the table's
radius (as registered) and 97.14% with Gaia's. **This is not a test of Gaia radii.** Both models were trained on the
table's giant set, so switching only the hand-off line gives a model KOIs it never trained on. The folds have also
been looked at. The only lesson is a constraint: **if 3b uses Gaia radii, it must train on the Gaia-cut set as
well**, and be judged on new folds.

## For the Colossus 3b registration (to decide there, nothing decided here)

1. Use Gaia radii (falling back to the table's when Gaia has none) for the giant line, the blend and the radius
   feature. This removes a label-dependent measurement and matches how candidates are measured.
2. Report the over-20 region separately. It is almost all binaries, so recall there hinges on a handful of planets
   whose sizes are themselves in doubt.
3. Phase 4 (Villanova eclipsing binaries as extra negatives) comes next, still without training.
