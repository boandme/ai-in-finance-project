"""
Health-cost cushion model: the distribution of a person's out-of-pocket medical spending in a year, from MEPS.

Data: MEPS Household Component full-year consolidated files (AHRQ, public use): 2021 (h233), 2022 (h243), 2023 (h251).
Outcome: TOTSLFyy = total paid by the person or family out of pocket for health care in the year (excludes premiums and
over-the-counter purchases). Every estimate uses the MEPS person weight PERWTyyF.

Design (no look-ahead):
  * model selection on train=2021, validation=2022
  * final, untouched test: train=2021+2022, test=2023
  * the deployed model is refit on 2022+2023 with the chosen settings

Usage: python3 scripts/train.py <folder with h233.dta h243.dta h251.dta>
"""
import json, os, sys
import numpy as np, pandas as pd
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import HistGradientBoostingRegressor

FILES = {2021: "h233.dta", 2022: "h243.dta", 2023: "h251.dta"}
LEVELS = [0.05, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.925, 0.95, 0.975, 0.99]
TAUS = [0.5, 0.75, 0.9, 0.95]
CONDS = ["HIBPDX", "CHDDX", "STRKDX", "EMPHDX", "CHOLDX", "CANCERDX", "DIABDX_M18", "ARTHDX", "ASTHDX"]
COND_NAMES = {"HIBPDX": "high blood pressure", "CHDDX": "coronary heart disease", "STRKDX": "stroke", "EMPHDX": "emphysema",
              "CHOLDX": "high cholesterol", "CANCERDX": "cancer", "DIABDX_M18": "diabetes", "ARTHDX": "arthritis", "ASTHDX": "asthma"}
FEATURES = ["age", "female", "region", "income", "cov_private", "cov_medicare", "cov_public", "cov_uninsured",
            "health", "mental", "n_cond"] + [f"c_{c}" for c in CONDS]

def first_valid(df, cols):
    out = pd.Series(np.nan, index=df.index)
    for c in cols:
        v = df[c].where(df[c] > 0)
        out = out.fillna(v)
    return out

def load(folder, year):
    import pyreadstat
    y = str(year)[2:]
    cols = ["DUPERSID", f"AGE{y}X", "AGELAST", "SEX", f"REGION{y}", f"POVCAT{y}", f"INSCOV{y}", f"MCARE{y}", f"MCAID{y}",
            "RTHLTH31", "RTHLTH42", "RTHLTH53", "MNHLTH31", "MNHLTH42", "MNHLTH53", *CONDS, f"TOTSLF{y}", f"PERWT{y}F"]
    df, _ = pyreadstat.read_dta(os.path.join(folder, FILES[year]), usecols=cols)
    d = pd.DataFrame(index=df.index)
    d["year"] = year
    age = df[f"AGE{y}X"].where(df[f"AGE{y}X"] >= 0, df["AGELAST"])
    d["age"] = age.clip(0, 85)
    d["female"] = (df["SEX"] == 2).astype(int)
    d["region"] = df[f"REGION{y}"].where(df[f"REGION{y}"] > 0, 3)
    d["income"] = df[f"POVCAT{y}"]
    medicare = df[f"MCARE{y}"] == 1
    ins = df[f"INSCOV{y}"]
    d["cov_medicare"] = medicare.astype(int)
    d["cov_private"] = ((ins == 1) & ~medicare).astype(int)
    d["cov_public"] = ((ins == 2) & ~medicare).astype(int)
    d["cov_uninsured"] = (ins == 3).astype(int)
    d["health"] = first_valid(df, ["RTHLTH53", "RTHLTH42", "RTHLTH31"]).fillna(3)
    d["mental"] = first_valid(df, ["MNHLTH53", "MNHLTH42", "MNHLTH31"]).fillna(3)
    for c in CONDS:
        d[f"c_{c}"] = (df[c] == 1).astype(int)
    d["n_cond"] = d[[f"c_{c}" for c in CONDS]].sum(axis=1)
    d["oop"] = df[f"TOTSLF{y}"].clip(lower=0)
    d["w"] = df[f"PERWT{y}F"]
    return d[d["w"] > 0].reset_index(drop=True)

