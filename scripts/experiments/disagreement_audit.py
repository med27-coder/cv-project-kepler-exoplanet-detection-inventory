"""Where NASA and Star Gazer disagree, and what the disagreements have in common (docs/star-gazer/AUDIT_NASA_DISAGREEMENTS.md).

    .venv\\Scripts\\python scripts\\experiments\\disagreement_audit.py

NASA's number is the Robovetter disposition score (`koi_score`, 0 to 1; never a Star Gazer input). Star Gazer's is
its out-of-fold score for labelled KOIs (results/v3/cv_oof.npz: each KOI scored by a model that never saw it) and
its published score for open candidates (results/v3_public/candidate_scores.csv).

Groups: A, NASA above 0.95 and Star Gazer below 0.25 (possible Star Gazer misses); B, NASA below 0.25 and Star
Gazer above 0.95 (possible overconfidence, or candidates NASA undervalues); C, the largest |NASA - Star Gazer|.
For each KOI it lists the traits that mark Star Gazer's known weak spots (a giant, a long period, few transits, a
weak signal, a grazing transit, the only KOI on its star) and, for labelled false positives, NASA's own reason flags.

Writes results/disagreement/ (git-ignored): summary.json, top100_labelled.csv, top100_candidates.csv and
giant_failures.csv (confirmed giants Star Gazer misses, with Colossus 2's out-of-fold score where available).
Descriptive only: it explains, it decides nothing.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src'))
from kepler_cnn import star_gazer as S

OUT = ROOT / 'results' / 'disagreement'
V3_OOF = ROOT / 'results' / 'v3' / 'cv_oof.npz'
C2_OOF = ROOT / 'results' / 'v4' / 'cv_oof_colossus2.npz'
CANDIDATES = ROOT / 'results' / 'v3_public' / 'candidate_scores.csv'
COLUMNS = ['koi_prad', 'koi_period', 'koi_depth', 'koi_model_snr', 'koi_num_transits', 'koi_impact', 'koi_count',
           'koi_steff', 'koi_kepmag']
FLAGS = {'koi_fpflag_nt': 'not transit-like', 'koi_fpflag_ss': 'stellar eclipse', 'koi_fpflag_co': 'centroid offset',
         'koi_fpflag_ec': 'ephemeris match (contamination)'}
TRAITS = {
    'giant (6+ Earth radii)': lambda d: d.koi_prad >= 6,
    'period over 100 days': lambda d: d.koi_period > 100,
    'fewer than 10 transits': lambda d: d.koi_num_transits < 10,
    'signal-to-noise under 15': lambda d: d.koi_model_snr < 15,
    'grazing (impact over 0.9)': lambda d: d.koi_impact > 0.9,
    'only KOI on its star': lambda d: d.koi_count == 1,
}


def traits(d: pd.DataFrame) -> pd.Series:
    marks = pd.DataFrame({name: rule(d).fillna(False) for name, rule in TRAITS.items()}, index=d.index)
    return marks.apply(lambda row: '; '.join(n for n, on in row.items() if on), axis=1)


def nasa_reasons(d: pd.DataFrame) -> pd.Series:
    present = [f for f in FLAGS if f in d.columns]
    return d[present].apply(lambda row: '; '.join(FLAGS[f] for f in present if row[f] == 1), axis=1)


def groups(d: pd.DataFrame) -> dict[str, pd.DataFrame]:
    return {'A_nasa_high_star_gazer_low': d[(d.koi_score > 0.95) & (d.sg < 0.25)],
            'B_nasa_low_star_gazer_high': d[(d.koi_score < 0.25) & (d.sg > 0.95)]}


def describe(d: pd.DataFrame, reference: pd.DataFrame, labelled: bool) -> dict:
    out: dict = {'n': len(d)}
    if not len(d):
        return out
    if labelled:
        out['confirmed'], out['false_positives'] = int(d.y.sum()), int((d.y == 0).sum())
        out['star_gazer_right'] = float(((d.sg >= 0.5) == d.y).mean())
        out['nasa_right'] = float(((d.koi_score >= 0.5) == d.y).mean())
    out['medians'] = {c: {'group': float(d[c].median()), 'reference': float(reference[c].median())} for c in COLUMNS}
    out['traits_share'] = {name: {'group': float(rule(d).fillna(False).mean()),
                                  'reference': float(rule(reference).fillna(False).mean())} for name, rule in TRAITS.items()}
    return out


def table(d: pd.DataFrame, labelled: bool, n: int = 100) -> pd.DataFrame:
    t = d.assign(gap=(d.koi_score - d.sg).abs()).sort_values('gap', ascending=False).head(n)
    keep = ['koi_score', 'sg', 'gap', *COLUMNS, 'traits']
    if labelled:
        t = t.assign(truth=np.where(t.y == 1, 'confirmed', 'false positive'), nasa_reasons=nasa_reasons(t))
        keep[3:3] = ['truth', 'nasa_reasons']
    return t.assign(traits=traits(t))[keep].rename(columns={'sg': 'star_gazer'})


def main() -> None:
    if not V3_OOF.exists():
        sys.exit('Needs results/v3/cv_oof.npz (unlock with scripts/tools/secure_artifacts.py).')
    cat = S.load_catalog().set_index('kepoi_name')
    z = np.load(V3_OOF, allow_pickle=False)
    lab = pd.DataFrame({'sg': z['p_hybrid'], 'y': z['y']}, index=z['names']).join(cat, how='left')
    cand = (pd.read_csv(CANDIDATES).set_index('kepoi_name').rename(columns={'star_gazer_prob': 'sg'})
            .join(cat, how='left'))
    lab_s, cand_s = lab[lab.koi_score.notna()], cand[cand.koi_score.notna()]
    agree = lambda d: float(((d.sg >= 0.5) == (d.koi_score >= 0.5)).mean())
    dis = lab_s[(lab_s.sg >= 0.5) != (lab_s.koi_score >= 0.5)]
    summary: dict[str, Any] = {
        'labelled': {'kois': len(lab), 'with_nasa_score': len(lab_s), 'agreement_at_0.5': agree(lab_s),
                     'disagreements': describe(dis, lab_s, True),
                     **{k: describe(g, lab_s, True) for k, g in groups(lab_s).items()},
                     'false_positive_reasons_in_A': (nasa_reasons(groups(lab_s)['A_nasa_high_star_gazer_low']
                                                                  .query('y == 0')).str.split('; ').explode()
                                                     .replace('', 'none flagged').value_counts().to_dict())},
        'candidates': {'kois': len(cand), 'with_nasa_score': len(cand_s), 'agreement_at_0.5': agree(cand_s),
                       **{k: describe(g, cand_s, False) for k, g in groups(cand_s).items()}},
        'note': 'Labelled truth is NASA\'s own disposition, which its vetting (and so koi_score) helped decide: the '
                'comparison is tilted towards NASA. Candidates have no truth yet; NASA\'s future rulings will tell.',
    }
    OUT.mkdir(parents=True, exist_ok=True)
    table(lab_s, True).to_csv(OUT / 'top100_labelled.csv', float_format='%.4g')
    table(cand_s, False).to_csv(OUT / 'top100_candidates.csv', float_format='%.4g')
    giants = lab[(lab.y == 1) & (lab.koi_prad >= 6) & (lab.sg < 0.5)].copy()
    if C2_OOF.exists():
        c2 = np.load(C2_OOF, allow_pickle=False)
        giants['colossus2'] = pd.Series(c2['p_colossus2'], index=c2['names']).reindex(giants.index)
    giants.assign(traits=traits(giants))[['sg', 'koi_score', *(['colossus2'] if 'colossus2' in giants else []),
                                          *COLUMNS, 'traits']].rename(columns={'sg': 'star_gazer'}) \
        .sort_values('star_gazer').to_csv(OUT / 'giant_failures.csv', float_format='%.4g')
    summary['labelled']['giant_failures'] = len(giants)
    text = json.dumps(json.loads(json.dumps(summary, default=float)), indent=2)
    (OUT / 'summary.json').write_text(text, encoding='utf-8')
    print(text)


if __name__ == '__main__':
    main()
