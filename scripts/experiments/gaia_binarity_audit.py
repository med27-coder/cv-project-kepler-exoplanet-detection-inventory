"""Gaia binarity (Colossus 3 program, phase 6): does Gaia see a companion where the giant signals are false?

    .venv\\Scripts\\python scripts\\experiments\\gaia_binarity_audit.py            # fetch (cached) and analyse
    .venv\\Scripts\\python scripts\\experiments\\gaia_binarity_audit.py --cached   # reuse the fetched file

Descriptive: nothing is trained for use and nothing is chosen on the test split (docs/plans/COLOSSUS_3.md, section 6).

**The data.** Each KOI star's nearest Gaia DR3 source (data/raw/gaia_dr3_ruwe.csv, from scripts/data/fetch_gaia_ruwe.py)
is looked up in Gaia's archive (gaiadr3.gaia_source, ESA/Gaia/DPAC; https://gea.esac.esa.int/tap-server/) for the
signs of a companion Gaia itself provides. Saved to data/raw/gaia_dr3_binarity.csv (git-ignored).

**The flags, fixed before the run.** A star has a Gaia companion sign when any of these hold:
- RUWE over 1.4 (the astrometry does not fit one star; Lindegren et al. 2021);
- non_single_star over 0 (Gaia DR3 fitted an orbit or acceleration: the non-single-star catalogue);
- ipd_frac_multi_peak over 2 (more than 2% of Gaia's scans saw a double image: a close resolved neighbour);
- radial-velocity variability: rv_chisq_pvalue under 0.01, rv_renormalised_gof over 4 and at least 10 transits
  (Katz et al. 2023's criterion; only bright stars have it).

**The sample.** V3's labelled KOIs in the hard region (6 to 30 Earth radii with Gaia radii, Berger et al. 2020; the
table's radius when Gaia has none), with Star Gazer's out-of-fold scores, plus the unlabelled candidates in the same
region for comparison.

**The rule, fixed before the run.** A logistic regression on Star Gazer's out-of-fold score alone is compared with one
that also has the four flags and log RUWE (5-fold stratified cross-validation repeated 50 times; 2,000-draw bootstrap
over KOIs). The companion flag **earns a place among 3b's candidate features** if the 95% interval of the AUC gain lies
above zero. Also reported: each flag's rate among confirmed planets, false positives, missed giants and candidates.
A caveat that is checked, not assumed: confirming a planet around a binary star is harder, so the flag may partly
encode "was easy to confirm" (as the table's radii did, phase 3). If candidates carry the flag like false positives
do, that bias would follow the flag onto the map.

Writes results/gaia_binarity/ (git-ignored): summary.json and flags.csv. The report is
docs/star-gazer/GAIA_BINARITY_AUDIT.md.
"""
from __future__ import annotations

import argparse
import io
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src'))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from diff_image_pilot import cv_gain  # same cross-validated gain and bootstrap as phase 5

from kepler_cnn import star_gazer as S

OUT = ROOT / 'results' / 'gaia_binarity'
RUWE = ROOT / 'data' / 'raw' / 'gaia_dr3_ruwe.csv'
BINARITY = ROOT / 'data' / 'raw' / 'gaia_dr3_binarity.csv'
BERGER = ROOT / 'data' / 'raw' / 'berger2020_gaia_kepler.csv'
V3_OOF = ROOT / 'results' / 'v3' / 'cv_oof.npz'
FAILURES = ROOT / 'results' / 'giant_failures' / 'failures.csv'
TAP = 'https://gea.esac.esa.int/tap-server/tap/sync'
COLUMNS = ('source_id, ruwe, non_single_star, ipd_frac_multi_peak, ipd_gof_harmonic_amplitude, '
           'rv_chisq_pvalue, rv_renormalised_gof, rv_nb_transits')
CHUNK = 500
HARD = (6.0, 30.0)
FLAGS = {
    'ruwe_over_1_4': lambda d: d.ruwe > 1.4,
    'non_single_star': lambda d: d.non_single_star > 0,
    'double_image': lambda d: d.ipd_frac_multi_peak > 2,
    'rv_variable': lambda d: (d.rv_chisq_pvalue < 0.01) & (d.rv_renormalised_gof > 4) & (d.rv_nb_transits >= 10),
}