def wquantile(x, w, qs):
    o = np.argsort(x); x, w = np.asarray(x)[o], np.asarray(w)[o]
    c = np.cumsum(w) / w.sum()
    return np.array([x[min(np.searchsorted(c, q), len(x) - 1)] for q in qs])

def pinball(y, q, tau, w):
    d = y - q
    return float(np.sum(w * np.maximum(tau * d, (tau - 1) * d)) / np.sum(w))

def coverage(y, q, w):
    return float(np.sum(w * (y <= q)) / np.sum(w))

# ---------- models: each returns predict(df) -> array (n, len(LEVELS)) of quantiles ----------

def m_unconditional(tr):
    qs = wquantile(tr.oop, tr.w, LEVELS)
    return lambda df: np.tile(qs, (len(df), 1))

def cells(df):
    band = pd.cut(df.age, [-1, 17, 34, 49, 64, 200], labels=False)
    cov = df.cov_private * 1 + df.cov_medicare * 2 + df.cov_public * 3 + df.cov_uninsured * 4
    return band.astype(int) * 10 + cov.astype(int)

def m_cells(tr):
    """Typical calculator: quantiles by age band x coverage type."""
    k = cells(tr)
    table = {key: wquantile(g.oop, g.w, LEVELS) for key, g in tr.groupby(k)}
    glob = wquantile(tr.oop, tr.w, LEVELS)
    return lambda df: np.array([table.get(key, glob) for key in cells(df)])

def fit_tree(tr, depth, leaf):
    t = DecisionTreeRegressor(max_depth=depth, min_weight_fraction_leaf=leaf, random_state=0)
    t.fit(tr[FEATURES], np.log1p(tr.oop), sample_weight=tr.w)
    ids = t.apply(tr[FEATURES])
    leaves = {}
    rng_leaf = np.random.default_rng(1)
    for lid in np.unique(ids):
        m = ids == lid
        yy, ww = tr.oop.values[m], tr.w.values[m]
        bs = [wquantile(yy[k], ww[k], [0.9])[0] for k in (rng_leaf.integers(0, len(yy), len(yy)) for _ in range(200))]
        leaves[int(lid)] = {"p90lo": float(np.percentile(bs, 2.5)), "p90hi": float(np.percentile(bs, 97.5)),"q": wquantile(tr.oop[m], tr.w[m], LEVELS), "n": int(m.sum()), "wsum": float(tr.w[m].sum()),
                            "pzero": float(tr.w[m][tr.oop[m] <= 0].sum() / tr.w[m].sum()), "mean": float(np.average(tr.oop[m], weights=tr.w[m]))}
    return t, leaves

def m_tree(tr, depth=7, leaf=0.004):
    t, leaves = fit_tree(tr, depth, leaf)
    return lambda df: np.array([leaves[int(i)]["q"] for i in t.apply(df[FEATURES])])

def m_gbm(tr):
    """Benchmark: one gradient-boosted quantile model per evaluated level (log scale)."""
    models = {}
    for tau in TAUS:
        g = HistGradientBoostingRegressor(loss="quantile", quantile=tau, max_iter=300, learning_rate=0.05, max_leaf_nodes=31,
                                          min_samples_leaf=100, random_state=0)
        g.fit(tr[FEATURES], np.log1p(tr.oop), sample_weight=tr.w)
        models[tau] = g
    def pred(df):
        out = np.zeros((len(df), len(LEVELS)))
        for tau, g in models.items():
            out[:, LEVELS.index(tau)] = np.expm1(g.predict(df[FEATURES])).clip(0)
        return out
    return pred

def evaluate(pred, te):
    Q = pred(te)
    res = {}
    for tau in TAUS:
        q = Q[:, LEVELS.index(tau)]
        res[str(tau)] = {"pinball": round(pinball(te.oop.values, q, tau, te.w.values), 2),
                         "coverage": round(coverage(te.oop.values, q, te.w.values), 4),
                         "meanCushion": round(float(np.average(q, weights=te.w)), 0)}
    return res

