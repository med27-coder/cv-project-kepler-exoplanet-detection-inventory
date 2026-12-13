"""The giant failure inventory (Colossus 3 program, phase 2): every confirmed giant Star Gazer misses, and why it might.

    .venv\\Scripts\\python scripts\\experiments\\giant_failures.py

Descriptive only: no model is trained and nothing is chosen from it (docs/plans/COLOSSUS_3.md, section 6). For each
confirmed KOI of at least 6 Earth radii that Star Gazer 3 scores under 0.5 on **either** fold split (V3's own folds,
seed 42, and its retrained copy in the Colossus 3a run, seed 2027), it records:
- the scores: Star Gazer on both splits, Colossus 2 (seed 42) and Colossus 3a (seed 2027), out of fold;
- the radius as NASA's table gives it and re-scaled with Gaia's uniform stellar radius (Berger et al. 2020), since
  the table's radii are uneven (Colossus 3 plan, section 6);
- the star's Gaia DR3 RUWE and how many Gaia sources lie within 2 arcseconds;
- the transit's signal-to-noise, number of transits, impact, period, depth and the star's other KOIs;
- candidate causes, from rules fixed in this file (CAUSES) before the table was read. They are hypotheses to check
  against the views and the papers, never verdicts.

Writes results/giant_failures/ (git-ignored): failures.csv and summary.json. The written report is
docs/star-gazer/GIANT_FAILURES.md.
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

OUT = ROOT / 'results' / 'giant_failures'
V3_OOF = ROOT / 'results' / 'v3' / 'cv_oof.npz'
C2_OOF = ROOT / 'results' / 'v4' / 'cv_oof_colossus2.npz'
C3A_OOF = ROOT / 'results' / 'colossus3a' / 'cv_oof.npz'
BERGER = ROOT / 'data' / 'raw' / 'berger2020_gaia_kepler.csv'
RUWE = ROOT / 'data' / 'raw' / 'gaia_dr3_ruwe.csv'
GIANT = 6.0
# Candidate causes, fixed before reading the table. Each is a reason a light-curve model could mistake a planet for a
# binary or miss it, taken from the earlier audits (AUDIT_NASA_DISAGREEMENTS.md, KESTREL_FEASIBILITY_AUDIT.md).
CAUSES = {
    'not a giant with Gaia radii (below 6 Earth radii)': lambda d: d.gaia_prad < GIANT,
    'very large (over 20 Earth radii with Gaia radii): binary-sized': lambda d: d.gaia_prad > 20,
    'grazing (impact over 0.9): V-shaped like a binary': lambda d: d.koi_impact > 0.9,
    'few transits (under 10): thin views': lambda d: d.koi_num_transits < 10,
    'weak signal (signal-to-noise under 15)': lambda d: d.koi_model_snr < 15,
    'possible companion star (Gaia RUWE over 1.4)': lambda d: d.ruwe > 1.4,
    'crowded (another Gaia source within 2 arcseconds)': lambda d: d.n_gaia_within_2as > 1,
    'deep (over 1% of the light): binary-like depth': lambda d: d.koi_depth > 10_000,
}


def causes(d: pd.DataFrame) -> pd.Series:
    marks = pd.DataFrame({name: rule(d).fillna(False) for name, rule in CAUSES.items()}, index=d.index)
    return marks.apply(lambda row: '; '.join(n for n, on in row.items() if on) or 'none of the listed causes', axis=1)


def scores(path: Path, column: str) -> pd.Series:
    z = np.load(path, allow_pickle=False)
    return pd.Series(z[column], index=z['names'])


def main() -> None:
    for need in (V3_OOF, C3A_OOF):
        if not need.exists():
            sys.exit(f'Needs {need.relative_to(ROOT)} (results/v3: unlock with scripts/tools/secure_artifacts.py).')
    cat = S.load_catalog().set_index('kepoi_name')
    v3 = np.load(V3_OOF, allow_pickle=False)
    d = pd.DataFrame({'y': v3['y'], 'sg_seed42': v3['p_hybrid']}, index=v3['names']).join(cat, how='left')
    d['sg_seed2027'] = scores(C3A_OOF, 'p_star_gazer_3').reindex(d.index)
    d['colossus3a'] = scores(C3A_OOF, 'p_colossus3a').reindex(d.index)
    if C2_OOF.exists():
        d['colossus2'] = scores(C2_OOF, 'p_colossus2').reindex(d.index)
    gaia = pd.read_csv(BERGER).set_index('kepid')[['gaia_srad']]
    d = d.join(gaia, on='kepid')
    d['gaia_prad'] = d.koi_prad * d.gaia_srad / d.koi_srad
    if RUWE.exists():
        d = d.join(pd.read_csv(RUWE).set_index('kepid')[['ruwe', 'n_gaia_within_2as']], on='kepid')
    else:
        d['ruwe'] = d['n_gaia_within_2as'] = np.nan
    giants = d[(d.y == 1) & (d.koi_prad >= GIANT)]
    miss42, miss2027 = giants.sg_seed42 < 0.5, giants.sg_seed2027 < 0.5
    f = giants[miss42 | miss2027].copy()
    f['missed_on'] = np.select([miss42[f.index] & miss2027[f.index], miss42[f.index]], ['both splits', 'seed 42 only'],
                               'seed 2027 only')
    f['causes'] = causes(f)
    cols = ['kepler_name', 'missed_on', 'sg_seed42', 'sg_seed2027', *(['colossus2'] if 'colossus2' in f else []),
            'colossus3a', 'koi_prad', 'gaia_prad', 'ruwe', 'n_gaia_within_2as', 'koi_model_snr', 'koi_num_transits',
            'koi_impact', 'koi_period', 'koi_depth', 'koi_count', 'causes']
    f = f.sort_values(['missed_on', 'sg_seed42'])[cols]
    exploded = f.causes.str.split('; ').explode()
    ref = causes(giants[~(miss42 | miss2027)]).str.split('; ').explode()
    summary = {
        'confirmed_giants': len(giants),
        'missed': {'either split': len(f), 'both splits': int((f.missed_on == 'both splits').sum()),
                   'seed 42 only': int((f.missed_on == 'seed 42 only').sum()),
                   'seed 2027 only': int((f.missed_on == 'seed 2027 only').sum())},
        'found_by_colossus3a_at_0.5': int((f.colossus3a >= 0.5).sum()),
        'causes_among_missed': exploded.value_counts().to_dict(),
        'causes_among_found_giants': ref.value_counts().to_dict(),
        'found_giants': int(len(giants) - len(f)),
        'note': 'Descriptive: candidate causes from fixed rules, to be checked against the views and the papers.',
    }
    OUT.mkdir(parents=True, exist_ok=True)
    f.to_csv(OUT / 'failures.csv', float_format='%.4g')
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
