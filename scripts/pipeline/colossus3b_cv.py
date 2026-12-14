"""Colossus 3b: the registered cross-validation (docs/star-gazer/COLOSSUS_3B_PREREGISTRATION.md).

    .venv\\Scripts\\python scripts\\pipeline\\colossus3b_cv.py            # about two days on a laptop CPU; resumes if stopped
    .venv\\Scripts\\python scripts\\pipeline\\colossus3b_cv.py --quick    # 1 epoch, first fold, nothing saved or shown

Needs the timing-corrected views (scripts/pipeline/build_timed_views.py) and the Gaia radii (Berger et al. 2020,
data/raw/berger2020_gaia_kepler.csv). On new star-grouped folds (seed 2028), in every fold, with the same inner split
and seed for every network:
  - Star Gazer 3, unchanged (the table's radii, fixed-ephemeris views), the baseline, retrained so the comparison is
    paired;
  - Colossus 3a's recipe (Stage A with the physics features; Stage B on the giants without class weights; Platt
    scaling on the fold's inner validation giants) in four input variants, section 6:
      colossus3b        Gaia radii and timing-corrected views (the registered model)
      abl_3a            the table's radii and fixed views (3a's recipe unchanged)
      abl_gaia_only     Gaia radii, fixed views
      abl_timing_only   the table's radii, timing-corrected views
    Each variant's giant set (Stage B) and hand-off use its own radii.
Out-of-fold predictions go to results/colossus3b/cv_oof.npz, the registered endpoints to
results/colossus3b/analysis.json (git-ignored).
"""

import json
import sys

import numpy as np
import pandas as pd
import v3_1_cv as V31
from colossus3a_cv import apply_platt, ece, fit_platt
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import StratifiedGroupKFold

from kepler_cnn import config as C
from kepler_cnn import giants as G
from kepler_cnn import star_gazer as S
from kepler_cnn import terms
from kepler_cnn.runtime import limit_tf_threads, low_priority
from kepler_cnn.training import fit_one, run_fingerprint

FOLD_SEED = 2028          # registered: never used before (42: V3, Colossus 1 and 2; 2026: Star Gazer 3.1; 2027: 3a)
N_BOOT = 2000
MARGIN = 0.002
OUT_DIR = C.PROJECT_ROOT / 'results' / 'colossus3b'
EPOCHS = 60
FINE_TUNE_LR, FINE_TUNE_EPOCHS = 1e-5, 30
BERGER = C.RAW_DIR / 'berger2020_gaia_kepler.csv'
TIMED_DIR = C.DATA_DIR / 'interim' / 'views_timed'
CONFLICTS = C.PROJECT_ROOT / 'results' / 'binary_negatives' / 'conflicts.csv'
VARIANTS = {'colossus3b': (True, True), 'abl_3a': (False, False), 'abl_gaia_only': (True, False),
            'abl_timing_only': (False, True)}   # name: (Gaia radii, timing-corrected views)


def gaia_table(table):
    """Section 3.1: the planet radius re-scaled by Gaia's stellar radius, and Gaia's stellar radius, where Berger et
    al. 2020 has the star; the table's values otherwise."""
    g = pd.read_csv(BERGER, usecols=['kepid', 'gaia_srad']).drop_duplicates('kepid').set_index('kepid').gaia_srad
    srad = table.kepid.map(g)
    ok = srad.notna() & table.koi_srad.notna() & (table.koi_srad > 0)
    out = table.copy()
    out.loc[ok, 'koi_prad'] = table.koi_prad[ok] * srad[ok] / table.koi_srad[ok]
    out.loc[ok, 'koi_srad'] = srad[ok]
    return out, int(ok.sum())


def timed_dataset(ds):
    """Section 3.2: the same dataset with the timing-corrected views of the KOIs that have them."""
    out = {**ds, 'global': ds['global'].copy(), 'local': ds['local'].copy(), 'secondary': ds['secondary'].copy()}
    replaced = []
    for i, name in enumerate(ds['names']):
        f = TIMED_DIR / f'{name}.npz'
        if not f.exists():
            continue
        with np.load(f) as z:
            out['global'][i, :, 0] = z['global_view']
            out['local'][i] = np.stack([z[k] for k in S.LOCAL_CHANNELS], axis=-1)
            out['secondary'][i, :, 0] = z['secondary_view']
        replaced.append(str(name))
    return out, replaced


