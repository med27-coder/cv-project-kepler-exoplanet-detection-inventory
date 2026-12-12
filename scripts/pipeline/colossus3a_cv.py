"""Colossus 3a: the registered cross-validation (docs/star-gazer/COLOSSUS_3A_PREREGISTRATION.md).

    .venv\\Scripts\\python scripts\\pipeline\\colossus3a_cv.py            # many hours on a laptop CPU; resumes if stopped
    .venv\\Scripts\\python scripts\\pipeline\\colossus3a_cv.py --quick    # 1 epoch, first fold, nothing saved or shown

On new star-grouped folds (seed 2027), in every fold and with the same inner split and seed:
  - Star Gazer 3 (V3's hybrid network, 22 catalog inputs), the baseline, retrained so the comparison is paired;
  - Stage A: the same network with the 9 physics features (31 inputs), as in Colossus 2;
  - Stage B twice, from Stage A's weights, on the giant KOIs only: with class weights (Colossus 2's recipe, an
    ablation) and without (Colossus 3a);
  - Colossus 3a's probabilities calibrated by Platt scaling, fitted on the fold's inner validation giants.
Out-of-fold predictions go to results/colossus3a/cv_oof.npz, the registered endpoints to
results/colossus3a/analysis.json (git-ignored; committed only encrypted).
"""

import json
import sys

import numpy as np
import v3_1_cv as V31
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import StratifiedGroupKFold

from kepler_cnn import config as C
from kepler_cnn import giants as G
from kepler_cnn import star_gazer as S
from kepler_cnn import terms
from kepler_cnn.runtime import limit_tf_threads, low_priority
from kepler_cnn.training import fit_one, run_fingerprint

FOLD_SEED = 2027          # registered: never used before (V3, Colossus 1 and 2 used 42; Star Gazer 3.1 used 2026)
N_BOOT = 2000
MARGIN = 0.002            # non-inferiority: the combined system's accuracy no more than 0.2 points below V3's
OUT_DIR = C.PROJECT_ROOT / 'results' / 'colossus3a'
EPOCHS = 60               # V3's
FINE_TUNE_LR, FINE_TUNE_EPOCHS = 1e-5, 30   # Colossus 2's
ECE_BINS = 10
EPS = 1e-6


def logit(p):
    p = np.clip(np.asarray(p, dtype=float), EPS, 1 - EPS)
    return np.log(p / (1 - p))


def fit_platt(p_val, y_val):
    """Platt scaling: a logistic regression on the logit of the validation probabilities, (slope, intercept).
    Registered fallback: if the slope is not positive (it would reverse the ranking), no calibration (1, 0)."""
    if len(np.unique(y_val)) < 2:
        return 1.0, 0.0
    lr = LogisticRegression(C=1e6, max_iter=1000).fit(logit(p_val).reshape(-1, 1), y_val)
    a, b = float(lr.coef_[0, 0]), float(lr.intercept_[0])
    return (a, b) if a > 0 else (1.0, 0.0)


def apply_platt(p, a, b):
    return 1 / (1 + np.exp(-(a * logit(p) + b)))


def ece(p, y, bins=ECE_BINS):
    """Expected calibration error: equal-width bins, |mean probability - share of planets| weighted by bin size."""
    edges = np.linspace(0, 1, bins + 1)
    which = np.clip(np.digitize(p, edges[1:-1]), 0, bins - 1)
    return float(sum(abs(p[which == b].mean() - y[which == b].mean()) * np.mean(which == b)
                     for b in range(bins) if np.any(which == b)))


