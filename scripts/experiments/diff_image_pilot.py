"""The difference-image pilot (Colossus 3 program, phase 5): does where the dimming happens add anything?

    .venv\\Scripts\\python scripts\\experiments\\diff_image_pilot.py            # download (cached) and measure
    .venv\\Scripts\\python scripts\\experiments\\diff_image_pilot.py --analyse  # re-run the analysis only

A pilot, descriptive only: nothing here is trained for use and nothing is chosen from it on the test split
(docs/plans/COLOSSUS_3.md, section 6; the owner's answer of 12 December 2026: "a 200-KOI pilot only").

**The question.** A background eclipsing binary a few arcseconds from the target dims a different pixel than the
target's own. Kepler's pipeline already measured this (koi_dicco_msky, koi_dikco_msky), and Star Gazer already uses
those two numbers. So the pilot asks whether our own difference images, measured per quarter from the target pixel
files, add separation beyond what Star Gazer already has, in the hard region of giant sizes.

**The sample (200 KOIs, fixed by SEED before any image was measured).** All 40 confirmed giants Star Gazer misses
(results/giant_failures/failures.csv, phase 2), then from the hard region (6 to 30 Earth radii with Gaia radii, Berger
et al. 2020; the table's radius when Gaia has none) and labelled in V3's cross-validation: 80 other confirmed planets,
60 false positives without NASA's centroid flag (koi_fpflag_co) and 20 with it. The flagged ones are positive controls:
they show whether the method sees an offset where NASA saw one.

**The measurement (per quarter).** From each long-cadence target pixel file at MAST: cadences with QUALITY 0; for each
transit, the in-transit image (within 0.4 durations of mid-transit) and the out-of-transit image (1 to 2 durations away
on both sides), with every other KOI's transits on the star masked. Difference = out minus in, averaged over transits.
Its centroid (flux-weighted, 3 by 3 pixels around the brightest difference pixel) is converted to the sky with the
file's WCS and compared with (a) the out-of-transit centroid and (b) the KIC position. A quarter counts when the
difference's brightest pixel is at least 5 times its noise. Offsets are averaged over usable quarters on the sky (the
star turns between seasons), and their significance is the offset over its standard error with a 0.1 arcsecond floor
(as Bryson et al. 2013 do). This is simpler than the pipeline's PRF fit: a weak result may be the method's fault.

**The rule, fixed before the run.** Within the sample, leaving out the centroid-flagged false positives (their labels
came partly from this very test, so they would make any centroid measure look good), a logistic regression on Star
Gazer's out-of-fold score alone is compared with one that also has our two offset significances: 5-fold stratified
cross-validation repeated 50 times, the gain in AUC, and a 2,000-draw bootstrap over KOIs. The difference image
**earns a 3b registration** only if the 95% interval of the gain lies above zero. The same comparison with NASA's two
offsets in place of ours is reported as a reference (Star Gazer already has them, so a gain near zero is expected).
Also reported: agreement with NASA's offsets, each measure's AUC, and how many missed giants look on target.

Pixel files are cached in data/interim/tpf/ (git-ignored, about 5 GB; safe to delete after). Writes
results/diff_image_pilot/ (git-ignored): measurements.csv, summary.json and images/<KOI>.npz (the summed out-of-transit
and difference images of each usable quarter, for a person to look at). The report is
docs/star-gazer/DIFF_IMAGE_PILOT.md.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src'))
from kepler_cnn import star_gazer as S
from kepler_cnn.views import QUARTER_STAMPS

OUT = ROOT / 'results' / 'diff_image_pilot'
TPF_DIR = ROOT / 'data' / 'interim' / 'tpf'
V3_OOF = ROOT / 'results' / 'v3' / 'cv_oof.npz'
FAILURES = ROOT / 'results' / 'giant_failures' / 'failures.csv'
BERGER = ROOT / 'data' / 'raw' / 'berger2020_gaia_kepler.csv'
TPF_URL = 'https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:KEPLER/url/missions/kepler/target_pixel_files/'
SEED = 20261213
SAMPLE = {'confirmed': 80, 'fp_unflagged': 60, 'fp_centroid_flagged': 20}
HARD = (6.0, 30.0)
IN_FRAC, OOT_LO, OOT_HI = 0.4, 1.0, 2.0   # in durations from mid-transit
MIN_SNR = 5.0
FLOOR_AS = 0.1
REPEATS, BOOT = 50, 2000
MEASURED = ['quarters_with_transits', 'usable_quarters', 'off_oot_as', 'sig_oot', 'off_kic_as', 'sig_kic']


# ---------------------------------------------------------------------------
# Sample
# ---------------------------------------------------------------------------
def sample() -> pd.DataFrame:
    cat = S.load_catalog().set_index('kepoi_name')
    v3 = np.load(V3_OOF, allow_pickle=False)
    d = pd.DataFrame({'y': v3['y'], 'sg': v3['p_hybrid']}, index=v3['names']).join(cat, how='left')
    gaia = pd.read_csv(BERGER).set_index('kepid')[['gaia_srad']]
    d = d.join(gaia, on='kepid')
    d['gaia_prad'] = (d.koi_prad * d.gaia_srad / d.koi_srad).fillna(d.koi_prad)
    missed = set(pd.read_csv(FAILURES, index_col=0).index)
    rng = np.random.default_rng(SEED)
    hard = d[d.gaia_prad.between(*HARD) & ~d.index.isin(missed)]
    groups = {
        'missed giant': d[d.index.isin(missed)],
        'confirmed': hard[hard.y == 1],
        'fp_unflagged': hard[(hard.y == 0) & (hard.koi_fpflag_co != 1)],
        'fp_centroid_flagged': hard[(hard.y == 0) & (hard.koi_fpflag_co == 1)],
    }
    parts = []
    for name, g in groups.items():
        g = g.sort_index()
        n = len(g) if name == 'missed giant' else SAMPLE[name]
        pick = g.iloc[np.sort(rng.choice(len(g), size=min(n, len(g)), replace=False))]
        parts.append(pick.assign(group=name))
    return pd.concat(parts)


# ---------------------------------------------------------------------------
# Download
# ---------------------------------------------------------------------------
def download(kepid: int, attempts: int = 4) -> list[Path]:
    """Every long-cadence target pixel file of a star (cached); quarters it was not observed in return 404."""
    import requests
    kic = f'{int(kepid):09d}'
    dest = TPF_DIR / kic
    dest.mkdir(parents=True, exist_ok=True)
    session = requests.Session()

    def fetch(stamp: str) -> Path | None:
        name = f'kplr{kic}-{stamp}_lpd-targ.fits.gz'
        path, missing = dest / name, dest / (name + '.404')
        if path.exists():
            return path
        if missing.exists():
            return None
        for attempt in range(attempts):
            try:
                r = session.get(f'{TPF_URL}{kic[:4]}/{kic}/{name}', timeout=180)
                if r.status_code == 404:
                    missing.touch()
                    return None
                if r.ok and r.content[:2] == b'\x1f\x8b':
                    path.write_bytes(r.content)
                    return path
            except requests.RequestException:
                pass
            time.sleep(2 ** attempt * 2)
        raise RuntimeError(f'{name}: unavailable after {attempts} attempts')

    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        return [p for p in ex.map(fetch, QUARTER_STAMPS) if p is not None]


# ---------------------------------------------------------------------------
# Measurement
# ---------------------------------------------------------------------------
def phase(t: np.ndarray, period: float, t0: float) -> np.ndarray:
    return (t - t0 + period / 2) % period - period / 2


def centroid(img: np.ndarray, row: int, col: int) -> tuple[float, float] | None:
    r0, r1 = max(row - 1, 0), min(row + 2, img.shape[0])
    c0, c1 = max(col - 1, 0), min(col + 2, img.shape[1])
    w = np.clip(img[r0:r1, c0:c1], 0, None)
    if w.sum() <= 0:
        return None
    rr, cc = np.mgrid[r0:r1, c0:c1]
    return float((rr * w).sum() / w.sum()), float((cc * w).sum() / w.sum())


def sky_offset(wcs, a: tuple[float, float], ra: float, dec: float) -> np.ndarray:
    """Pixel (row, col) -> (east, north) offset in arcseconds from (ra, dec)."""
    ra_a, dec_a = wcs.pixel_to_world_values(a[1], a[0])
    return np.array([(ra_a - ra) * np.cos(np.radians(dec)), dec_a - dec]) * 3600.0


def measure_quarter(path: Path, koi: pd.Series, others: pd.DataFrame) -> dict | None:
    from astropy.io import fits
    from astropy.wcs import WCS
    with fits.open(path) as h:
        quarter = int(h[0].header['QUARTER'])
        ra0, dec0 = float(h[0].header['RA_OBJ']), float(h[0].header['DEC_OBJ'])
        t, flux, q = h[1].data['TIME'], h[1].data['FLUX'].astype(float), h[1].data['QUALITY']
        wcs = WCS(h[2].header)
    ok = (q == 0) & np.isfinite(t)
    t, flux = t[ok], np.nan_to_num(flux[ok])
    for _, o in others.iterrows():   # mask the star's other KOIs
        keep = np.abs(phase(t, o.koi_period, o.koi_time0bk)) > o.koi_duration / 24
        t, flux = t[keep], flux[keep]
    dur = koi.koi_duration / 24
    ph = phase(t, koi.koi_period, koi.koi_time0bk)
    event = np.round((t - koi.koi_time0bk) / koi.koi_period)
    inside, outside = np.abs(ph) < IN_FRAC * dur, (np.abs(ph) > OOT_LO * dur) & (np.abs(ph) < OOT_HI * dur)
    diffs, oots, resid = [], [], []
    for e in np.unique(event[inside]):
        i, o = inside & (event == e), outside & (event == e)
        if i.sum() < 2 or o.sum() < 4:
            continue
        base = np.median(flux[o], axis=0)
        diffs.append(base - flux[i].mean(axis=0))
        oots.append(base)
        resid.append(flux[o] - base)
    if not diffs:
        return None
    n_in = sum(int((inside & (event == e)).sum()) for e in np.unique(event[inside]))
    diff, oot = np.mean(diffs, axis=0), np.mean(oots, axis=0)
    noise = np.std(np.concatenate(resid), axis=0) / np.sqrt(n_in)   # per-cadence scatter over the in-transit count
    noise = np.where(noise > 0, noise, np.inf)
    pr, pc = np.unravel_index(np.argmax(diff), diff.shape)
    snr = float(diff[pr, pc] / noise[pr, pc])
    x0, y0 = wcs.world_to_pixel_values(ra0, dec0)
    tr, tc = int(np.clip(round(float(y0)), 0, oot.shape[0] - 1)), int(np.clip(round(float(x0)), 0, oot.shape[1] - 1))
    win = oot[max(tr - 1, 0):tr + 2, max(tc - 1, 0):tc + 2]
    wr, wc = np.unravel_index(np.argmax(win), win.shape)
    c_diff = centroid(diff, int(pr), int(pc))
    c_oot = centroid(oot, max(tr - 1, 0) + int(wr), max(tc - 1, 0) + int(wc))
    if c_diff is None or c_oot is None:
        return None
    ra_o, dec_o = wcs.pixel_to_world_values(c_oot[1], c_oot[0])
    return {'quarter': quarter, 'n_transits': len(diffs), 'snr': snr,
            'off_oot': sky_offset(wcs, c_diff, float(ra_o), float(dec_o)), 'off_kic': sky_offset(wcs, c_diff, ra0, dec0),
            'diff': diff.astype(np.float32), 'oot': oot.astype(np.float32)}


def combine(offsets: list[np.ndarray]) -> tuple[float, float]:
    """Mean sky offset over quarters (arcsec) and its significance (standard error with a floor)."""
    a = np.array(offsets)
    mean = a.mean(axis=0)
    sem = a.std(axis=0, ddof=1) / np.sqrt(len(a)) if len(a) > 1 else np.full(2, np.inf)
    sigma = np.sqrt(sem ** 2 + FLOOR_AS ** 2)
    return float(np.hypot(*mean)), float(np.hypot(*(mean / sigma)))


def measure(d: pd.DataFrame) -> pd.DataFrame:
    cat = S.load_catalog()
    (OUT / 'images').mkdir(parents=True, exist_ok=True)
    rows = []
    for k, (name, koi) in enumerate(d.iterrows(), 1):
        others = cat[(cat.kepid == koi.kepid) & (cat.kepoi_name != name)].dropna(subset=['koi_period', 'koi_time0bk'])
        quarters = []
        for path in download(int(koi.kepid)):
            try:
                m = measure_quarter(path, koi, others)
            except (OSError, ValueError, KeyError) as exc:
                print(f'  {name} {path.name}: {exc}')
                continue
            if m is not None:
                quarters.append(m)
        good = [m for m in quarters if m['snr'] >= MIN_SNR]
        row = {'kepoi_name': name, 'quarters_with_transits': len(quarters), 'usable_quarters': len(good)}
        if len(good) >= 2:
            row['off_oot_as'], row['sig_oot'] = combine([m['off_oot'] for m in good])
            row['off_kic_as'], row['sig_kic'] = combine([m['off_kic'] for m in good])
            images = {f'{kind}_q{m["quarter"]}': m[kind] for m in good for kind in ('diff', 'oot')}
            np.savez_compressed(OUT / 'images' / f'{name}.npz', **images)
        rows.append(row)
        print(f'{k:3d}/{len(d)} {name}: {len(good)} of {len(quarters)} quarters usable', flush=True)
    return pd.DataFrame(rows).set_index('kepoi_name')


# ---------------------------------------------------------------------------
# Analysis
# ---------------------------------------------------------------------------
def cv_gain(X0: np.ndarray, X1: np.ndarray, y: np.ndarray) -> dict:
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import roc_auc_score
    from sklearn.model_selection import StratifiedKFold
    p0, p1 = np.zeros((REPEATS, len(y))), np.zeros((REPEATS, len(y)))
    for r in range(REPEATS):
        for tr, te in StratifiedKFold(5, shuffle=True, random_state=r).split(X0, y):
            for X, p in ((X0, p0), (X1, p1)):
                p[r, te] = LogisticRegression(max_iter=1000).fit(X[tr], y[tr]).predict_proba(X[te])[:, 1]
    p0, p1 = p0.mean(axis=0), p1.mean(axis=0)
    rng = np.random.default_rng(SEED)
    boot = []
    for _ in range(BOOT):
        i = rng.integers(0, len(y), len(y))
        if 0 < y[i].sum() < len(i):
            boot.append(roc_auc_score(y[i], p1[i]) - roc_auc_score(y[i], p0[i]))
    lo, hi = np.percentile(boot, [2.5, 97.5])
    return {'auc_star_gazer_only': round(float(roc_auc_score(y, p0)), 4), 'auc_with_offsets': round(float(roc_auc_score(y, p1)), 4),
            'gain': round(float(roc_auc_score(y, p1) - roc_auc_score(y, p0)), 4),
            'gain_95ci': [round(float(lo), 4), round(float(hi), 4)], 'n': len(y), 'n_planets': int(y.sum())}


def analyse(d: pd.DataFrame, m: pd.DataFrame) -> dict:
    from scipy.stats import spearmanr
    from sklearn.metrics import roc_auc_score
    x = d.join(m, how='left')
    ok = x.sig_kic.notna()
    out: dict = {'sample': x.group.value_counts().to_dict(), 'measured': x[ok].group.value_counts().to_dict(),
                 'not_measured_reasons': {'no transit in any pixel file': int((x.quarters_with_transits == 0).sum()),
                                          'fewer than 2 quarters above the noise rule': int(((x.quarters_with_transits > 0) & ~ok).sum())}}
    v = x[ok & x.koi_dicco_msky.notna()]
    out['agreement_with_nasa'] = {
        'spearman_off_oot_vs_dicco': round(float(spearmanr(v.off_oot_as, v.koi_dicco_msky).statistic), 3),
        'spearman_off_kic_vs_dikco': round(float(spearmanr(v.off_kic_as, v.koi_dikco_msky).statistic), 3), 'n': len(v)}
    auc = {}
    for label, sub in (('all measured', x[ok]), ('without centroid-flagged false positives', x[ok & (x.koi_fpflag_co != 1)])):
        s = sub.dropna(subset=['koi_dicco_msky', 'koi_dikco_msky'])
        auc[label] = {k: round(float(roc_auc_score(s.y, -s[c])), 3) for k, c in
                      (('our sig_oot', 'sig_oot'), ('our sig_kic', 'sig_kic'), ('NASA dicco_msky', 'koi_dicco_msky'),
                       ('NASA dikco_msky', 'koi_dikco_msky'))}
        auc[label]['Star Gazer score'] = round(float(roc_auc_score(s.y, s.sg)), 3)
        auc[label]['n'] = len(s)
    out['auc_planet_vs_false_positive'] = auc
    s = x[ok & (x.koi_fpflag_co != 1)].dropna(subset=['koi_dicco_msky', 'koi_dikco_msky'])
    y = s.y.to_numpy().astype(int)
    logit = np.log(np.clip(s.sg, 1e-6, 1 - 1e-6) / (1 - np.clip(s.sg, 1e-6, 1 - 1e-6))).to_numpy()[:, None]
    ours = np.log1p(s[['sig_oot', 'sig_kic']].to_numpy())
    nasa = np.log1p(s[['koi_dicco_msky', 'koi_dikco_msky']].to_numpy())
    out['rule'] = cv_gain(logit, np.hstack([logit, ours]), y)
    out['rule']['earns_registration'] = bool(out['rule']['gain_95ci'][0] > 0)
    out['reference_nasa_offsets'] = cv_gain(logit, np.hstack([logit, nasa]), y)
    on = x[ok]
    out['on_target'] = {g: {'n': len(gg), 'offset_significance_over_3': int((gg.sig_kic > 3).sum()),
                            'median_offset_kic_as': round(float(gg.off_kic_as.median()), 2)}
                        for g, gg in on.groupby('group')}
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--analyse', action='store_true', help='reuse measurements.csv')
    args = ap.parse_args()
    for need in (V3_OOF, FAILURES):
        if not need.exists():
            sys.exit(f'Needs {need.relative_to(ROOT)} (unlock results/v3; run giant_failures.py).')
    d = sample()
    OUT.mkdir(parents=True, exist_ok=True)
    if args.analyse:
        m = pd.read_csv(OUT / 'measurements.csv', index_col=0)[MEASURED]
    else:
        m = measure(d)
        m.to_csv(OUT / 'measurements.csv', float_format='%.4g')
    summary = analyse(d, m)
    keep = ['group', 'kepler_name', 'y', 'sg', 'gaia_prad', 'koi_fpflag_co', 'koi_dicco_msky', 'koi_dikco_msky']
    d[keep].join(m).to_csv(OUT / 'measurements.csv', float_format='%.4g')
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
