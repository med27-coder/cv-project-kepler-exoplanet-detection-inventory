"""More confirmed giants from TESS (Colossus 3 program, phase 7): how many, how well labelled, and what overlaps Kepler.

    .venv\\Scripts\\python scripts\\experiments\\tess_giants_audit.py

Descriptive only: nothing is trained or chosen (docs/plans/COLOSSUS_3.md, section 6).

**The data.** The TOI table from ExoFOP (build/exofop/toi.json, cached by scripts/knowledge/fetch_observations.py; run
it first) with the TESS Follow-up Observing Program's dispositions (TFOPWG: CP confirmed, KP known planet, FP false
positive, FA false alarm, PC and APC candidates), and NASA's planetary systems table (pscomppars, matched by TIC ID)
for how each planet's mass is known.

**Counted, for TOIs of 6 to 30 Earth radii** (the hard region, as for Kepler in phase 3):
- the TFOPWG dispositions: how many labelled giants TESS adds to Kepler's 183 confirmed and 652 false positives;
- label quality: planets whose mass is measured (pl_bmassprov Mass or Msini) to 3 sigma or better, against those
  confirmed without a mass (validated statistically);
- radius consistency: TOI radii come from the TESS pipelines on the TESS Input Catalog's stars, the same for every
  label. The ratio of the TOI radius to NASA's adopted radius is compared between planets and false positives
  (Kepler's table refined planets' stars but not false positives', phase 3);
- false-positive reasons, by keywords in ExoFOP's comments (eclipsing binary, nearby EB, centroid, secondary,
  odd-even, V-shape): descriptive, comments are free text;
- overlap with Kepler: TOIs within 2 arcseconds of a KOI star must sit on the same side of every split as that star;
- light curves: SPOC (2-minute targets) against QLP (full-frame images only), and the number of sectors.

**The rule, fixed before the run.** TESS giants are worth adding to 3b's training data if the planets with a mass
measured to 3 sigma (CP or KP, not on a KOI star) at least double Kepler's 183 confirmed hard-region giants, that is
183 or more, and the false positives are at least as many.

Writes results/tess_giants/ (git-ignored): summary.json and giants.csv. The report is
docs/star-gazer/TESS_GIANTS_AUDIT.md.
"""
from __future__ import annotations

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
from kepler_cnn import star_gazer as S

OUT = ROOT / 'results' / 'tess_giants'
TOI = ROOT / 'build' / 'exofop' / 'toi.json'
TAP = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync'
QUERY = ('select pl_name, tic_id, pl_rade, pl_bmassprov, pl_bmasse, pl_bmasseerr1, pl_bmasseerr2, disc_facility '
         'from pscomppars where tic_id is not null')
HARD = (6.0, 30.0)
KEPLER_CONFIRMED_GIANTS = 183
MATCH_ARCSEC = 2.0
FP_REASONS = {
    'eclipsing binary': r'\beb\b|eclipsing binary|\bsb[12]?\b',
    'nearby eclipsing binary': r'\bneb\b|nearby eb|nearby eclipsing',
    'centroid or off-target': r'centroid|off-target|off target',
    'secondary eclipse': r'secondary',
    'odd-even difference': r'odd.even',
    'V-shaped': r'v-shape|v shape',
}


def archive() -> pd.DataFrame:
    url = TAP + '?' + urllib.parse.urlencode({'query': QUERY, 'format': 'csv'})
    with urllib.request.urlopen(url, timeout=300) as r:
        ps = pd.read_csv(io.BytesIO(r.read()))
    ps['tic'] = ps.tic_id.str.replace('TIC', '', regex=False).str.strip().astype('int64')
    return ps


def nearest_koi(toi: pd.DataFrame) -> pd.Series:
    """Separation in arcseconds from each TOI to the nearest KOI star (nan beyond the Kepler field)."""
    cat = S.load_catalog().groupby('kepid')[['ra', 'dec']].first().dropna()
    kra, kdec = np.radians(cat.ra.to_numpy()), np.radians(cat.dec.to_numpy())
    out = np.full(len(toi), np.nan)
    near_field = toi.ra.between(275, 305) & toi.dec.between(35, 55)
    for i in np.flatnonzero(near_field.to_numpy()):
        ra, dec = np.radians(toi.ra.iat[i]), np.radians(toi.dec.iat[i])
        cosd = np.sin(dec) * np.sin(kdec) + np.cos(dec) * np.cos(kdec) * np.cos(kra - ra)
        out[i] = np.degrees(np.arccos(np.clip(cosd.max(), -1, 1))) * 3600
    return pd.Series(out, index=toi.index)


