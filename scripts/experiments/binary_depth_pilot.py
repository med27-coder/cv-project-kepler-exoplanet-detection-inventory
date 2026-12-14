"""The binary-depth pilot (Colossus 3 program, after phase 4): would the detached non-KOI binaries look like giants?

    .venv\\Scripts\\python scripts\\experiments\\binary_depth_pilot.py

A pilot, descriptive only: nothing is trained (docs/plans/COLOSSUS_3.md, section 6).

**The question.** Phase 4 (BINARY_NEGATIVE_AUDIT.md) found Kepler eclipsing binaries that never became KOIs. As extra
negatives for Colossus they only help if their eclipses look like a giant planet's transit: a size of 6 to 30 Earth
radii on their star, and no obvious secondary eclipse (a binary with a clear secondary is easy for any model).

**The sample.** Every Villanova binary (Kirk et al. 2016, data/raw/villanova_kebc.csv) that is not on a KOI star and has
a measured morphology from 0 to under 0.5 (detached). Morphology -1 means not measured and is left out (phase 4's
"detached" count of 165 included them; the corrected count is in summary.json).

**The measurement.** Each star's long-cadence light curves (cached in data/interim/lc/, shared with timing_pilot.py),
stitched and detrended as Star Gazer's views are, with the eclipses masked. Folded at the catalogue period and epoch
(BJD - 2400000 in the catalogue; BKJD = that - 54833), in phase bins of 1/500 (medians): the primary depth (lowest
binned point), its width at half depth, and the deepest point more than 0.1 in phase from the primary (the secondary).
The equivalent size is sqrt(primary depth) times the star's Gaia radius (Berger et al. 2020; the KIC radius in the KOI
sense is not available for non-KOIs, so stars without a Gaia radius are counted but not sized). A secondary counts as
seen when it is deeper than 5 times the scatter of the out-of-eclipse bins.

**The rule, fixed before the run.** The binaries **earn a place in 3b** as extra negatives if at least 30 land at 6 to
30 Earth radii with no seen secondary (30 is about 5% of the 652 false positives in that region of V3's labelled set).

Writes results/binary_depths/ (git-ignored): depths.csv and summary.json. The report is
docs/star-gazer/BINARY_DEPTH_PILOT.md.
"""
from __future__ import annotations

import json
import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src'))
from kepler_cnn import star_gazer as S
from kepler_cnn import views as V

KEBC = ROOT / 'data' / 'raw' / 'villanova_kebc.csv'
BERGER = ROOT / 'data' / 'raw' / 'berger2020_gaia_kepler.csv'
OUT = ROOT / 'results' / 'binary_depths'
LC_DIR = ROOT / 'data' / 'interim' / 'lc'
EARTH_PER_SUN = 109.1
BINS = 500
HARD = (6.0, 30.0)
NEEDED = 30


def binaries() -> pd.DataFrame:
    eb = pd.read_csv(KEBC, comment='#', header=None, skiprows=8).iloc[:, :11]
    eb.columns = ['kepid', 'period', 'period_err', 'bjd0', 'bjd0_err', 'morph', 'glon', 'glat', 'kmag', 'teff', 'sc']
    eb = eb.dropna(subset=['kepid']).astype({'kepid': int})
    return eb[~eb.kepid.isin(set(S.load_catalog().kepid))]


def fold(t: np.ndarray, f: np.ndarray, period: float, t0: float) -> tuple[np.ndarray, np.ndarray]:
    ph = ((t - t0) / period + 0.5) % 1 - 0.5
    idx = np.clip(((ph + 0.5) * BINS).astype(int), 0, BINS - 1)
    med = np.full(BINS, np.nan)
    for b in np.unique(idx):
        med[b] = np.median(f[idx == b])
    return (np.arange(BINS) + 0.5) / BINS - 0.5, med


def measure(row: pd.Series) -> dict:
    period, t0 = float(row.period), float(row.bjd0) - 54833
    dest = LC_DIR / f'{int(row.kepid):09d}'
    if not dest.exists() or not any(dest.glob('*.fits')):
        dest.mkdir(parents=True, exist_ok=True)
        V.download_quarters(int(row.kepid), dest)
    guess_h = float(np.clip(24 * 0.1 * period ** (1 / 3), 1, 12))   # a mask wide enough for detrending
    lc = V.prepare_lightcurve(V.read_quarters(sorted(dest.glob('*.fits'))), [(period, t0, 2 * guess_h)])
    if lc is None:
        return {'note': 'no usable light curve'}
    t, f = lc[0], lc[1]
    ok = np.isfinite(t) & np.isfinite(f)
    x, m = fold(t[ok], f[ok], period, t0)
    if np.isnan(m).all():
        return {'note': 'empty fold'}
    near = np.abs(x) < 0.05
    if not np.isfinite(m[near]).any():
        return {'note': 'primary eclipse not covered'}
    base = np.nanmedian(m[np.abs(x) > 0.1])
    depth = base - np.nanmin(m[near])
    below = near & (m < base - depth / 2)
    width_h = below.sum() / BINS * period * 24
    far = np.abs(x) > 0.1
    secondary = base - np.nanmin(m[far])
    scatter = 1.4826 * np.nanmedian(np.abs(m[far] - base))
    return {'primary_depth': depth, 'width_h': width_h, 'secondary_depth': secondary,
            'secondary_seen': bool(secondary > 5 * scatter), 'out_of_eclipse_scatter': scatter}


def main() -> None:
    warnings.filterwarnings('ignore')
    eb = binaries()
    unknown = int((eb.morph < 0).sum())
    det = eb[(eb.morph >= 0) & (eb.morph < 0.5)].sort_values('kepid')
    gaia = pd.read_csv(BERGER).set_index('kepid')['gaia_srad']
    rows = []
    for k, (_, row) in enumerate(det.iterrows(), 1):
        try:
            r: dict = measure(row)
        except (OSError, ValueError, RuntimeError, KeyError) as exc:  # recorded, not fatal
            r = {'note': f'failed: {exc}'[:120]}
        r.update({'kepid': int(row.kepid), 'period': row.period, 'morph': row.morph})
        rows.append(r)
        status = r.get('note') or f'depth {r["primary_depth"]:.4f}'
        print(f'{k:3d}/{len(det)} KIC {int(row.kepid)}: {status}', flush=True)
    d = pd.DataFrame(rows).set_index('kepid').join(gaia)
    d['size_earth'] = np.sqrt(d.primary_depth.clip(lower=0)) * d.gaia_srad * EARTH_PER_SUN
    hard = d[d.size_earth.between(*HARD)]
    summary: dict = {
        'binaries_not_kois': len(eb), 'morphology_not_measured': unknown, 'detached_measured_morphology': len(det),
        'measured': int(d.primary_depth.notna().sum()), 'with_gaia_radius': int(d.size_earth.notna().sum()),
        'size_bands_earth_radii': {lab: int(v) for lab, v in pd.cut(d.size_earth, [0, 6, 30, 100, np.inf],
                                                                     labels=['under 6', '6 to 30', '30 to 100', 'over 100'])
                                   .value_counts().sort_index().items()},
        'in_6_to_30': len(hard), 'in_6_to_30_without_seen_secondary': int((~hard.secondary_seen.astype(bool)).sum()),
        'notes': {str(k): int(v) for k, v in d.note.value_counts().items()} if 'note' in d else {},
    }
    summary['earns_place_in_3b'] = summary['in_6_to_30_without_seen_secondary'] >= NEEDED
    OUT.mkdir(parents=True, exist_ok=True)
    d.to_csv(OUT / 'depths.csv', float_format='%.5g')
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
