"""Kepler eclipsing binaries as negatives (Colossus 3 program, phase 4): what the Villanova catalogue would add.

    .venv\\Scripts\\python scripts\\experiments\\binary_negative_audit.py

Descriptive only: nothing is trained or chosen (docs/plans/COLOSSUS_3.md, section 6). The Villanova Kepler Eclipsing
Binary Catalog (Kirk et al. 2016, AJ 151, 68; revision of 8 August 2019, 2,920 binaries; downloaded from
https://keplerebs.villanova.edu/ to data/raw/villanova_kebc.csv) is matched to the KOI table by KIC number. For each
KOI on a catalogued binary star, the periods are compared: the same period (within 0.5%), or half or double it, means
the KOI's signal is very likely the binary's own eclipse; anything else is another signal on the same star (a planet
around a binary is possible, so it is not called a binary).

Counted:
- how many binaries are KOIs at all, and NASA's dispositions of those whose period matches (label agreement);
- confirmed planets whose period matches a catalogued binary (label conflicts, to check by hand);
- binaries that are not KOIs: candidate new negatives, by morphology (0 detached to 1 contact/ellipsoidal) and by
  whether they would look giant-sized (eclipse depth is not in the catalogue, so this is left to the pilot).

Writes results/binary_negatives/ (git-ignored): summary.json and conflicts.csv. The written report is
docs/star-gazer/BINARY_NEGATIVE_AUDIT.md.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src'))
from kepler_cnn import star_gazer as S

KEBC = ROOT / 'data' / 'raw' / 'villanova_kebc.csv'
OUT = ROOT / 'results' / 'binary_negatives'
TOL = 0.005   # relative period match


def same_signal(p_koi: pd.Series, p_eb: pd.Series) -> pd.Series:
    """The KOI's period equals the binary's, or half or double it (a binary seen at half its period is common)."""
    ok = pd.Series(False, index=p_koi.index)
    for k in (1.0, 0.5, 2.0):
        ok |= (p_koi / (p_eb * k) - 1).abs() < TOL
    return ok


def main() -> None:
    if not KEBC.exists():
        sys.exit('Needs data/raw/villanova_kebc.csv: download the catalogue (CSV) from https://keplerebs.villanova.edu/')
    eb = pd.read_csv(KEBC, comment='#', header=None, skiprows=8).iloc[:, :11]
    eb.columns = ['kepid', 'period', 'period_err', 'bjd0', 'bjd0_err', 'morph', 'glon', 'glat', 'kmag', 'teff', 'sc']
    eb = eb.dropna(subset=['kepid']).astype({'kepid': int})
    cat = S.load_catalog()[['kepoi_name', 'kepid', 'koi_period', 'koi_disposition', 'koi_prad', 'koi_fpflag_ss']]
    m = cat.merge(eb[['kepid', 'period', 'morph']], on='kepid', how='inner')
    m['same'] = same_signal(m.koi_period, m.period)
    eb_kois = set(m.kepid)
    new = eb[~eb.kepid.isin(set(cat.kepid))]
    morph = pd.cut(new.morph, [-np.inf, 0.5, 0.7, np.inf], labels=['detached (under 0.5)', 'semi-detached (0.5 to 0.7)',
                                                                  'contact or ellipsoidal (0.7 and up)'])
    same = m[m.same]
    conflicts = same[same.koi_disposition == 'CONFIRMED']
    summary = {
        'binaries': len(eb), 'binaries_on_koi_stars': len(eb_kois), 'kois_on_binary_stars': len(m),
        'kois_matching_the_binary_period': {
            'all': len(same), **{str(k): int(v) for k, v in same.koi_disposition.value_counts().items()},
            'nasa_stellar_eclipse_flag_set': int((same.koi_fpflag_ss == 1).sum())},
        'kois_with_another_period_on_a_binary_star': {str(k): int(v) for k, v in
                                                      m[~m.same].koi_disposition.value_counts().items()},
        'confirmed_matching_a_binary_period': len(conflicts),
        'binaries_not_kois': len(new),
        'binaries_not_kois_by_morphology': {str(k): int(v) for k, v in morph.value_counts().sort_index().items()},
        'binaries_not_kois_with_period_under_1_day': int((new.period < 1).sum()),
        'note': 'Descriptive. Eclipse depth is not in the catalogue, so how many would look giant-sized is for the pilot.',
    }
    OUT.mkdir(parents=True, exist_ok=True)
    conflicts.to_csv(OUT / 'conflicts.csv', index=False, float_format='%.6g')
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    print(json.dumps(summary, indent=2))
    if len(conflicts):
        print(conflicts[['kepoi_name', 'koi_period', 'period', 'morph', 'koi_prad']].to_string(index=False))


if __name__ == '__main__':
    main()