def bootstrap(y, groups, rows, p3, p_new, comb_new, giant, rng):
    """Paired bootstrap over stars: (giant recall difference, combined accuracy difference) intervals."""
    stars = np.unique(groups[rows])
    rows_of = {s: rows[groups[rows] == s] for s in stars}
    d_giant, d_acc = [], []
    for _ in range(N_BOOT):
        idx = np.concatenate([rows_of[s] for s in rng.choice(stars, len(stars), replace=True)])
        d_acc.append(V31.accuracy(comb_new[idx], y[idx]) - V31.accuracy(p3[idx], y[idx]))
        g = idx[giant[idx]]
        if y[g].sum() and (y[g] == 0).sum():
            a, b, _, _ = V31.giant_recalls(p3[g], p_new[g], y[g])
            d_giant.append(b - a)
    return np.percentile(d_giant, [2.5, 97.5]), np.percentile(d_acc, [2.5, 97.5]), len(d_giant)


def outcome(lo, hi, bound):
    """The four registered outcomes ([MODELS.md], statistical standard)."""
    if lo > bound:
        return 'pass'
    if hi < bound < 0:
        return 'regression'
    if hi < 0:
        return 'fail'
    return 'inconclusive'


def endpoints(y, groups, rows, p3, p_new, comb_new, giant, seed):
    rng = np.random.default_rng(seed)
    g = rows[giant[rows]]
    r3, rn, fpr3, t = V31.giant_recalls(p3[g], p_new[g], y[g])
    acc3, accn = V31.accuracy(p3[rows], y[rows]), V31.accuracy(comb_new[rows], y[rows])
    (g_lo, g_hi), (a_lo, a_hi), n = bootstrap(y, groups, rows, p3, p_new, comb_new, giant, rng)
    return {
        'giants': {'star_gazer_3_recall': r3, 'new_recall_at_sg3_fpr': rn, 'difference': rn - r3,
                   'ci95': [float(g_lo), float(g_hi)], 'sg3_fpr': fpr3, 'threshold': float(t),
                   'outcome': outcome(g_lo, g_hi, 0.0), 'n_giants': len(g), 'n_giant_planets': int(y[g].sum()),
                   'bootstrap_resamples': n},
        'non_inferiority': {'star_gazer_3_accuracy': acc3, 'combined_accuracy': accn, 'difference': accn - acc3,
                            'ci95': [float(a_lo), float(a_hi)], 'margin': -MARGIN,
                            'outcome': outcome(a_lo, a_hi, -MARGIN)},
    }


