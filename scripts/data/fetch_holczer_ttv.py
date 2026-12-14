"""Kepler transit times of the KOIs with significant timing variations (Holczer et al. 2016), for Colossus 3b.

    .venv\\Scripts\\python scripts\\data\\fetch_holczer_ttv.py

Holczer, Mazeh, Nachmani et al. 2016, ApJS 225, 9, "Transit Timing Observations from Kepler. IX." (VizieR
J/ApJS/225/9). Table 5 lists the 266 KOIs with significant timing variations; table 3 gives every transit's measured
offset from a linear ephemeris (O-C, minutes). Only table 3's rows for table 5's KOIs are kept.

Writes data/raw/holczer2016_ttv.csv (git-ignored): kepoi_name, n (transit number), t_bkjd (expected mid-transit,
Kepler time = BJD - 2454833), oc_days, e_oc_days and `usable` (finite, not flagged, not an outlier; registration
section 9). VizieR's main site has been unavailable this month, so its mirrors are tried in turn.
"""
from __future__ import annotations

import io
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'data' / 'raw' / 'holczer2016_ttv.csv'
MIRRORS = ('https://vizier.cds.unistra.fr', 'https://vizier.cfa.harvard.edu', 'https://vizier.iucaa.in')


def table(name: str) -> pd.DataFrame:
    query = urllib.parse.urlencode({'-source': f'J/ApJS/225/9/{name}', '-out.max': 'unlimited', '-out.all': ''})
    for host in MIRRORS:
        try:
            with urllib.request.urlopen(f'{host}/viz-bin/asu-tsv?{query}', timeout=600) as r:
                text = r.read().decode('utf-8', 'replace')
        except OSError:
            continue
        lines = [ln for ln in text.splitlines() if ln and not ln.startswith('#')]
        if len(lines) > 3 and '\t' in lines[0]:
            body = [lines[0]] + lines[3:]   # header, then skip the units and dashes lines
            return pd.read_csv(io.StringIO('\n'.join(body)), sep='\t', dtype=str).apply(lambda c: c.str.strip())
    sys.exit(f'Holczer table {name}: no VizieR mirror answered.')


def koi_name(koi: pd.Series) -> pd.Series:
    """'377.01' -> 'K00377.01', the KOI table's spelling."""
    number = koi.astype(float)
    return 'K' + (number // 1).astype(int).astype(str).str.zfill(5) + '.' + ((number % 1) * 100).round().astype(int).astype(str).str.zfill(2)


def main() -> None:
    sig = table('table5')
    times = table('table3')
    keep = set(sig.KOI)
    t = times[times.KOI.isin(keep)].copy()
    out = pd.DataFrame({
        'kepoi_name': koi_name(t.KOI), 'n': t.N.astype(int),
        't_bkjd': t.tn.astype(float) + 67.0,                     # BJD - 2454900 -> BJD - 2454833
        'oc_days': pd.to_numeric(t['O-C'], errors='coerce') / 1440,
        'e_oc_days': pd.to_numeric(t['e_O-C'], errors='coerce') / 1440,
    })
    flagged = t['f_O-C'].fillna('').ne('')
    outlier = pd.to_numeric(t.Out, errors='coerce').fillna(0).ne(0)
    out['usable'] = (out.oc_days.notna() & ~flagged.to_numpy() & ~outlier.to_numpy())
    OUT.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT, index=False, float_format='%.7g')
    print(f'{out.kepoi_name.nunique()} KOIs, {len(out)} transits, {int(out.usable.sum())} usable -> {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
