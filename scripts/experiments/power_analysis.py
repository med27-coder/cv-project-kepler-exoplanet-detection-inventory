"""Power analyses for the registered and planned model studies (docs/star-gazer/MODELS.md, statistical standard).

    .venv\\Scripts\\python scripts\\experiments\\power_analysis.py              # all three, written to results/power/
    .venv\\Scripts\\python scripts\\experiments\\power_analysis.py colossus3a   # or kestrel, nomad

colossus3a  How likely the registered endpoints are to pass if a true effect of a given size exists, simulated on
            the real giant set (its stars, its 184 planets) with Star Gazer 3's out-of-fold calls and the discordance
            Colossus 2 showed (results/v3/cv_oof.npz, results/v4/cv_oof_colossus2.npz: local, git-ignored). Each
            simulation applies the registered rule (lower end of a star-clustered 95% interval) to a simulated
            challenger; power is the share of simulations that pass, with a Wilson interval.
kestrel     Descriptive: Star Gazer 3's out-of-fold recall on confirmed planets by radius bin and by the groups where
            its misses concentrate, with Wilson intervals, and the smallest drop in recall each group's size could
            detect (80% power, two-sided 5%) against the rest. No hypothesis test: the audit estimates, it does not
            decide.
nomad       No data yet: for a range of sample sizes, the smallest difference in AUC and in recall a study could
            detect, so the feasibility study can compare the counts it finds with what a test would need.

Nothing here trains a model or reads a test fold that a registered study will use: the giant set is Colossus 2's
(seed 42 folds, already reported), never Colossus 3a's seed 2027 folds.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'results' / 'power'
V3_OOF = ROOT / 'results' / 'v3' / 'cv_oof.npz'
C2_OOF = ROOT / 'results' / 'v4' / 'cv_oof_colossus2.npz'
Z95, Z80 = 1.959963984540054, 0.8416212335729143
SIMS = 1000
SEED = 2027


# ---------------------------------------------------------------------------------------------------- statistics
def wilson(k: int, n: int, z: float = Z95) -> tuple[float, float]:
    """Wilson score interval for a proportion k / n."""
    if n == 0:
        return (math.nan, math.nan)
    p = k / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return (centre - half, centre + half)


def holm(pvalues: list[float], alpha: float = 0.05) -> list[bool]:
    """Holm-Bonferroni: which hypotheses are rejected, familywise error at most alpha."""
    order = np.argsort(pvalues)
    reject = [False] * len(pvalues)
    for rank, i in enumerate(order):
        if pvalues[i] > alpha / (len(pvalues) - rank):
            break
        reject[i] = True
    return reject


def norm_cdf(x: float) -> float:
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def power_two_proportions(p1: float, n1: int, p2: float, n2: int) -> float:
    """Power of a two-sided 5% test that two independent proportions differ (normal approximation)."""
    se = math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2)
    return norm_cdf(abs(p1 - p2) / se - Z95) if se > 0 else math.nan


def mde_two_proportions(p_rest: float, n_group: int, n_rest: int, power: float = 0.8) -> float:
    """Smallest drop d (p_rest -> p_rest - d) a group of n_group could show against n_rest, at the given power."""
    lo, hi = 0.0, p_rest
    for _ in range(60):
        mid = (lo + hi) / 2
        if power_two_proportions(p_rest - mid, n_group, p_rest, n_rest) < power:
            lo = mid
        else:
            hi = mid
    return hi


def cluster_mean_ci_lower(values: np.ndarray, clusters: np.ndarray) -> float:
    """Lower end of a 95% interval for the mean of `values`, clustered by `clusters` (the stars): the sandwich
    estimator, the analytic counterpart of the registered bootstrap over stars."""
    n = len(values)
    mean = values.mean()
    _, inv = np.unique(clusters, return_inverse=True)
    sums = np.bincount(inv, weights=values - mean)
    se = math.sqrt(float(np.sum(sums ** 2))) / n
    return mean - Z95 * se


# ---------------------------------------------------------------------------------------------------- colossus 3a
def simulate_giant_power(v3_found: np.ndarray, stars: np.ndarray, effect: float, lose: float, sims: int = SIMS,
                         seed: int = SEED) -> dict:
    """Primary endpoint 1 under a true effect: a challenger keeps each planet Star Gazer finds except a share `lose`
    (the discordance Colossus 2 showed) and finds enough of Star Gazer's misses that its recall is higher by
    `effect` on average. Pass = the star-clustered lower 95% bound of the recall difference is above 0."""
    rng = np.random.default_rng(seed)
    found = v3_found.astype(float)
    r3 = found.mean()
    gain_needed = effect + r3 * lose                      # recall points the challenger must win back from misses
    q = min(1.0, gain_needed / (1 - r3)) if r3 < 1 else 0.0
    passes = 0
    for _ in range(sims):
        u = rng.random(len(found))
        challenger = np.where(found == 1, u >= lose, u < q).astype(float)
        passes += cluster_mean_ci_lower(challenger - found, stars) > 0
    lo, hi = wilson(passes, sims)
    return {'effect_points': round(100 * effect, 1), 'power': passes / sims, 'power_ci95': [lo, hi],
            'feasible': bool(gain_needed <= 1 - r3)}


def simulate_noninferiority_power(n: int, stars: np.ndarray, discordant: float, true_diff: float,
                                  margin: float = 0.002, sims: int = SIMS, seed: int = SEED) -> dict:
    """Primary endpoint 2 under a true accuracy difference: each KOI is discordant (one system right, the other
    wrong) with probability `discordant`; pass = the clustered lower 95% bound is above -margin."""
    rng = np.random.default_rng(seed + 1)
    p_better = 0.5 + true_diff / (2 * discordant) if discordant else 0.5
    passes = 0
    for _ in range(sims):
        disc = rng.random(n) < discordant
        sign = np.where(rng.random(n) < p_better, 1.0, -1.0)
        passes += cluster_mean_ci_lower(np.where(disc, sign, 0.0), stars) > -margin
    lo, hi = wilson(passes, sims)
    return {'true_difference_points': round(100 * true_diff, 2), 'power': passes / sims, 'power_ci95': [lo, hi]}


def star_of(names: np.ndarray) -> np.ndarray:
    """A KOI's star: its KOI number without the planet suffix (K00001.01 -> K00001), one star per KOI number."""
    return np.array([str(n).split('.')[0] for n in names])


