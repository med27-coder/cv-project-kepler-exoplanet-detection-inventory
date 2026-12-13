"""Gaia-uniform radii and the hand-off (Colossus 3 program, phase 3): what changes if giants are cut by Gaia's radii.

    .venv\\Scripts\\python scripts\\experiments\\gaia_radii_audit.py

Descriptive only: nothing is trained or chosen (docs/plans/COLOSSUS_3.md, section 6). Every labelled KOI's radius is
re-scaled with Berger et al. 2020's uniform Gaia stellar radius (planet radius x Gaia star radius / the table's star
radius). The audit counts, by NASA's label:
- how the ratio of the two radii differs between confirmed planets and false positives (the "label leak" check);
- which KOIs move across the 6 Earth-radii giant line and into or out of the 6 to 10 blend;
- how many reach 20 and 30 Earth radii;
- for information only, the combined system's accuracy if the hand-off used Gaia radii, on the Colossus 3a run's
  seed-2027 predictions. Those folds have been used, so this number is a lead for a future registration, never a
  result.

Writes results/gaia_radii/summary.json (git-ignored). The written report is docs/star-gazer/GAIA_RADII_AUDIT.md.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src'))
from kepler_cnn import giants as G
from kepler_cnn import star_gazer as S

OUT = ROOT / 'results' / 'gaia_radii'
C3A_OOF = ROOT / 'results' / 'colossus3a' / 'cv_oof.npz'
BERGER = ROOT / 'data' / 'raw' / 'berger2020_gaia_kepler.csv'


def band(r: pd.Series) -> pd.Series:
    return pd.cut(r, [-np.inf, 6, 10, 20, 30, np.inf], right=False,
                  labels=['under 6', '6 to 10', '10 to 20', '20 to 30', '30 and up']).astype(str).where(r.notna(), 'no Gaia radius')


def main() -> None:
    if not C3A_OOF.exists():
        sys.exit('Needs results/colossus3a/cv_oof.npz (the Colossus 3a run).')
    z = np.load(C3A_OOF, allow_pickle=False)
    d = pd.DataFrame({'y': z['y'], 'prad': z['prad'], 'p3': z['p_star_gazer_3'], 'pc3': z['p_colossus3a']},
                     index=z['names'])
    cat = S.load_catalog().set_index('kepoi_name')[['kepid', 'koi_srad']]
    d = d.join(cat).join(pd.read_csv(BERGER).drop_duplicates('kepid').set_index('kepid')[['gaia_srad']], on='kepid')
    d['ratio'] = d.gaia_srad / d.koi_srad
    d['gaia_prad'] = d.prad * d.ratio
    label = np.where(d.y == 1, 'confirmed', 'false positive')
    have = d.gaia_prad.notna()
    big = d.prad >= 6

    def by_label(mask: pd.Series) -> dict:
        return {str(k): int(v) for k, v in pd.Series(label[mask.to_numpy()]).value_counts().items()}

    moves = pd.crosstab(band(d.prad.where(have)), band(d.gaia_prad))
    acc = {}
    for name, radius in (('table radius (as registered)', d.prad), ('Gaia radius where known', d.gaia_prad.fillna(d.prad))):
        p = G.combine(radius.to_numpy(), d.p3.to_numpy(), d.pc3.to_numpy())
        acc[name] = float(((p >= 0.5) == d.y.to_numpy()).mean())
    summary = {
        'labelled_kois': len(d), 'with_gaia_radius': int(have.sum()),
        'ratio_gaia_to_table_median': {lab: float(d.ratio[(label == lab) & have.to_numpy()].median())
                                       for lab in ('confirmed', 'false positive')},
        'ratio_among_giants_median': {lab: float(d.ratio[(label == lab) & have.to_numpy() & big.to_numpy()].median())
                                      for lab in ('confirmed', 'false positive')},
        'giants_by_table': by_label(big), 'giants_by_gaia': by_label(d.gaia_prad >= 6),
        'leave_giant_set_with_gaia': by_label(big & have & (d.gaia_prad < 6)),
        'join_giant_set_with_gaia': by_label(~big & (d.gaia_prad >= 6)),
        'in_6_to_10_blend': {'table': by_label((d.prad >= 6) & (d.prad < 10)),
                             'gaia': by_label((d.gaia_prad >= 6) & (d.gaia_prad < 10))},
        'over_20_gaia': by_label(d.gaia_prad >= 20), 'over_30_gaia': by_label(d.gaia_prad >= 30),
        'band_moves_table_rows_gaia_columns': {r: {c: int(v) for c, v in row.items()} for r, row in moves.iterrows()},
        'exploratory_combined_accuracy_seed2027': acc,
        'note': 'Descriptive. The accuracy lines reuse folds already spent on Colossus 3a: a lead, never a result.',
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
