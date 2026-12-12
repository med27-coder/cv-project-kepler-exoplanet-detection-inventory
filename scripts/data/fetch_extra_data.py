"""Download extra public datasets for later Star Gazer experiments (roadmap Phase 7).

    .venv\\Scripts\\python scripts\\data\\fetch_extra_data.py            # all sources below
    .venv\\Scripts\\python scripts\\data\\fetch_extra_data.py gaia_stars

gaia_stars: Berger et al. 2020 (AJ 159, 280), stellar properties of ~186,000 Kepler stars
            derived with Gaia DR2 parallaxes: radius, mass, Teff, logg, [Fe/H], density,
            luminosity, age, distance. More accurate than the KOI table's stellar columns.
            VizieR J/AJ/159/280/table2, saved as data/raw/berger2020_gaia_kepler.csv (~15 MB).

Files are only downloaded; nothing is used for training until an experiment opts in.
Already-downloaded files are skipped unless --refresh.
"""

import argparse
import io
import time
import urllib.request

import pandas as pd

from kepler_cnn import config as C

GAIA_COLUMNS = ['KIC', 'Mass', 'Teff', 'logg', '[Fe/H]', 'Rad', 'rho', 'Lum', 'Age', 'Dist']
SOURCES = {
    'gaia_stars': (C.RAW_DIR / 'berger2020_gaia_kepler.csv',
                   'https://vizier.cds.unistra.fr/viz-bin/asu-tsv?-source=J/AJ/159/280/table2'
                   '&-out.max=unlimited&-out=' + ','.join(GAIA_COLUMNS)),
}


def read_vizier_tsv(text):
    """Parse VizieR asu-tsv output: '#' comments, then a header, a units line and a dashes line."""
    lines = [ln for ln in text.splitlines() if ln.strip() and not ln.startswith('#')]
    body = '\n'.join([lines[0]] + lines[3:])
    table = pd.read_csv(io.StringIO(body), sep='\t', skipinitialspace=True)
    table.columns = [c.strip() for c in table.columns]
    return table


# VizieR's mirrors serve the same catalogues; the main address timed out on 3 November 2026 and answered 404 on
# 4 December, failing both monthly refreshes, so each mirror is tried twice, a minute apart. (The catalogue never
# changes: the refresh workflow also caches the file, so it is downloaded only once.)
VIZIER_MIRRORS = ('https://vizier.cds.unistra.fr/', 'https://vizier.cfa.harvard.edu/')
ATTEMPTS, PAUSE = 2, 60


def fetch_gaia_stars(url):
    errors = []
    for attempt, mirror in [(a, m) for a in range(ATTEMPTS) for m in VIZIER_MIRRORS]:
        if attempt and mirror == VIZIER_MIRRORS[0]:
            time.sleep(PAUSE)
        try:
            with urllib.request.urlopen(url.replace(VIZIER_MIRRORS[0], mirror, 1), timeout=300) as r:
                text = r.read().decode('utf-8')
            break
        except OSError as e:   # HTTPError and URLError included
            errors.append(f'{mirror}: {e}')
    else:
        raise SystemExit('Gaia stars: every VizieR mirror failed: ' + '; '.join(errors))
    table = read_vizier_tsv(text)
    table = table.rename(columns={'KIC': 'kepid', 'Mass': 'gaia_smass', 'Teff': 'gaia_steff',
                                  'logg': 'gaia_slogg', '[Fe/H]': 'gaia_smet', 'Rad': 'gaia_srad',
                                  'rho': 'gaia_log_srho', 'Lum': 'gaia_log_lum', 'Age': 'gaia_age',
                                  'Dist': 'gaia_dist_pc'})
    return table.apply(pd.to_numeric, errors='coerce').dropna(subset=['kepid']).astype({'kepid': int})


FETCHERS = {'gaia_stars': fetch_gaia_stars}


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('sources', nargs='*', metavar='source',
                        help=f'any of {", ".join(SOURCES)} (default: all)')
    parser.add_argument('--refresh', action='store_true', help='download again even if the file exists')
    args = parser.parse_args()
    unknown = set(args.sources) - set(SOURCES)
    if unknown:
        parser.error(f'unknown source(s): {", ".join(sorted(unknown))}; choose from {", ".join(SOURCES)}')
    for name in args.sources or SOURCES:
        path, url = SOURCES[name]
        if path.exists() and not args.refresh:
            print(f'{name}: {C.rel(path)} already there (use --refresh to download again)')
            continue
        print(f'{name}: downloading...', flush=True)
        table = FETCHERS[name](url)
        path.parent.mkdir(parents=True, exist_ok=True)
        table.to_csv(path, index=False)
        print(f'{name}: saved {C.rel(path)} ({len(table):,} rows, {path.stat().st_size / 1e6:.1f} MB)')


if __name__ == '__main__':
    main()