def colossus3a() -> dict:
    if not (V3_OOF.exists() and C2_OOF.exists()):
        sys.exit('colossus3a needs the local out-of-fold predictions (results/v3/cv_oof.npz, results/v4/'
                 'cv_oof_colossus2.npz): unlock them with scripts/tools/secure_artifacts.py.')
    sys.path.insert(0, str(ROOT / 'src'))
    from kepler_cnn import giants as G

    v3, c2 = np.load(V3_OOF, allow_pickle=False), np.load(C2_OOF, allow_pickle=False)
    assert list(v3['names']) == list(c2['names'])
    y, p3, prad, stars = v3['y'], v3['p_hybrid'], c2['prad'], star_of(v3['names'])
    giant = G.is_giant(prad)
    yg, p3g, pcg, sg = y[giant], p3[giant], c2['p_colossus2'][giant], stars[giant]
    fpr3 = np.mean(p3g[yg == 0] >= 0.5)
    neg = np.sort(pcg[yg == 0])[::-1]
    t = neg[int(np.floor(fpr3 * len(neg)))]
    found3, foundc = p3g[yg == 1] >= 0.5, pcg[yg == 1] > t
    lose = float(np.mean(~foundc[found3]))                 # Star Gazer's finds that Colossus 2 lost
    comb = G.combine(prad, p3, c2['p_colossus2'])
    discordant = float(np.mean((comb >= 0.5) != (p3 >= 0.5)))
    effects = (0.01, 0.02, 0.03, 0.05, 0.07, 0.10)
    giant_power = [simulate_giant_power(found3, sg[yg == 1], e, lose) for e in effects]
    sensitivity = {f'loses {round(100 * extra)}% of its finds': [simulate_giant_power(found3, sg[yg == 1], e, extra)
                                                                 for e in effects] for extra in (0.02, 0.05)}
    ni_power = [simulate_noninferiority_power(len(y), stars, max(discordant, 1e-4), d)
                for d in (-0.002, -0.001, 0.0, 0.001, 0.002)]
    return {
        'giant_planets': int(yg.sum()), 'giant_kois': int(giant.sum()), 'stars_with_giant_planets': len(set(sg[yg == 1])),
        'star_gazer_3_giant_recall': float(found3.mean()), 'star_gazer_3_giant_fpr': float(fpr3),
        'discordance_from_colossus2': {'star_gazer_finds_lost': lose, 'kois_where_combined_differs': discordant},
        'primary_1_giants': giant_power, 'primary_1_if_the_challenger_also_loses_finds': sensitivity,
        'primary_2_noninferiority': ni_power,
        'note': 'Simulated on the seed-42 giant set; the seed-2027 folds hold the same KOIs, so the counts carry over. '
                'Training randomness is not simulated (the registered test does not include it either).',
    }


