"""Timing-corrected views for Colossus 3b (registration: docs/star-gazer/COLOSSUS_3B_PREREGISTRATION.md, section 3.2).

    .venv\\Scripts\\python scripts\\pipeline\\build_timed_views.py

For each KOI in Holczer et al. 2016's list of significant timing variations (data/raw/holczer2016_ttv.csv, from
scripts/data/fetch_holczer_ttv.py), the star's light curves are prepared exactly as for the usual views (every KOI on
the star masked at its fixed ephemeris), then the KOI is folded at its transits' measured mid-times
(`views.views_for_lightcurve(..., timings=...)`). Transits without a usable measurement keep the fixed ephemeris.

Light curves are cached in data/interim/lc/ (shared with the pilots); views are written to data/interim/views_timed/
(git-ignored), one file per KOI, in the same format as data/interim/views/.
"""
from __future__ import annotations

import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src'))
from kepler_cnn import star_gazer as S
from kepler_cnn import views as V

TTV = ROOT / 'data' / 'raw' / 'holczer2016_ttv.csv'
LC_DIR = ROOT / 'data' / 'interim' / 'lc'
OUT = ROOT / 'data' / 'interim' / 'views_timed'


def measured_times() -> dict[str, np.ndarray]:
    d = pd.read_csv(TTV)
    d = d[d.usable]
    return {k: (g.t_bkjd + g.oc_days).to_numpy() for k, g in d.groupby('kepoi_name')}


def main() -> None:
    warnings.filterwarnings('ignore')
    if not TTV.exists():
        sys.exit('Needs data/raw/holczer2016_ttv.csv: run scripts/data/fetch_holczer_ttv.py first.')
    timings = measured_times()
    cat = S.load_catalog()
    targets = cat[cat.kepoi_name.isin(timings)]
    OUT.mkdir(parents=True, exist_ok=True)
    done = skipped = failed = 0
    for k, (kepid, g) in enumerate(targets.groupby('kepid'), 1):
        star = cat[cat.kepid == kepid].dropna(subset=['koi_period', 'koi_time0bk', 'koi_duration'])
        transits = [(float(r.koi_period), float(r.koi_time0bk), float(r.koi_duration)) for r in star.itertuples()]
        kois = [(r.kepoi_name, r.koi_period, r.koi_time0bk, r.koi_duration) for r in g.itertuples()]
        if all((OUT / f'{n}.npz').exists() for n, *_ in kois):
            done += len(kois)
            continue
        dest = LC_DIR / f'{int(kepid):09d}'
        try:
            if not dest.exists() or not any(dest.glob('*.fits')):
                dest.mkdir(parents=True, exist_ok=True)
                V.download_quarters(int(kepid), dest)
            lc = V.prepare_lightcurve(V.read_quarters(sorted(dest.glob('*.fits'))), transits)
        except (OSError, ValueError, RuntimeError) as exc:
            print(f'  KIC {kepid}: failed ({exc})'[:160], flush=True)
            failed += len(kois)
            continue
        if lc is None:
            failed += len(kois)
            continue
        out, skip = V.views_for_lightcurve(lc, kois, timings=timings)
        for name, v in out.items():
            np.savez(OUT / f'{name}.npz', version=V.VIEW_VERSION, **v)
        done, skipped = done + len(out), skipped + len(skip)
        print(f'{k:3d}/{targets.kepid.nunique()} KIC {kepid}: {len(out)} timed views, {len(skip)} skipped', flush=True)
    print(f'done: {done} KOIs with timed views, {skipped} skipped, {failed} failed -> {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