def analyse(y, prad, groups, p3, p_a, p_c2, p_c3u, p_c3, calib):
    giant = G.is_giant(prad)
    comb = {k: G.combine(prad, p3, p) for k, p in (('colossus2_recipe', p_c2), ('colossus3a_uncalibrated', p_c3u),
                                                   ('colossus3a', p_c3))}
    yg, p3g = y[giant], p3[giant]
    r3, r3a, fpr3, t3a = V31.giant_recalls(p3g, p_c3[giant], yg)
    acc3, acc_c3 = V31.accuracy(p3, y), V31.accuracy(comb['colossus3a'], y)
    rng = np.random.default_rng(FOLD_SEED)
    stars = np.unique(groups)
    rows_of = {s: np.flatnonzero(groups == s) for s in stars}
    d_giant, d_acc = [], []
    for _ in range(N_BOOT):   # paired bootstrap over stars, both endpoints from the same resample
        idx = np.concatenate([rows_of[s] for s in rng.choice(stars, len(stars), replace=True)])
        d_acc.append(V31.accuracy(comb['colossus3a'][idx], y[idx]) - V31.accuracy(p3[idx], y[idx]))
        g = idx[giant[idx]]
        if y[g].sum() and (y[g] == 0).sum():
            a, b, _, _ = V31.giant_recalls(p3[g], p_c3[g], y[g])
            d_giant.append(b - a)
    g_lo, g_hi = np.percentile(d_giant, [2.5, 97.5])
    a_lo, a_hi = np.percentile(d_acc, [2.5, 97.5])
    big = prad[giant] >= 15
    on_giants = {}
    for name, p in (('star_gazer_3', p3g), ('stage_a', p_a[giant]), ('colossus2_recipe', p_c2[giant]),
                    ('colossus3a_uncalibrated', p_c3u[giant]), ('colossus3a', p_c3[giant])):
        t = V31.threshold_at_fpr(p, yg, fpr3)
        on_giants[name] = {
            'auc': roc_auc_score(yg, p), 'brier': brier_score_loss(yg, p), 'ece': ece(p, yg),
            'fpr_at_05': float(np.mean(p[yg == 0] >= 0.5)), 'recall_at_05': float(np.mean(p[yg == 1] >= 0.5)),
            'recall_at_v3_fpr': float(np.mean(p[yg == 1] > t)),
            'recall_15plus_at_v3_fpr': float(np.mean(p[big & (yg == 1)] > t)) if (big & (yg == 1)).any() else None,
        }
    result = {
        'fold_seed': FOLD_SEED, 'n_kois': len(y), 'n_giants': int(giant.sum()), 'n_giant_planets': int(yg.sum()),
        'n_giant_planets_15plus': int((big & (yg == 1)).sum()),
        'primary': {
            'giants': {'v3_recall': r3, 'colossus3a_recall_at_v3_fpr': r3a, 'difference': r3a - r3,
                       'ci95': [float(g_lo), float(g_hi)], 'v3_fpr': fpr3, 'colossus3a_threshold': float(t3a),
                       'pass': bool(g_lo > 0), 'bootstrap_resamples': len(d_giant)},
            'non_inferiority': {'v3_accuracy': acc3, 'combined_accuracy': acc_c3, 'difference': acc_c3 - acc3,
                                'ci95': [float(a_lo), float(a_hi)], 'margin': -MARGIN, 'pass': bool(a_lo > -MARGIN)},
        },
        'secondary': {
            'overall_superiority': bool(a_lo > 0),
            'combined_accuracy_all': {'star_gazer_3': acc3, **{k: V31.accuracy(v, y) for k, v in comb.items()}},
            'on_giants': on_giants,
            'calibration_per_fold': calib,
        },
    }
    result['primary']['pass'] = result['primary']['giants']['pass'] and result['primary']['non_inferiority']['pass']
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
    prad = table.koi_prad.to_numpy(dtype=float)
    giant = G.is_giant(prad)
    physics = G.physics_features(table, ds['local'], ds['secondary'])
    outer = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=FOLD_SEED)
    p3, p_a, p_c2, p_c3u, p_c3 = (np.full(len(y), np.nan) for _ in range(5))
    fold_of = np.full(len(y), -1)
    calib = []
    epochs, ft_epochs = (1, 1) if quick else (EPOCHS, FINE_TUNE_EPOCHS)
    for k, (trainval, te) in enumerate(outer.split(np.zeros(len(y)), y, groups)):
        fold_of[te] = k
        seed = FOLD_SEED + k
        tr, va = S.split_train_val(y, groups, trainval, seed=seed)
        assert not set(groups[te]) & set(groups[trainval]), 'a star is in both train and test'
        tr_g, va_g, te_g = tr[giant[tr]], va[giant[va]], te[giant[te]]
        print(f'fold {k + 1}/5: train {len(tr)}  val {len(va)}  test {len(te)}  '
              f'(giants {len(tr_g)} / {len(va_g)} / {len(te_g)})', flush=True)
        pre = S.FeaturePreprocessor().fit(table.iloc[tr])
        base = pre.transform(table)
        wide = np.hstack([base, G.PhysicsScaler().fit(physics.iloc[tr]).transform(physics)])

        fp = None if quick else run_fingerprint(ds, tr, va, epochs, S.FEATURES)
        model, _ = fit_one('hybrid', ds, base, tr, va, epochs, seed, fingerprint=fp, tag='c3a_star_gazer_3')
        p3[te] = S.evaluate([model], ds, base, te)[1]
        del model
        keras.backend.clear_session()

        fp = None if quick else run_fingerprint(ds, tr, va, epochs, S.FEATURES + list(G.PHYSICS))
        model, _ = fit_one('hybrid', ds, wide, tr, va, epochs, seed, fingerprint=fp, tag='c3a_stage_a')
        p_a[te] = S.evaluate([model], ds, wide, te)[1]
        stage_a = model.get_weights()
        for class_weighted, out in ((True, p_c2), (False, p_c3u)):   # Stage B, from the same Stage A weights
            model.set_weights(stage_a)
            model.compile(optimizer=keras.optimizers.Adam(FINE_TUNE_LR), loss='binary_crossentropy',
                          metrics=['accuracy', keras.metrics.AUC(name='auc')])
            keras.utils.set_random_seed(seed)
            S.train(model, ds, wide, tr_g, va_g, epochs=ft_epochs, seed=seed, class_weighted=class_weighted)
            out[te_g] = S.evaluate([model], ds, wide, te_g)[1]
            if not class_weighted:
                a, b = fit_platt(S.evaluate([model], ds, wide, va_g)[1], y[va_g])
                p_c3[te_g] = apply_platt(p_c3u[te_g], a, b)
                calib.append({'fold': k, 'slope': a, 'intercept': b, 'n_val_giants': len(va_g),
                              'n_val_giant_planets': int(y[va_g].sum())})
        del model
        keras.backend.clear_session()
        if quick:
            print('quick check done (nothing saved, nothing shown)')
            return 0
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    np.savez(OUT_DIR / 'cv_oof.npz', names=ds['names'], y=y, prad=prad, fold=fold_of, p_star_gazer_3=p3,
             p_stage_a=p_a, p_colossus2_recipe=p_c2, p_colossus3a_uncalibrated=p_c3u, p_colossus3a=p_c3)
    result = analyse(y, prad, groups, p3, p_a, p_c2, p_c3u, p_c3, calib)
    text = json.dumps(result, indent=2)
    (OUT_DIR / 'analysis.json').write_text(text, encoding='utf-8')
    print(text)
    return 0


if __name__ == '__main__':
    sys.exit(main())
