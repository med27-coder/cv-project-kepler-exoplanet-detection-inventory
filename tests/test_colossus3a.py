"""Colossus 3a's registered pieces (scripts/pipeline/colossus3a_cv.py): Platt scaling, its fallback, the calibration
error, and the endpoints on synthetic data. No network is trained here."""
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts' / 'pipeline'))
import colossus3a_cv as C3


def test_platt_scaling_corrects_probabilities_that_run_high():
    """A model calling 30% of binaries planets at 0.5 (Colossus 2's flaw): Platt scaling pulls them down, keeps the order."""
    rng = np.random.default_rng(0)
    y = (rng.random(4000) < 0.07).astype(int)
    p = np.clip(np.where(y == 1, rng.beta(8, 2, len(y)), rng.beta(2, 4, len(y))), 1e-4, 1 - 1e-4)
    a, b = C3.fit_platt(p, y)
    q = C3.apply_platt(p, a, b)
    assert a > 0
    assert np.mean(q[y == 0] >= 0.5) < np.mean(p[y == 0] >= 0.5)
    assert C3.ece(q, y) < C3.ece(p, y)
    order = np.argsort(p)
    assert np.all(np.diff(q[order]) >= -1e-12)          # monotonic: the ranking (and the giant endpoint) is kept


def test_platt_fallback_when_the_slope_would_reverse_the_ranking_or_one_class_is_missing():
    p = np.linspace(0.05, 0.95, 50)
    assert C3.fit_platt(p, (p < 0.5).astype(int)) == (1.0, 0.0)     # anti-correlated: no calibration
    assert C3.fit_platt(p, np.zeros(50, dtype=int)) == (1.0, 0.0)   # no planets in validation
    assert np.allclose(C3.apply_platt(p, 1.0, 0.0), p)


def test_ece_is_zero_when_calibrated_and_large_when_not():
    p = np.repeat([0.1, 0.9], 100)
    y = np.concatenate([np.r_[np.ones(10), np.zeros(90)], np.r_[np.ones(90), np.zeros(10)]]).astype(int)
    assert C3.ece(p, y) == pytest.approx(0.0)
    assert C3.ece(np.full(200, 0.9), np.zeros(200, dtype=int)) == pytest.approx(0.9)


def test_endpoints_on_synthetic_folds():
    """The analysis runs end to end, pairs by star, and a combined system identical to V3 is non-inferior."""
    rng = np.random.default_rng(1)
    n = 1500
    prad = rng.choice([2.0, 8.0, 20.0], n)
    y = (rng.random(n) < np.where(prad > 6, 0.1, 0.6)).astype(int)
    groups = np.arange(n) // 2
    p3 = np.clip(0.5 * y + rng.random(n) * 0.5, 0, 1)
    giant = prad >= 6
    same = np.where(giant, p3, np.nan)
    r = C3.analyse(y, prad, groups, p3, p3, same, same, same, [])
    assert r['primary']['giants']['difference'] == pytest.approx(0.0, abs=0.02)
    assert r['primary']['non_inferiority']['difference'] == pytest.approx(0.0)
    assert r['primary']['non_inferiority']['pass']
    assert r['n_giants'] == int(giant.sum())