def colossus3b() -> dict:
    """Colossus 3b (registration section 9): the same simulation on the giant set cut by Gaia radii (Berger 2020)."""
    if not V3_OOF.exists():
        sys.exit('colossus3b needs results/v3/cv_oof.npz: unlock it with scripts/tools/secure_artifacts.py.')
    sys.path.insert(0, str(ROOT / 'src'))
    sys.path.insert(0, str(ROOT / 'scripts' / 'pipeline'))
    from colossus3b_cv import gaia_table

    from kepler_cnn import giants as G
    from kepler_cnn.star_gazer import load_catalog

    v3 = np.load(V3_OOF, allow_pickle=False)
    table = load_catalog().drop_duplicates('kepoi_name').set_index('kepoi_name').loc[list(v3['names'])].reset_index()
    table_g, n_gaia = gaia_table(table)
    prad_t, prad_g = table.koi_prad.to_numpy(dtype=float), table_g.koi_prad.to_numpy(dtype=float)
    y, p3, stars = v3['y'], v3['p_hybrid'], star_of(v3['names'])
    giant, giant_t = G.is_giant(prad_g), G.is_giant(prad_t)
    yg, p3g, sg = y[giant], p3[giant], stars[giant]
    fpr3 = float(np.mean(p3g[yg == 0] >= 0.5))
    found3 = p3g[yg == 1] >= 0.5
    effects = (0.01, 0.02, 0.03, 0.05, 0.07, 0.10)
    giant_power = {f'loses {round(100 * lose)}% of its finds': [simulate_giant_power(found3, sg[yg == 1], e, lose)
                                                              for e in effects] for lose in (0.0, 0.02, 0.05)}
    ni_power = {f'{round(100 * disc)}% of KOIs discordant': [simulate_noninferiority_power(len(y), stars, disc, d)
                                                         for d in (-0.002, -0.001, 0.0, 0.001, 0.002)]
                for disc in (0.01, 0.02)}
    return {
        'kois_with_gaia_radii': n_gaia, 'giant_planets': int(yg.sum()), 'giant_kois': int(giant.sum()),
        'stars_with_giant_planets': len(set(sg[yg == 1])),
        'giant_kois_entering_with_gaia': int((giant & ~giant_t).sum()),
        'giant_kois_leaving_with_gaia': int((~giant & giant_t).sum()),
        'star_gazer_3_giant_recall': float(found3.mean()), 'star_gazer_3_giant_fpr': fpr3,
        'primary_1_giants': giant_power, 'primary_2_noninferiority': ni_power,
        'note': 'Star Gazer 3 seed-42 out-of-fold scores on the Gaia-cut giant set. The discordance between Colossus '
                '3b and Star Gazer 3 is unknown before training, so non-inferiority is simulated at 1% and 2% of '
                'KOIs. Training randomness is not simulated.',
    }


# ---------------------------------------------------------------------------------------------------- kestrel
def recall_table(found: np.ndarray, groups: dict[str, np.ndarray]) -> list[dict]:
    rows = []
    for name, m in groups.items():
        k, n = int(found[m].sum()), int(m.sum())
        rest = ~m
        k_r, n_r = int(found[rest].sum()), int(rest.sum())
        rec, rec_rest = (k / n if n else math.nan), (k_r / n_r if n_r else math.nan)
        rows.append({'group': name, 'planets': n, 'found': k, 'recall': rec, 'recall_ci95': list(wilson(k, n)),
                     'recall_rest': rec_rest, 'difference_points': 100 * (rec - rec_rest) if n else None,
                     'detectable_drop_points_80pct': 100 * mde_two_proportions(rec_rest, n, n_r) if n and n_r else None,
                     'power_for_a_drop_of': {f'{d} points': power_two_proportions(rec_rest - d / 100, n, rec_rest, n_r)
                                             for d in (2, 5, 10, 15)} if n and n_r else None,
                     'exploratory_only': n < 50})
    return rows