def main(folder):
    data = {y: load(folder, y) for y in FILES}
    for y, d in data.items():
        print(y, len(d), "weighted mean OOP", round(np.average(d.oop, weights=d.w)), "P90", wquantile(d.oop, d.w, [0.9])[0])
    out = {"levels": LEVELS, "taus": TAUS, "years": {str(y): {"n": len(d), "meanOOP": round(float(np.average(d.oop, weights=d.w))),
            "p50": float(wquantile(d.oop, d.w, [0.5])[0]), "p90": float(wquantile(d.oop, d.w, [0.9])[0]), "p99": float(wquantile(d.oop, d.w, [0.99])[0])} for y, d in data.items()}}

    # 1. model selection: train 2021, validate 2022
    tr, va = data[2021], data[2022]
    grid = []
    for depth in [4, 5, 6, 7, 8, 10]:
        for leaf in [0.002, 0.004, 0.008, 0.015]:
            r = evaluate(m_tree(tr, depth, leaf), va)
            score = sum(r[str(t)]["pinball"] for t in TAUS)
            grid.append({"depth": depth, "leaf": leaf, "score": round(score, 2), "cov90": r["0.9"]["coverage"]})
    grid.sort(key=lambda g: g["score"])
    best = grid[0]
    print("best tree", best)
    out["selection"] = {"train": 2021, "validate": 2022, "grid": grid[:8], "chosen": best}

    # 2. final test: train 2021+2022, test 2023 (never used before this point)
    trf = pd.concat([data[2021], data[2022]], ignore_index=True)
    te = data[2023]
    preds = {"Everyone the same (unconditional quantiles)": m_unconditional(trf), "Age band x coverage table": m_cells(trf),
             "Cushion model (distribution tree)": m_tree(trf, best["depth"], best["leaf"]),
             "Gradient boosting, one model per quantile (benchmark)": m_gbm(trf)}
    out["test"] = {"train": [2021, 2022], "test": 2023, "nTest": len(te), "models": {k: evaluate(f, te) for k, f in preds.items()}}
    # paired bootstrap of the improvement in 90th-percentile pinball loss (resampling people in the test year)
    Q = {k: f(te)[:, LEVELS.index(0.9)] for k, f in preds.items()}
    y, w = te.oop.values, te.w.values
    def pl(q, idx):
        d = y[idx] - q[idx]
        return np.sum(w[idx] * np.maximum(0.9 * d, -0.1 * d)) / np.sum(w[idx])
    rng = np.random.default_rng(0)
    tree = "Cushion model (distribution tree)"
    boot = {}
    for other in ["Everyone the same (unconditional quantiles)", "Age band x coverage table", "Gradient boosting, one model per quantile (benchmark)"]:
        diffs = []
        for _ in range(500):
            idx = rng.integers(0, len(y), len(y))
            diffs.append((pl(Q[tree], idx) - pl(Q[other], idx)) / pl(Q[other], idx) * 100)
        boot[other] = {"meanPct": round(float(np.mean(diffs)), 2), "lo": round(float(np.percentile(diffs, 2.5)), 2), "hi": round(float(np.percentile(diffs, 97.5)), 2)}
    out["bootstrapP90"] = boot
    # price-index experiment: restate training dollars in 2023 prices with the CPI for medical care (BLS series
    # CUSR0000SAM via FRED CPIMEDSL, annual averages of monthly values) and re-test
    cpi = {2021: 525.265, 2022: 546.551, 2023: 549.085}
    trc = trf.copy(); trc["oop"] = trc.apply(lambda r: r.oop * cpi[2023] / cpi[int(r.year)], axis=1)
    rc = evaluate(m_tree(trc, best["depth"], best["leaf"]), te)
    out["cpiExperiment"] = {"cpi": cpi, "cov90": rc["0.9"]["coverage"], "pinball90": rc["0.9"]["pinball"],
                            "meanOOPgrowth2022to2023": round((data[2023].oop @ data[2023].w / data[2023].w.sum()) / (data[2022].oop @ data[2022].w / data[2022].w.sum()) - 1, 4),
                            "cpiGrowth2022to2023": round(cpi[2023] / cpi[2022] - 1, 4)}
    print("cpi experiment", out["cpiExperiment"])
    qt = Q[tree]
    out["cushionSpread"] = {"p10": float(wquantile(qt, w, [0.1])[0]), "p50": float(wquantile(qt, w, [0.5])[0]), "p90": float(wquantile(qt, w, [0.9])[0])}
    print("bootstrap", boot, "spread", out["cushionSpread"])
    # calibration of the tree on 2023 across all levels
    Qt = m_tree(trf, best["depth"], best["leaf"])(te)
    out["calibration"] = [{"level": l, "observed": round(coverage(te.oop.values, Qt[:, i], te.w.values), 4)} for i, l in enumerate(LEVELS)]
    # calibration by subgroup at P90
    sub = {}
    for name, m in {"Uninsured": te.cov_uninsured == 1, "Medicare": te.cov_medicare == 1, "Private": te.cov_private == 1,
                    "Medicaid/other public": te.cov_public == 1, "Age 65+": te.age >= 65, "Under 18": te.age < 18,
                    "3+ conditions": te.n_cond >= 3, "Poor/near poor income": te.income <= 2}.items():
        mm = m.values
        sub[name] = {"n": int(mm.sum()), "cov90": round(coverage(te.oop.values[mm], Qt[mm, LEVELS.index(0.9)], te.w.values[mm]), 3)}
    out["subgroups"] = sub
    for k, v in out["test"]["models"].items():
        print(k, v)

    # 3. deployed model: refit on 2022+2023
    dep = pd.concat([data[2022], data[2023]], ignore_index=True)
    t, leaves = fit_tree(dep, best["depth"], best["leaf"])
    tr_ = t.tree_
    nodes = []
    for i in range(tr_.node_count):
        if tr_.children_left[i] == -1:
            L = leaves[i]
            nodes.append({"leaf": True, "q": [round(float(x), 2) for x in L["q"]], "p90ci": [round(L["p90lo"]), round(L["p90hi"])], "n": L["n"], "pzero": round(L["pzero"], 4), "mean": round(L["mean"], 2),
                          "share": round(L["wsum"] / float(dep.w.sum()), 5)})
        else:
            nodes.append({"leaf": False, "f": FEATURES[tr_.feature[i]], "t": round(float(tr_.threshold[i]), 4), "l": int(tr_.children_left[i]), "r": int(tr_.children_right[i])})
    imp = dict(sorted(zip(FEATURES, t.feature_importances_), key=lambda x: -x[1]))
    model = {"trainedOn": [2022, 2023], "levels": LEVELS, "features": FEATURES, "conditions": COND_NAMES, "depth": best["depth"],
             "minLeafShare": best["leaf"], "nodes": nodes, "nLeaves": len(leaves), "importance": {k: round(float(v), 4) for k, v in imp.items()},
             "population": {"q": [round(float(x), 2) for x in wquantile(dep.oop, dep.w, LEVELS)], "pzero": round(float(dep.w[dep.oop <= 0].sum() / dep.w.sum()), 4), "p50": float(wquantile(dep.oop, dep.w, [0.5])[0]), "p90": float(wquantile(dep.oop, dep.w, [0.9])[0]), "mean": float(np.average(dep.oop, weights=dep.w))}}
    os.makedirs("model", exist_ok=True)
    json.dump(model, open("model/cushion-tree.json", "w"), separators=(",", ":"))
    json.dump(out, open("model/evaluation.json", "w"), indent=1)
    # sample data for the repository: 300 random 2023 records, features and outcome only (MEPS public use file)
    smp = te.sample(300, random_state=1)[["year"] + FEATURES + ["oop", "w"]].copy()
    smp["leaf_deployed"] = t.apply(smp[FEATURES])
    smp.to_csv("data/sample_meps_2023.csv", index=False)
    print("leaves", len(leaves), "importance", list(imp.items())[:6])

if __name__ == "__main__":
    main(sys.argv[1])
