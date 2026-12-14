"""The timing pilot (Colossus 3 program, after phase 2): do transit-timing variations smear the views of missed giants?

    .venv\\Scripts\\python scripts\\experiments\\timing_pilot.py

A pilot, descriptive only: nothing is trained and no model is scored (docs/plans/COLOSSUS_3.md, section 6).

**The question.** Star Gazer folds every transit at one fixed period. A planet tugged by a neighbour (Kepler-9 b and c,
Kepler-87 c) arrives early or late, so the folded transit blurs: shallower and wider, less like a planet. The giant
failure inventory (GIANT_FAILURES.md) named this as a lead. The pilot measures how often it happens, and how much
folding each transit at its own measured time sharpens the view.

**The sample (fixed by SEED).** The 40 confirmed giants Star Gazer misses (results/giant_failures/failures.csv) and,
as a control, 40 confirmed giants of 6 Earth radii or more it catches (out-of-fold score 0.5 or more). KOIs with fewer
than 3 transits cannot show a variation and are counted but not measured.

**The measurement.** Each star's long-cadence light curves (cached in data/interim/lc/, git-ignored), stitched and
detrended as Star Gazer's views are (kepler_cnn.views.prepare_lightcurve). Each transit's time is found by sliding a
box of the catalogue's depth and duration over a window of 2 durations either side (steps of 2 minutes, least
squares); a straight-line ephemeris is fitted to the measured times and the timing variation is what is left.

**The rule, fixed before the run.** A KOI's views are **smeared** when the scatter of its timing variations (robust,
1.4826 times the median absolute deviation) exceeds 10% of its transit duration. Reported: how many missed and caught
giants are smeared, and for the smeared ones, the folded depth within 0.4 durations of mid-transit before and after
folding at the measured times. Timing-corrected folding **earns a place in 3b** if smeared views are at least twice as
common among missed giants as among caught ones and the corrected depth is deeper for most of them.

Writes results/timing_pilot/ (git-ignored): timing.csv and summary.json. The report is docs/star-gazer/TIMING_PILOT.md.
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

OUT = ROOT / 'results' / 'timing_pilot'
LC_DIR = ROOT / 'data' / 'interim' / 'lc'
V3_OOF = ROOT / 'results' / 'v3' / 'cv_oof.npz'
FAILURES = ROOT / 'results' / 'giant_failures' / 'failures.csv'
SEED = 20261213
N_CONTROL = 40
GIANT = 6.0
SMEAR = 0.10        # timing scatter over duration
STEP = 2 / 1440     # days
IN_FRAC = 0.4


def sample() -> pd.DataFrame:
    cat = S.load_catalog().set_index('kepoi_name')
    v3 = np.load(V3_OOF, allow_pickle=False)
    d = pd.DataFrame({'y': v3['y'], 'sg': v3['p_hybrid']}, index=v3['names']).join(cat, how='left')
    missed = set(pd.read_csv(FAILURES, index_col=0).index)
    caught = d[(d.y == 1) & (d.koi_prad >= GIANT) & (d.sg >= 0.5) & ~d.index.isin(missed)].sort_index()
    rng = np.random.default_rng(SEED)
    control = caught.iloc[np.sort(rng.choice(len(caught), size=N_CONTROL, replace=False))]
    return pd.concat([d[d.index.isin(missed)].assign(group='missed giant'), control.assign(group='caught giant')])


def light_curve(kepid: int, transits: list[tuple[float, float, float]]):
    dest = LC_DIR / f'{int(kepid):09d}'
    if not dest.exists() or not any(dest.glob('*.fits')):
        dest.mkdir(parents=True, exist_ok=True)
        V.download_quarters(kepid, dest)
    return V.prepare_lightcurve(V.read_quarters(sorted(dest.glob('*.fits'))), transits)


def transit_times(t: np.ndarray, f: np.ndarray, period: float, t0: float, dur: float, depth: float):
    """(epoch, measured mid-time) per transit with enough coverage, by sliding a box over each window."""
    out = []
    for n in np.unique(np.round((t - t0) / period)):
        tc = t0 + n * period
        w = np.abs(t - tc) < 2 * dur
        if w.sum() < 8 or (np.abs(t[w] - tc) < dur / 2).sum() < 2:
            continue
        tw, fw = t[w], f[w]
        shifts = np.arange(-dur / 2, dur / 2 + STEP, STEP)
        cost = [np.sum((fw - (1 - depth * (np.abs(tw - tc - s) < dur / 2))) ** 2) for s in shifts]
        out.append((int(n), tc + shifts[int(np.argmin(cost))]))
    return out


def folded_depth(t: np.ndarray, f: np.ndarray, centres: np.ndarray, dur: float) -> float:
    """Mean depth within IN_FRAC durations of each transit's given centre."""
    near = np.abs(t[:, None] - centres[None, :]).min(axis=1) < IN_FRAC * dur
    return float(1 - np.median(f[near])) if near.any() else np.nan


