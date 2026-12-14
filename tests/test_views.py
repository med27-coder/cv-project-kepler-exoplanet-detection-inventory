"""View building on synthetic Kepler-like light curves (no network)."""

import numpy as np
import pytest

from kepler_cnn import views

CADENCE = views.LONG_CADENCE_DAYS
PERIOD, T0, DUR_H = 10.0, 5.0, 3.0


def make_quarters(period=PERIOD, t0=T0, dur_h=DUR_H, depth=1e-3, n_quarters=4, odd_depth=None,
                  secondary_depth=0.0, secondary_phase=0.5, centroid_offset_px=0.0, seed=0):
    """Box-shaped transits on white noise, split into ~90-day quarters with gaps."""
    rng = np.random.default_rng(seed)
    quarters = []
    for q in range(n_quarters):
        t = np.arange(q * 93.0, q * 93.0 + 90.0, CADENCE)
        phase = (t - t0 + period / 2) % period - period / 2
        n = np.floor((t - t0) / period + 0.5)
        in_transit = np.abs(phase) < dur_h / 48
        d = np.where((n % 2 == 1) & (odd_depth is not None), odd_depth or 0, depth)
        dip = np.where(in_transit, d, 0.0)
        sec_phase = (t - t0 - secondary_phase * period + period / 2) % period - period / 2
        dip = dip + np.where(np.abs(sec_phase) < dur_h / 48, secondary_depth, 0.0)
        flux = 1000.0 * (1 - dip + rng.normal(0, 1e-4, len(t)))
        # a background binary pulls the centroid towards itself in proportion to the dip
        col = 500.0 + centroid_offset_px * dip + rng.normal(0, 2e-6, len(t))
        row = 300.0 + rng.normal(0, 2e-6, len(t))
        quarters.append((t, flux, col, row))
    return quarters


def build(quarters, period=PERIOD, t0=T0, dur_h=DUR_H):
    lc = views.prepare_lightcurve(quarters, [(period, t0, dur_h)])
    out, skipped = views.views_for_lightcurve(lc, [('K1', period, t0, dur_h)])
    assert not skipped, skipped
    return out['K1']


@pytest.fixture(scope='module')
def planet():
    return build(make_quarters())


