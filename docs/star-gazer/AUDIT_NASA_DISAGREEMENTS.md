# Where NASA and Star Gazer disagree: audit, first pass (12 December 2026)

**Question.** On the map, some worlds have a high NASA score and a low Star Gazer score. Why? The goal is not to
decide who is right but to find recurring causes, which become features or studies for Star Gazer, Colossus and
Kestrel. Descriptive only: nothing here is a test, and nothing is adopted from it.

**Method.** [`scripts/experiments/disagreement_audit.py`](../../scripts/experiments/disagreement_audit.py). NASA's
number is the Robovetter disposition score (`koi_score`, never a Star Gazer input). Star Gazer's is its out-of-fold
score for labelled KOIs (each scored by a model that never saw it, 5-fold star-grouped cross-validation) and its
published score for the 1,976 open candidates. Groups: **A**, NASA above 0.95 and Star Gazer below 0.25; **B**,
NASA below 0.25 and Star Gazer above 0.95; and the full ranking by |NASA - Star Gazer| (the top 100 of each set are
written locally to `results/disagreement/`).

**One bias to keep in mind.** For labelled KOIs the truth is NASA's own disposition, which NASA's vetting helped
decide, so the comparison is tilted towards NASA. Candidates have no truth yet.

## Labelled KOIs (6,677 with a NASA score)

| | KOIs | Confirmed | False positives | Star Gazer right | NASA right |
|---|---|---|---|---|---|
| Agree at 0.5 | 95.0% of KOIs | | | | |
| Disagree at 0.5 | 333 | | | 48.6% | 51.4% |
| **A**: NASA > 0.95, Star Gazer < 0.25 | 73 | 28 | **45** | **62%** | 38% |
| **B**: NASA < 0.25, Star Gazer > 0.95 | 75 | 36 | 39 | 48% | 52% |

- **When they disagree, each is right about half the time.** A high NASA score with a low Star Gazer score is not,
  on its own, a Star Gazer mistake.
- **Group A is mostly binaries Star Gazer caught.** NASA's own reason flags on its 45 false positives: a stellar
  eclipse 30 times, a centroid offset 16, not transit-like 2 (a KOI can carry several). Its KOIs are more often
  giants (56% vs 37% of all), grazing (41% vs 27%) and the only KOI on their star (90% vs 75%): the eclipsing-binary
  profile, which Star Gazer learned to distrust.
- **The cost of that caution: 28 real planets in group A**, and 35 confirmed giants (6 Earth radii and up) that
  Star Gazer misses overall (`results/disagreement/giant_failures.csv`, with Colossus 2's score beside each).

## Open candidates (1,377 with a NASA score)

They agree at 0.5 on only **69.8%**. Group A holds **133** candidates (what the map shows as "NASA high, Star Gazer
low"); group B 16.

| Group A candidates vs all scored candidates | Group A | All |
|---|---|---|
| Median period (days) | 4.4 | 11.6 |
| Median transits observed | 220 | 100 |
| Median signal-to-noise | 10.5 | 11.9 |
| Giants (6+ Earth radii) | 29% | 15% |
| Grazing (impact over 0.9) | 31% | 17% |
| Only KOI on its star | 87% | 74% |

Short-period, grazing, lone and often large: the same profile as labelled group A, where Star Gazer was right 62% of
the time. NASA's rulings on these 133 will settle it (the prospective test, the Research Journal).

## Recurring causes, to follow up

1. **The binary profile** (short period, grazing, lone, large): Star Gazer is right more often than not, but it costs
   real planets. Better evidence on binaries (difference images, Gaia binarity, secondary eclipses) is the fix, not
   a looser threshold. Colossus program, [../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md).
2. **Sparse and weak signals**: Star Gazer's misses concentrate in long periods, few transits and low signal-to-noise
   ([KESTREL_FEASIBILITY_AUDIT.md](KESTREL_FEASIBILITY_AUDIT.md)).
3. **"Only KOI on its star"**: lone KOIs are over-represented in every disagreement group; whether Star Gazer leans
   on `koi_count` for them is the next question (the V3 ablation found little effect overall,
   [EXPERIMENTS_V3.md](EXPERIMENTS_V3.md)).

Next steps for this audit: [../plans/STAR_GAZER_ACCURACY.md](../plans/STAR_GAZER_ACCURACY.md).