def measure(d: pd.DataFrame) -> pd.DataFrame:
    warnings.filterwarnings('ignore')
    cat = S.load_catalog()
    rows = []
    for k, (name, koi) in enumerate(d.iterrows(), 1):
        row = {'kepoi_name': name}
        star = cat[cat.kepid == koi.kepid].dropna(subset=['koi_period', 'koi_time0bk', 'koi_duration'])
        transits = list(zip(star.koi_period, star.koi_time0bk, star.koi_duration, strict=True))
        try:
            lc = light_curve(int(koi.kepid), transits)
        except (OSError, ValueError, RuntimeError, KeyError) as exc:  # recorded, not fatal
            rows.append({**row, 'note': f'no light curve: {exc}'[:120]})
            continue
        if lc is None:
            rows.append({**row, 'note': 'no usable light curve'})
            continue
        t, f, _, _ = lc
        ok = np.isfinite(t) & np.isfinite(f)
        t, f = t[ok], f[ok]
        period, t0, dur = float(koi.koi_period), float(koi.koi_time0bk), float(koi.koi_duration) / 24
        times = transit_times(t, f, period, t0, dur, float(koi.koi_depth) * 1e-6)
        row['transits_measured'] = len(times)
        if len(times) < 3:
            rows.append({**row, 'note': 'fewer than 3 transits measured'})
            continue
        n, tm = np.array([e for e, _ in times], float), np.array([x for _, x in times])
        slope, icpt = np.polyfit(n, tm, 1)
        ttv = tm - (icpt + slope * n)
        scatter = 1.4826 * np.median(np.abs(ttv - np.median(ttv)))
        row.update({'duration_h': koi.koi_duration, 'ttv_scatter_min': scatter * 1440, 'ttv_max_min': np.abs(ttv).max() * 1440,
                    'scatter_over_duration': scatter / dur, 'smeared': bool(scatter > SMEAR * dur),
                    'depth_fixed_ppm': folded_depth(t, f, icpt + slope * n, dur) * 1e6,
                    'depth_corrected_ppm': folded_depth(t, f, tm, dur) * 1e6})
        rows.append(row)
        print(f'{k:3d}/{len(d)} {name}: {len(times)} transits, scatter {scatter * 1440:.1f} min', flush=True)
    return pd.DataFrame(rows).set_index('kepoi_name')


def main() -> None:
    for need in (V3_OOF, FAILURES):
        if not need.exists():
            sys.exit(f'Needs {need.relative_to(ROOT)} (unlock results/v3; run giant_failures.py).')
    d = sample()
    m = measure(d)
    x = d[['group', 'kepler_name', 'sg', 'koi_prad', 'koi_period', 'koi_num_transits']].join(m)
    OUT.mkdir(parents=True, exist_ok=True)
    x.to_csv(OUT / 'timing.csv', float_format='%.4g')
    summary: dict = {}
    for g, gg in x.groupby('group'):
        meas = gg[gg.smeared.notna()]
        sm = meas[meas.smeared.astype(bool)]
        summary[str(g)] = {'n': len(gg), 'measured': len(meas), 'smeared': len(sm),
                           'smeared_share': round(len(sm) / max(len(meas), 1), 3),
                           'smeared_deeper_when_corrected': int((sm.depth_corrected_ppm > sm.depth_fixed_ppm).sum()),
                           'smeared_kois': {str(k): str(v) for k, v in sm.kepler_name.items()}}
    a, b = summary['missed giant'], summary['caught giant']
    summary['rule'] = {'missed_share': a['smeared_share'], 'caught_share': b['smeared_share'],
                       'earns_place_in_3b': bool(a['smeared'] > 0 and a['smeared_share'] >= 2 * b['smeared_share']
                                                 and a['smeared_deeper_when_corrected'] > a['smeared'] / 2)}
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