def main() -> None:
    if not TOI.exists():
        sys.exit('Needs build/exofop/toi.json: run scripts/knowledge/fetch_observations.py first.')
    raw = json.loads(TOI.read_text(encoding='utf-8'))
    t = pd.DataFrame(raw['rows'])
    t = t.rename(columns={'TIC ID': 'tic', 'TOI': 'toi', 'TFOPWG Disposition': 'disp', 'Planet Radius (R_Earth)': 'rade',
                          'RA': 'ra_s', 'Dec': 'dec_s', 'Source': 'source', 'Sectors': 'sectors', 'Comments': 'comments',
                          'TESS Mag': 'tmag', 'Period (days)': 'period'})
    for c in ('rade', 'tmag', 'period'):
        t[c] = pd.to_numeric(t[c], errors='coerce')
    t['tic'] = pd.to_numeric(t.tic, errors='coerce').astype('Int64')
    from astropy.coordinates import Angle
    t['ra'] = Angle(t.ra_s.tolist(), unit='hourangle').degree
    t['dec'] = Angle(t.dec_s.tolist(), unit='deg').degree
    t['disp'] = t.disp.fillna('').replace('', 'none')
    g = t[t.rade.between(*HARD)].copy()
    g['sep_koi_as'] = nearest_koi(g)
    g['on_koi_star'] = g.sep_koi_as < MATCH_ARCSEC
    ps = archive()
    g = g.merge(ps[['tic', 'pl_name', 'pl_rade', 'pl_bmassprov', 'pl_bmasse', 'pl_bmasseerr1', 'pl_bmasseerr2']],
                on='tic', how='left')
    # A star with several archive planets: keep the one closest in radius to the TOI.
    g['rad_diff'] = (g.pl_rade - g.rade).abs()
    g = g.sort_values('rad_diff').drop_duplicates('toi', keep='first').sort_values('toi')
    err = (g.pl_bmasseerr1.abs() + g.pl_bmasseerr2.abs()) / 2
    g['mass_3sigma'] = g.pl_bmassprov.isin(['Mass', 'Msini']) & (g.pl_bmasse / err >= 3)
    planets = g[g.disp.isin(['CP', 'KP'])]
    fps = g[g.disp == 'FP']
    free = planets[~planets.on_koi_star]
    text = fps.comments.fillna('').str.lower()
    summary = {
        'retrieved': raw.get('retrieved'), 'tois': len(t), 'giant_tois_6_to_30': len(g),
        'by_disposition': {str(k): int(v) for k, v in g.disp.value_counts().items()},
        'planets_cp_kp': len(planets), 'planets_matched_to_archive': int(planets.pl_name.notna().sum()),
        'planets_mass_3sigma': int(planets.mass_3sigma.sum()),
        'planets_mass_3sigma_not_on_koi_star': int(free.mass_3sigma.sum()),
        'planets_without_measured_mass': int((planets.pl_name.notna() & ~planets.mass_3sigma).sum()),
        'false_positives': len(fps),
        'false_positive_reasons_in_comments': {k: int(text.str.contains(p, regex=True).sum()) for k, p in FP_REASONS.items()},
        'false_positives_without_any_listed_reason': int((~np.any([text.str.contains(p, regex=True) for p in FP_REASONS.values()],
                                                                  axis=0)).sum()),
        'on_a_koi_star': {str(k): int(v) for k, v in g[g.on_koi_star].disp.value_counts().items()},
        'radius_ratio_toi_over_archive_median': round(float((planets.rade / planets.pl_rade).median()), 3),
        'light_curve_source': {str(k): int(v) for k, v in g.source.fillna('').str.lower().str.split('-').str[0].value_counts().head(6).items()},
        'median_tess_mag': {'planets': round(float(planets.tmag.median()), 2), 'false_positives': round(float(fps.tmag.median()), 2)},
        'median_sectors': round(float(g.sectors.fillna('').str.count(',').add(1).median()), 1),
    }
    summary['rule'] = {'needed_planets': KEPLER_CONFIRMED_GIANTS, 'planets': summary['planets_mass_3sigma_not_on_koi_star'],
                       'false_positives': len(fps),
                       'worth_adding': bool(summary['planets_mass_3sigma_not_on_koi_star'] >= KEPLER_CONFIRMED_GIANTS
                                            and len(fps) >= summary['planets_mass_3sigma_not_on_koi_star'])}
    OUT.mkdir(parents=True, exist_ok=True)
    keep = ['toi', 'tic', 'disp', 'rade', 'period', 'tmag', 'source', 'sectors', 'sep_koi_as', 'on_koi_star', 'pl_name',
            'pl_rade', 'pl_bmassprov', 'pl_bmasse', 'mass_3sigma']
    g[keep].to_csv(OUT / 'giants.csv', index=False, float_format='%.5g')
    (OUT / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