def analyse(y, groups, names, prad_t, prad_g, p3, p, p_unc, calib, timed, cand):
    giant_g, giant_t = G.is_giant(prad_g), G.is_giant(prad_t)
    radii = {k: (prad_g if VARIANTS[k][0] else prad_t) for k in VARIANTS}
    comb = {k: G.combine(radii[k], p3, p[k]) for k in VARIANTS}
    everyone = np.arange(len(y))
    primary = endpoints(y, groups, everyone, p3, p['colossus3b'], comb['colossus3b'], giant_g, FOLD_SEED)
    primary['pass'] = primary['giants']['outcome'] == 'pass' and primary['non_inferiority']['outcome'] == 'pass'
    conflicts = set(pd.read_csv(CONFLICTS).kepoi_name) if CONFLICTS.exists() else set()
    keep = np.flatnonzero(~np.isin(names, list(conflicts)))
    sensitivity = endpoints(y, groups, keep, p3, p['colossus3b'], comb['colossus3b'], giant_g, FOLD_SEED)
    sensitivity['left_out'] = int(len(y) - len(keep))
    ablations = {}
    for k in VARIANTS:   # each on the Gaia-cut giant set, through its own combined system (its own hand-off)
        e = endpoints(y, groups, everyone, p3, comb[k], comb[k], giant_g, FOLD_SEED)
        ablations[k] = {'giant_difference': e['giants']['difference'], 'giant_ci95': e['giants']['ci95'],
                        'accuracy_difference': e['non_inferiority']['difference'],
                        'accuracy_ci95': e['non_inferiority']['ci95']}
    table_cut = endpoints(y, groups, everyone, p3, comb['colossus3b'], comb['colossus3b'], giant_t, FOLD_SEED)['giants']
    on_giants = {}
    yg = y[giant_g]
    _, _, fpr3, _ = V31.giant_recalls(p3[giant_g], p['colossus3b'][giant_g], yg)
    for name, q in (('star_gazer_3', p3), *((f'{k}_uncalibrated', p_unc[k]) for k in VARIANTS), *p.items()):
        qg = np.nan_to_num(q[giant_g], nan=0.0)
        t = V31.threshold_at_fpr(qg, yg, fpr3)
        on_giants[name] = {'auc': roc_auc_score(yg, qg), 'brier': brier_score_loss(yg, qg), 'ece': ece(qg, yg),
                           'fpr_at_05': float(np.mean(qg[yg == 0] >= 0.5)),
                           'recall_at_05': float(np.mean(qg[yg == 1] >= 0.5)),
                           'recall_at_sg3_fpr': float(np.mean(qg[yg == 1] > t))}
    tk = np.isin(names, timed) & giant_g
    timed_scores = {'n_labelled_timed_giants': int(tk.sum()), 'n_planets': int(y[tk].sum()),
                    'colossus3b_mean_score_planets': float(np.nanmean(p['colossus3b'][tk & (y == 1)])) if (tk & (y == 1)).any() else None,
                    'gaia_only_mean_score_planets': float(np.nanmean(p['abl_gaia_only'][tk & (y == 1)])) if (tk & (y == 1)).any() else None,
                    'colossus3b_mean_score_false_positives': float(np.nanmean(p['colossus3b'][tk & (y == 0)])) if (tk & (y == 0)).any() else None,
                    'gaia_only_mean_score_false_positives': float(np.nanmean(p['abl_gaia_only'][tk & (y == 0)])) if (tk & (y == 0)).any() else None}
    result = {
        'fold_seed': FOLD_SEED, 'n_kois': len(y), 'n_giants_gaia_cut': int(giant_g.sum()),
        'n_giant_planets_gaia_cut': int(yg.sum()), 'primary': primary,
        'sensitivity_without_villanova_conflicts': sensitivity,
        'secondary': {'giants_table_cut_through_combined_system': table_cut, 'on_giants_gaia_cut': on_giants,
                      'timing_corrected_kois': timed_scores, 'candidates_gaia_vs_table_radii': cand,
                      'calibration_per_fold': calib},
        'ablations': ablations,
    }
    return json.loads(json.dumps(result, default=float))


