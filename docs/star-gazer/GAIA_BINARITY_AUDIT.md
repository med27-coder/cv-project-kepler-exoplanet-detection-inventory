# Does Gaia see a companion where giant signals are false? (Colossus 3 program, phase 6)

**14 December 2026. Descriptive: nothing trained for use, nothing chosen on the test split.** Phase 6 of the
large-planet program ([../plans/COLOSSUS_3.md](../plans/COLOSSUS_3.md), section 6). Script:
[`scripts/experiments/gaia_binarity_audit.py`](../../scripts/experiments/gaia_binarity_audit.py); the flags and the rule
were written into it before the run.

## The data and the flags

Each KOI star's nearest Gaia DR3 source was looked up in Gaia's archive (`gaiadr3.gaia_source`, ESA/Gaia/DPAC) for the
signs of a companion that Gaia itself provides. A star has a **companion sign** when any of these hold:

| Flag | Meaning |
|---|---|
| RUWE over 1.4 | the astrometry does not fit a single star (Lindegren et al. 2021) |
| non_single_star over 0 | Gaia fitted an orbit or an acceleration (the non-single-star catalogue) |
| ipd_frac_multi_peak over 2 | more than 2% of Gaia's scans saw a double image |
| radial-velocity variable | rv_chisq_pvalue under 0.01, rv_renormalised_gof over 4, 10 or more transits (Katz et al. 2023) |

The sample is the hard region of giant sizes: 6 to 30 Earth radii with Gaia radii (phase 3). That is 1,071 KOIs, of
which 1,048 have a Gaia source.

## Rates

| Share with the sign | Confirmed, caught by Star Gazer | **Missed giants** | False positives | Candidates |
|---|---|---|---|---|
| KOIs | 152 | 29 | 635 | 231 |
| RUWE over 1.4 | 7.9% | 10.3% | 16.2% | 17.7% |
| Non-single-star | 0.0% | 0.0% | 3.1% | 2.6% |
| Double image | 7.2% | 13.8% | 10.2% | 10.0% |
| Radial-velocity variable | 1.3% | 0.0% | 3.9% | 1.3% |
| **Any companion sign** | **11.2%** | **20.7%** | **21.3%** | **20.8%** |

False positives carry a companion sign about twice as often as caught planets, as expected. But **the missed giants
carry it as often as the false positives**, and so do the candidates. Some of these signs are real companions of real
planet hosts: Kepler-13 is a known triple star, and Kepler-1 (TrES-2) has a known close companion.

## Result: not earned

| Logistic regression, cross-validated (816 labelled KOIs) | AUC | Gain (95% interval) |
|---|---|---|
| Star Gazer's out-of-fold score only | 0.980 | |
| plus the four flags and log RUWE | 0.981 | **+0.0009 (-0.0004 to +0.0022)** |

**The interval includes zero, so the companion flag does not earn a place among 3b's features.**

It would also do harm where it matters. The missed giants are exactly the planets 3b is meant to rescue, and they
carry companion signs at the false-positive rate. A flag would push them further down. The flag's rate among
candidates matches the false positives' too. That is either because many candidates are false positives, or because
the flag partly encodes "was hard to confirm" (confirming a planet around a binary star is harder). The labels cannot
tell these apart, so the flag would carry the same risk as the table's radii did in phase 3.

## What follows

- **No Gaia binarity feature in 3b.** RUWE stays available on the map's profiles as information (OS-6), not as a model
  input.
- 3b's changes so far are Gaia radii and the Gaia-cut giant set (phase 3), timing-corrected folding (the timing pilot),
  and TESS giants if phase 7 supports them ([TESS_GIANTS_AUDIT.md](TESS_GIANTS_AUDIT.md)).
- Missed giants with a companion sign, for the person review: Kepler-1 b, Kepler-13 b, Kepler-397 c, Kepler-723 b,
  Kepler-840 b, Kepler-1964 b.
- Data and outputs (git-ignored): `data/raw/gaia_dr3_binarity.csv`; `results/gaia_binarity/` (flags.csv,
  summary.json).