def centre(view):
    return view[views.LOCAL_BINS // 2 - 5: views.LOCAL_BINS // 2 + 6].mean()


def test_view_shapes_and_normalisation(planet):
    assert set(planet) == set(views.VIEW_KEYS)
    assert planet['global_view'].shape == (views.GLOBAL_BINS,)
    for k in views.VIEW_KEYS[1:]:
        assert planet[k].shape == (views.LOCAL_BINS,)
    for v in planet.values():
        assert np.isfinite(v).all()
    assert planet['global_view'].min() == pytest.approx(-1)
    assert planet['local_view'].min() == pytest.approx(-1)
    assert abs(int(np.argmin(planet["global_view"])) - views.GLOBAL_BINS // 2) <= 15   # flat-bottomed box
    assert abs(int(np.argmin(planet['local_view'])) - views.LOCAL_BINS // 2) <= 25


def test_planet_has_no_eb_signatures(planet):
    assert abs(centre(planet['odd_view']) - centre(planet['even_view'])) < 0.1
    assert planet['secondary_view'].min() > -0.1
    assert centre(planet['centroid_view']) < 0.5


def test_odd_even_difference():
    v = build(make_quarters(odd_depth=2e-3))
    assert abs(centre(v['odd_view']) - centre(v['even_view'])) > 0.4


def test_secondary_eclipse():
    v = build(make_quarters(secondary_depth=4e-4))
    assert v['secondary_view'].min() < -0.2


def test_eccentric_secondary_eclipse_is_found_off_phase_half():
    v = build(make_quarters(secondary_depth=4e-4, secondary_phase=0.3))
    assert centre(v['secondary_view']) < -0.2


def test_secondary_phase_search_ignores_curve_ends():
    period, dur = 10.0, 0.2
    phase = np.linspace(-period / 2, period / 2, views.GLOBAL_BINS)
    g = 1 + np.random.default_rng(0).normal(0, 1e-4, len(phase))
    g[np.abs(phase) < dur / 2] -= 0.01
    g[np.abs(phase + 4) < dur / 2] -= 0.003
    assert abs(views._secondary_phase(g, period, dur) + 4) < dur


@pytest.mark.parametrize('dur', [5.0, 10.0, 30.0])   # transit ≥ half the orbit (bad catalog fits)
def test_secondary_phase_with_huge_duration_returns_none(dur):
    g = np.ones(views.GLOBAL_BINS)
    assert views._secondary_phase(g, 10.0, dur) is None


def test_background_binary_centroid():
    v = build(make_quarters(centroid_offset_px=3.0))
    assert centre(v['centroid_view']) > 1.5


def test_long_period_few_transits_still_builds():
    """Regression: long-period KOIs with 2-3 transits used to be dropped silently."""
    v = build(make_quarters(period=150.0, t0=40.0, dur_h=6.0, depth=2e-3), period=150.0, t0=40.0, dur_h=6.0)
    assert v['local_view'].min() == pytest.approx(-1)


def test_bad_parameters_are_skipped_not_crashing():
    lc = views.prepare_lightcurve(make_quarters(n_quarters=1), [(PERIOD, T0, DUR_H)])
    kois = [('K1', float('nan'), T0, DUR_H), ('K2', PERIOD, T0, DUR_H)]
    out, skipped = views.views_for_lightcurve(lc, kois)
    assert 'K1' in skipped and 'K2' in out


def test_transit_longer_than_orbit_is_skipped_not_crashing():
    """KOI K06549.01 lists a 13.9 h transit on a 13 h orbit: the star must still build."""
    period, dur_h = 0.54, 13.93
    transits = [(period, T0, dur_h), (PERIOD, T0, DUR_H)]
    lc = views.prepare_lightcurve(make_quarters(n_quarters=1), transits)
    assert lc is not None and np.isfinite(lc[1]).mean() > 0.9
    out, skipped = views.views_for_lightcurve(lc, [('K2', period, T0, dur_h), ('K1', PERIOD, T0, DUR_H)])
    assert skipped == {'K2': 'catalog transit duration is longer than the orbit'} and 'K1' in out


def test_save_load_and_version(tmp_path, monkeypatch, planet):
    monkeypatch.setattr(views, 'VIEWS_DIR', tmp_path)
    views.save_views({'K00001.01': planet})
    assert views.is_current('K00001.01') and not views.is_current('K00002.01')
    V, kept = views.load_views(['K00002.01', 'K00001.01'], progress=False)
    assert kept == ['K00001.01']
    assert V['local_view'].shape == (1, views.LOCAL_BINS)
    # a view file from an older recipe (no version) is ignored and rebuilt
    np.savez(tmp_path / 'K00003.01.npz', global_view=planet['global_view'], local_view=planet['local_view'])
    assert not views.is_current('K00003.01')
    assert views.load_views(['K00003.01'], progress=False)[1] == []


@pytest.mark.parametrize('name', ['../secret', 'K00001.01/../../x', 'K1', '', 'k00001.01', None])
def test_view_path_rejects_non_koi_names(name):
    with pytest.raises(ValueError):
        views.view_path(name)


def test_view_path_accepts_koi_names():
    assert views.view_path('K00010.01').name == 'K00010.01.npz'


def test_candidate_build_keeps_separate_logs():
    labelled, candidates = views.log_paths(False), views.log_paths(True)
    assert labelled == (views.VIEWS_FAILED, views.VIEWS_SKIPPED)
    assert not set(labelled) & set(candidates)


def test_timing_offsets_map_each_transit_and_default_to_zero():
    """Each cadence gets its own transit's measured offset; transits without a measurement get none."""
    measured = [T0 + 0.02, T0 + 2 * PERIOD - 0.03]          # transits 0 and 2 measured, 1 not
    off = views.timing_offsets([0, 1, 2, 2], PERIOD, T0, measured)
    assert np.allclose(off, [0.02, 0.0, -0.03, -0.03])


def ttv_quarters(amplitude_d=0.06, depth=1e-3, seed=1):
    """A planet whose transits swing early and late (a timing variation of +-amplitude), and its true mid-times."""
    rng = np.random.default_rng(seed)
    epochs = np.arange(0, 40)
    mids = T0 + epochs * PERIOD + amplitude_d * np.sin(2 * np.pi * epochs / 7)
    quarters = []
    for q in range(4):
        t = np.arange(q * 93.0, q * 93.0 + 90.0, CADENCE)
        dip = np.zeros(len(t))
        for m in mids:
            dip[np.abs(t - m) < DUR_H / 48] = depth
        flux = 1000.0 * (1 - dip + rng.normal(0, 1e-4, len(t)))
        quarters.append((t, flux, 500.0 + rng.normal(0, 2e-6, len(t)), 300.0 + rng.normal(0, 2e-6, len(t))))
    return quarters, mids


def test_timing_corrected_views_are_sharper_and_default_is_unchanged():
    quarters, mids = ttv_quarters()
    lc = views.prepare_lightcurve(quarters, [(PERIOD, T0, DUR_H)])
    koi = [('K1', PERIOD, T0, DUR_H)]
    fixed, _ = views.views_for_lightcurve(lc, koi)
    same, _ = views.views_for_lightcurve(lc, koi, timings={'K2': mids})   # another KOI's timings: no effect
    timed, _ = views.views_for_lightcurve(lc, koi, timings={'K1': mids})
    for key in views.VIEW_KEYS:
        assert np.array_equal(fixed['K1'][key], same['K1'][key])
    # Both views are normalised to a minimum of -1, so depth cannot tell them apart; flatness can. The blurred fold's
    # bottom slopes up towards the transit's edges; folded at the measured times it is a flat box.
    half = int(0.45 * DUR_H / (2 * views.LOCAL_HALF_WIDTH * DUR_H) * views.LOCAL_BINS)
    core = slice(views.LOCAL_BINS // 2 - half, views.LOCAL_BINS // 2 + half + 1)
    assert timed['K1']['local_view'][core].std() < 0.6 * fixed['K1']['local_view'][core].std()