def main():
    quick = '--quick' in sys.argv   # a plumbing check: 1 epoch, first fold, nothing saved, no result shown
    try:
        terms.require_acceptance()
    except terms.TermsNotAcceptedError as e:
        sys.exit(str(e))
    low_priority()
    print(f'TensorFlow threads: {limit_tf_threads(None)}', flush=True)
    from tensorflow import keras

    ds = S.load_dataset()
    y, groups, table = ds['y'], ds['groups'], ds['table']
    table_g, n_gaia = gaia_table(table)
    ds_t, timed = timed_dataset(ds)
    print(f'{len(y)} labelled KOIs; Gaia radii for {n_gaia}; timing-corrected views for {len(timed)}', flush=True)
    prad_t, prad_g = table.koi_prad.to_numpy(dtype=float), table_g.koi_prad.to_numpy(dtype=float)
    inputs = {}
    for k, (gaia, timing) in VARIANTS.items():
        tab, d = (table_g if gaia else table), (ds_t if timing else ds)
        inputs[k] = (tab, d, G.physics_features(tab, d['local'], d['secondary']), G.is_giant(prad_g if gaia else prad_t))
    cand_ds = S.load_dataset(dispositions=('CANDIDATE',), progress=False)
    cand_ds_t, _ = timed_dataset(cand_ds)
    cand_tab_g, _ = gaia_table(cand_ds['table'])
    cand_giant = G.is_giant(cand_tab_g.koi_prad.to_numpy(dtype=float))
    cand_sum = {'gaia': np.zeros(len(cand_ds['y'])), 'table': np.zeros(len(cand_ds['y']))}

    outer = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=FOLD_SEED)
    p3 = np.full(len(y), np.nan)
    p = {k: np.full(len(y), np.nan) for k in VARIANTS}
    p_unc = {k: np.full(len(y), np.nan) for k in VARIANTS}
    fold_of = np.full(len(y), -1)
    calib = []
    epochs, ft_epochs = (1, 1) if quick else (EPOCHS, FINE_TUNE_EPOCHS)
    for f, (trainval, te) in enumerate(outer.split(np.zeros(len(y)), y, groups)):
        fold_of[te] = f
        seed = FOLD_SEED + f
        tr, va = S.split_train_val(y, groups, trainval, seed=seed)
        assert not set(groups[te]) & set(groups[trainval]), 'a star is in both train and test'
        print(f'fold {f + 1}/5: train {len(tr)}  val {len(va)}  test {len(te)}', flush=True)
        base = S.FeaturePreprocessor().fit(table.iloc[tr]).transform(table)
        fp = None if quick else run_fingerprint(ds, tr, va, epochs, S.FEATURES)
        model, _ = fit_one('hybrid', ds, base, tr, va, epochs, seed, fingerprint=fp, tag='c3b_star_gazer_3')
        p3[te] = S.evaluate([model], ds, base, te)[1]
        del model
        keras.backend.clear_session()
        for k, (tab, d, phys, giant) in inputs.items():
            pre, sc = S.FeaturePreprocessor().fit(tab.iloc[tr]), G.PhysicsScaler().fit(phys.iloc[tr])
            wide = np.hstack([pre.transform(tab), sc.transform(phys)])
            tr_g, va_g, te_g = tr[giant[tr]], va[giant[va]], te[giant[te]]
            fp = None if quick else run_fingerprint(d, tr, va, epochs, S.FEATURES + list(G.PHYSICS) + [k])
            model, _ = fit_one('hybrid', d, wide, tr, va, epochs, seed, fingerprint=fp, tag=f'c3b_{k}_stage_a')
            model.compile(optimizer=keras.optimizers.Adam(FINE_TUNE_LR), loss='binary_crossentropy',
                          metrics=['accuracy', keras.metrics.AUC(name='auc')])
            keras.utils.set_random_seed(seed)
            S.train(model, d, wide, tr_g, va_g, epochs=ft_epochs, seed=seed, class_weighted=False)
            p_unc[k][te_g] = S.evaluate([model], d, wide, te_g)[1]
            a, b = fit_platt(S.evaluate([model], d, wide, va_g)[1], y[va_g])
            p[k][te_g] = apply_platt(p_unc[k][te_g], a, b)
            calib.append({'variant': k, 'fold': f, 'slope': a, 'intercept': b, 'n_val_giants': len(va_g),
                          'n_val_giant_planets': int(y[va_g].sum())})
            if k == 'colossus3b':   # secondary: candidates with Gaia radii against the table's, same model
                ci = np.flatnonzero(cand_giant)
                for which, ctab in (('gaia', cand_tab_g), ('table', cand_ds['table'])):
                    cph = G.physics_features(ctab, cand_ds_t['local'], cand_ds_t['secondary'])
                    cw = np.hstack([pre.transform(ctab), sc.transform(cph)])
                    cand_sum[which][ci] += apply_platt(S.evaluate([model], cand_ds_t, cw, ci)[1], a, b)
            del model
            keras.backend.clear_session()
        if quick:
            print('quick check done (nothing saved, nothing shown)')
            return 0
    cg = cand_sum['gaia'][cand_giant] / 5
    ct = cand_sum['table'][cand_giant] / 5
    cand = {'n_giant_candidates': int(cand_giant.sum()), 'mean_score_gaia_radii': float(cg.mean()),
            'mean_score_table_radii': float(ct.mean()), 'share_over_05_gaia': float(np.mean(cg >= 0.5)),
            'share_over_05_table': float(np.mean(ct >= 0.5))}
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    np.savez(OUT_DIR / 'cv_oof.npz', names=ds['names'], y=y, prad_table=prad_t, prad_gaia=prad_g, fold=fold_of,
             p_star_gazer_3=p3, **{f'p_{k}': v for k, v in p.items()}, **{f'p_{k}_uncalibrated': v for k, v in p_unc.items()})
    result = analyse(y, groups, ds['names'], prad_t, prad_g, p3, p, p_unc, calib, timed, cand)
    text = json.dumps(result, indent=2)
    (OUT_DIR / 'analysis.json').write_text(text, encoding='utf-8')
    print(text)
    return 0


if __name__ == '__main__':
    sys.exit(main())