def kestrel() -> dict:
    if not V3_OOF.exists():
        sys.exit('kestrel needs results/v3/cv_oof.npz (unlock with scripts/tools/secure_artifacts.py).')
    sys.path.insert(0, str(ROOT / 'src'))
    from kepler_cnn import star_gazer as S

    v3 = np.load(V3_OOF, allow_pickle=False)
    cat = S.load_catalog().set_index('kepoi_name').reindex(v3['names'])
    planet = v3['y'] == 1
    found = (v3['p_hybrid'] >= 0.5)[planet]
    c = cat[planet]
    prad, period = c.koi_prad.to_numpy(float), c.koi_period.to_numpy(float)
    by_radius = {'< 1 Earth radius': prad < 1, '1 to 1.5': (prad >= 1) & (prad < 1.5),
                 '1.5 to 2': (prad >= 1.5) & (prad < 2), '2 to 6': (prad >= 2) & (prad < 6), '6 and above': prad >= 6}
    by_signal = {'period over 100 days': period > 100,
                 'fewer than 10 transits': c.koi_num_transits.to_numpy(float) < 10,
                 'signal-to-noise under 15': c.koi_model_snr.to_numpy(float) < 15,
                 'grazing (impact over 0.9)': c.koi_impact.to_numpy(float) > 0.9,
                 'only KOI on its star': c.koi_count.to_numpy(float) == 1}
    return {'confirmed_planets': int(planet.sum()), 'overall_recall': float(found.mean()),
            'overall_recall_ci95': list(wilson(int(found.sum()), int(planet.sum()))),
            'by_radius': recall_table(found, by_radius), 'by_signal': recall_table(found, by_signal),
            'note': 'Out-of-fold scores (5-fold, star-grouped) at 0.5: every labelled KOI scored once by a model that '
                    'never saw it. Descriptive only; a group under 50 planets is exploratory.'}


# ---------------------------------------------------------------------------------------------------- nomad
def auc_se(auc: float, n_pos: int, n_neg: int) -> float:
    """Hanley and McNeil (1982) standard error of an AUC."""
    q1, q2 = auc / (2 - auc), 2 * auc * auc / (1 + auc)
    return math.sqrt((auc * (1 - auc) + (n_pos - 1) * (q1 - auc * auc) + (n_neg - 1) * (q2 - auc * auc)) / (n_pos * n_neg))


def nomad() -> dict:
    """Detectable differences by sample size, for two methods compared on independent samples (conservative: a
    paired comparison on the same events would do better)."""
    rows = []
    for n_pos in (10, 25, 50, 100, 200, 500):
        for ratio in (5, 20):
            n_neg = n_pos * ratio
            se = math.sqrt(2) * auc_se(0.80, n_pos, n_neg)
            rows.append({'positives': n_pos, 'negatives': n_neg, 'detectable_auc_difference_at_0.80': (Z95 + Z80) * se,
                         'detectable_recall_difference_points_at_0.70': 100 * mde_two_proportions(0.70, n_pos, n_pos)})
    return {'table': rows, 'note': '80% power, two-sided 5%. Independent samples (unpaired), so conservative.',
            'verdict_rule': NOMAD_RULE}


NOMAD_RULE = ('Proceed (supervised): at least 100 positives with usable negatives and a shared feature set (a 0.11 '
              'AUC difference becomes detectable). Proceed with restrictions (ranking or anomaly detection, no '
              'adoption claims): fewer positives but at least 500 candidate events with event-level measurements. '
              'Do not proceed: otherwise.')


def nomad_verdict(positives: int, negatives: int, candidate_events: int, features_ok: bool) -> str:
    """The Nomad feasibility study's decision from the counts it finds (NOMAD_RULE, fixed before it looks)."""
    if not features_ok:
        return 'do not proceed'
    if positives >= 100 and negatives >= positives:
        return 'proceed'
    if candidate_events >= 500:
        return 'proceed with restrictions'
    return 'do not proceed'


STUDIES = {'colossus3a': colossus3a, 'colossus3b': colossus3b, 'kestrel': kestrel, 'nomad': nomad}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('studies', nargs='*', metavar='study', help=f'any of {", ".join(STUDIES)} (default: all)')
    args = parser.parse_args()
    unknown = set(args.studies) - set(STUDIES)
    if unknown:
        parser.error(f'unknown study: {", ".join(sorted(unknown))}')
    OUT.mkdir(parents=True, exist_ok=True)
    for name in args.studies or list(STUDIES):
        result = json.loads(json.dumps(STUDIES[name](), default=float))
        (OUT / f'{name}.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
        print(f'== {name}\n{json.dumps(result, indent=2)}')


if __name__ == '__main__':
    main()