def fetch() -> pd.DataFrame:
    ids = pd.read_csv(RUWE).gaia_source_id.dropna().astype('int64').unique()
    parts = []
    for start in range(0, len(ids), CHUNK):
        chunk = ', '.join(str(i) for i in ids[start:start + CHUNK])
        body = urllib.parse.urlencode({'REQUEST': 'doQuery', 'LANG': 'ADQL', 'FORMAT': 'csv',
                                       'QUERY': f'SELECT {COLUMNS} FROM gaiadr3.gaia_source WHERE source_id IN ({chunk})'})
        with urllib.request.urlopen(urllib.request.Request(TAP, data=body.encode()), timeout=300) as r:
            parts.append(pd.read_csv(io.BytesIO(r.read())))
        print(f'  {min(start + CHUNK, len(ids))} / {len(ids)}', flush=True)
    out = pd.concat(parts, ignore_index=True)
    out.to_csv(BINARITY, index=False)
    return out


def table() -> pd.DataFrame:
    cat = S.load_catalog().set_index('kepoi_name')
    v3 = np.load(V3_OOF, allow_pickle=False)
    oof = pd.DataFrame({'y': v3['y'], 'sg': v3['p_hybrid']}, index=v3['names'])
    d = cat[['kepid', 'koi_disposition', 'koi_prad', 'koi_srad', 'kepler_name']].join(oof, how='left')
    d = d.join(pd.read_csv(BERGER).set_index('kepid')[['gaia_srad']], on='kepid')
    d['gaia_prad'] = (d.koi_prad * d.gaia_srad / d.koi_srad).fillna(d.koi_prad)
    d = d[d.gaia_prad.between(*HARD)]
    ids = pd.read_csv(RUWE)[['kepid', 'gaia_source_id']].dropna().astype('int64')
    gaia = ids.merge(pd.read_csv(BINARITY), left_on='gaia_source_id', right_on='source_id', how='inner')
    d = d.join(gaia.set_index('kepid').drop(columns=['source_id']), on='kepid')
    has = d.ruwe.notna()
    for name, rule in FLAGS.items():
        d[name] = rule(d).fillna(False).astype(bool).where(has)
    d['any_companion_sign'] = d[list(FLAGS)].any(axis=1).where(has)
    missed = set(pd.read_csv(FAILURES, index_col=0).index)
    d['group'] = np.select([d.index.isin(missed), d.y == 1, d.y == 0, d.koi_disposition == 'CANDIDATE'],
                           ['missed giant', 'confirmed (caught)', 'false positive', 'candidate'], 'other')
    return d


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--cached', action='store_true', help='reuse data/raw/gaia_dr3_binarity.csv')
    args = ap.parse_args()
    for need in (V3_OOF, FAILURES, RUWE):
        if not need.exists():
            sys.exit(f'Needs {need.relative_to(ROOT)}.')
    if not (args.cached and BINARITY.exists()):
        fetch()
    d = table()
    has = d[d.ruwe.notna()]
    rates = {g: {'n': len(gg), **{f: round(float(gg[f].astype(float).mean()), 3) for f in [*FLAGS, 'any_companion_sign']}}
             for g, gg in has.groupby('group') if g != 'other'}
    lab = has[has.y.notna()]
    y = lab.y.to_numpy().astype(int)
    sg = np.clip(lab.sg.to_numpy(), 1e-6, 1 - 1e-6)
    logit = np.log(sg / (1 - sg))[:, None]
    extra = np.column_stack([lab[f].astype(float) for f in FLAGS] + [np.log(lab.ruwe.to_numpy())])
    rule = cv_gain(logit, np.hstack([logit, extra]), y)
    rule['auc_with_gaia_flags'] = rule.pop('auc_with_offsets')
    rule['earns_place_among_3b_features'] = bool(rule['gain_95ci'][0] > 0)
    summary = {'hard_region_kois': len(d), 'with_gaia_source': len(has),
               'flag_rates_by_group': rates, 'rule': rule,
               'missed_giants_with_a_sign': {str(k): str(v) for k, v in
                                             has[(has.group == 'missed giant') & has.any_companion_sign.astype(bool)]
                                             .kepler_name.items()}}
    OUT.mkdir(parents=True, exist_ok=True)
    d.to_csv(OUT / 'flags.csv', float_format='%.4g')
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
