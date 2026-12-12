"""The statistics behind the power analyses (scripts/experiments/power_analysis.py), checked against known values and
against simulation. No local result files are needed: the studies' own entry points read them, these don't."""
import math
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts' / 'experiments'))
import itertools

import power_analysis as P


def test_wilson_interval_matches_known_values():
    lo, hi = P.wilson(81, 100)                 # textbook: 81/100 -> about (0.722, 0.874)
    assert lo == pytest.approx(0.7222, abs=1e-3) and hi == pytest.approx(0.8744, abs=1e-3)
    lo, hi = P.wilson(0, 20)
    assert lo == pytest.approx(0.0, abs=1e-12) and 0.15 < hi < 0.17   # never below 0, unlike the normal interval
    assert all(math.isnan(v) for v in P.wilson(0, 0))


def test_holm_rejects_in_order_and_stops_at_the_first_failure():
    assert P.holm([0.01, 0.04, 0.03]) == [True, False, False]   # 0.01 <= 0.05/3; 0.03 > 0.05/2: stop
    assert P.holm([0.001, 0.02, 0.04]) == [True, True, True]
    assert P.holm([0.2, 0.01]) == [False, True]


def test_two_proportion_power_agrees_with_simulation():
    rng = np.random.default_rng(0)
    p1, p2, n1, n2 = 0.90, 0.97, 300, 2000
    analytic = P.power_two_proportions(p1, n1, p2, n2)
    hits = 0
    for _ in range(2000):
        a, b = rng.binomial(n1, p1) / n1, rng.binomial(n2, p2) / n2
        se = math.sqrt(a * (1 - a) / n1 + b * (1 - b) / n2)
        hits += abs(a - b) / se > P.Z95
    assert hits / 2000 == pytest.approx(analytic, abs=0.04)


def test_detectable_drop_gives_80_percent_power_and_shrinks_with_sample_size():
    d = P.mde_two_proportions(0.97, 200, 2500)
    assert P.power_two_proportions(0.97 - d, 200, 0.97, 2500) == pytest.approx(0.8, abs=1e-3)
    assert P.mde_two_proportions(0.97, 800, 2500) < d


def test_clustered_interval_is_wider_when_values_share_a_cluster():
    rng = np.random.default_rng(1)
    v = np.repeat(rng.normal(size=100), 5)        # five identical values per cluster
    independent = P.cluster_mean_ci_lower(v, np.arange(500))
    clustered = P.cluster_mean_ci_lower(v, np.repeat(np.arange(100), 5))
    assert clustered < independent                  # same mean, wider interval


def test_giant_power_rises_with_the_effect_and_is_near_alpha_with_none():
    rng = np.random.default_rng(2)
    found = rng.random(184) < 0.81
    stars = np.arange(184)
    none = P.simulate_giant_power(found, stars, 0.0, 0.0, sims=400)
    small = P.simulate_giant_power(found, stars, 0.03, 0.0, sims=400)
    large = P.simulate_giant_power(found, stars, 0.10, 0.0, sims=400)
    assert none['power'] < 0.1 < small['power'] < large['power']
    assert P.simulate_giant_power(found, stars, 0.5, 0.0, sims=10)['feasible'] is False   # more than its misses


def test_noninferiority_power_is_about_half_at_the_margin_width():
    """With the margin equal to the interval's half-width, a truly equal system passes about half the time."""
    n, r = 7586, 0.008
    half_width = P.Z95 * math.sqrt(r / n)
    res = P.simulate_noninferiority_power(n, np.arange(n), r, 0.0, margin=half_width, sims=600)
    assert res['power'] == pytest.approx(0.5, abs=0.08)


def test_auc_standard_error_and_the_nomad_table():
    assert P.auc_se(0.8, 100, 500) == pytest.approx(0.0283, abs=2e-3)   # Hanley and McNeil, a known order of magnitude
    rows = P.nomad()['table']
    by_pos = {}
    for r in rows:
        by_pos.setdefault(r['positives'], r['detectable_auc_difference_at_0.80'])
    sizes = sorted(by_pos)
    assert all(by_pos[a] > by_pos[b] for a, b in itertools.pairwise(sizes))   # more examples, smaller detectable gap


def test_star_of_groups_kois_by_their_koi_number():
    assert list(P.star_of(np.array(['K00001.01', 'K00001.02', 'K00042.01']))) == ['K00001', 'K00001', 'K00042']


def test_nomad_verdict_follows_the_fixed_rule():
    assert P.nomad_verdict(150, 2000, 0, True) == 'proceed'
    assert P.nomad_verdict(40, 2000, 800, True) == 'proceed with restrictions'
    assert P.nomad_verdict(40, 2000, 300, True) == 'do not proceed'
    assert P.nomad_verdict(500, 5000, 5000, False) == 'do not proceed'   # no shared features, nothing to learn from
