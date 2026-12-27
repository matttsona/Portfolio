"""The race of the lesson "XGBoost, LightGBM e CatBoost": the real libraries on two tables, many draws, saved in race.json.

    python -I race.py [minutes]        (it goes on from where it stopped; run it again until it says "done")
    python -I race.py times            (only the times with default settings, one after the other, saved apart)

Versions: Python 3.13, xgboost 3.5.0, lightgbm 4.7.0, catboost 1.2.10, scikit-learn 1.10.0, numpy 2.5.5, pandas 3.1.2.

Every draw cuts the rows in three: 60% to learn from, 20% to choose and to stop with, 20% to judge. All get the same rows.
- "default": each library as it comes, on the 60%.
- "tuned": ten attempts each. The first keeps the library's own settings, the other nine are drawn, and are the same nine
  for all: share of each tree, leaves of a tree, price on the answers, share of the columns. In every attempt trees are
  added until 50 in a row bring no new lowest error on the 20% set aside, 3000 at most. The attempt with the lowest error
  there is judged on the last 20%.
- "other": one thing changed in a library's default settings, to see what that thing alone does.
"""
import json
import os
import platform
import subprocess
import sys
import tempfile
import time
import warnings
from pathlib import Path

THREADS = 4
os.environ["OMP_NUM_THREADS"] = str(THREADS)

import catboost  # noqa: E402
import lightgbm  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import sklearn  # noqa: E402
import xgboost  # noqa: E402
from sklearn.ensemble import HistGradientBoostingRegressor  # noqa: E402
from sklearn.model_selection import KFold  # noqa: E402
from sklearn.preprocessing import TargetEncoder  # noqa: E402

warnings.filterwarnings("ignore")
HERE = Path(__file__).resolve().parent
OUT = HERE / "race.json"
DRAWS, ATTEMPTS, MOST, PATIENCE = 20, 10, 3000, 50
VERSIONS = {"python": platform.python_version(), "xgboost": xgboost.__version__, "lightgbm": lightgbm.__version__, "catboost": catboost.__version__, "scikit-learn": sklearn.__version__, "numpy": np.__version__, "pandas": pd.__version__}


def table(name):
    file = json.loads((HERE / f"{name}.json").read_text("utf-8"))
    data = pd.DataFrame(file["rows"], columns=file["columns"])
    names = list(file.get("names", {}))
    y = data.pop(file["columns"][-1]).to_numpy(float)
    data = data.astype({column: float for column in data.columns if column not in names})
    return data, y, names


def parts(n, draw):
    order = np.random.default_rng(draw).permutation(n)
    first, second = int(0.6 * n), int(0.8 * n)
    return order[:first], order[first:second], order[second:]


def drawn(draw):
    """The nine settings of this draw, the same for all."""
    random = np.random.default_rng(1000 + draw)
    return [{
        "share": float(0.03 * 10 ** random.uniform()),
        "levels": int(random.integers(3, 9)),
        "price": float(10 ** random.uniform(-1, 2)),
        "columns": float(random.uniform(0.5, 1)),
    } for _ in range(ATTEMPTS - 1)]


def rmse(a, b):
    return float(np.sqrt(np.mean((a - b) ** 2)))


def as_categories(x, names):
    return x.astype({name: "category" for name in names})


def as_words(x, names):
    return x.astype({name: "int64" for name in names}).astype({name: "str" for name in names})


def as_numbers(x, y, training, names):
    """Names written as means of the answers, each fifth of the rows with those of the other four (scikit-learn)."""
    x = x.copy()
    for name in names:
        coder = TargetEncoder(target_type="continuous", cv=KFold(5, shuffle=True, random_state=0))
        numbers = np.empty(len(x))
        numbers[training] = coder.fit_transform(x.loc[training, [name]], y[training])[:, 0]
        others = np.setdiff1d(np.arange(len(x)), training)
        numbers[others] = coder.transform(x.loc[others, [name]])[:, 0]
        x[name] = numbers
    return x


# Each way: learn on `a`, with `v` to stop (or None: as it comes), then the answers on `v` and on `t`, and the trees kept.
def xgb(x, y, a, v, t, names, setting=None, **more):
    x = as_categories(x, names)
    if setting:
        more.update(learning_rate=setting["share"], max_depth=setting["levels"], reg_lambda=setting["price"], colsample_bytree=setting["columns"])
    if v is None:
        model = xgboost.XGBRegressor(n_jobs=THREADS, enable_categorical=True, **more)
        return lambda: model.fit(x.iloc[a], y[a]), lambda rows: model.predict(x.iloc[rows]), lambda: model.get_booster().num_boosted_rounds()
    model = xgboost.XGBRegressor(n_jobs=THREADS, enable_categorical=True, n_estimators=MOST, early_stopping_rounds=PATIENCE, **more)
    return lambda: model.fit(x.iloc[a], y[a], eval_set=[(x.iloc[v], y[v])], verbose=False), lambda rows: model.predict(x.iloc[rows]), lambda: model.best_iteration + 1


def lgb(x, y, a, v, t, names, setting=None, **more):
    x = as_categories(x, names)
    if setting:
        more.update(learning_rate=setting["share"], num_leaves=2 ** setting["levels"], reg_lambda=setting["price"], colsample_bytree=setting["columns"])
    if v is None:
        model = lightgbm.LGBMRegressor(n_jobs=THREADS, verbose=-1, **more)
        return lambda: model.fit(x.iloc[a], y[a]), lambda rows: model.predict(x.iloc[rows]), lambda: model.n_estimators_
    model = lightgbm.LGBMRegressor(n_jobs=THREADS, verbose=-1, n_estimators=MOST, **more)
    return lambda: model.fit(x.iloc[a], y[a], eval_X=x.iloc[v], eval_y=y[v], callbacks=[lightgbm.early_stopping(PATIENCE, verbose=False)]), lambda rows: model.predict(x.iloc[rows]), lambda: model.best_iteration_


def cat(x, y, a, v, t, names, setting=None, **more):
    x = as_words(x, names)
    if setting:
        more.update(learning_rate=setting["share"], depth=setting["levels"], l2_leaf_reg=setting["price"], rsm=setting["columns"])
    if v is not None:
        more["iterations"] = MOST
    model = catboost.CatBoostRegressor(thread_count=THREADS, verbose=0, allow_writing_files=False, cat_features=names, **more)
    if v is None:
        return lambda: model.fit(x.iloc[a], y[a]), lambda rows: model.predict(x.iloc[rows]), lambda: model.tree_count_
    return lambda: model.fit(x.iloc[a], y[a], eval_set=(x.iloc[v], y[v]), early_stopping_rounds=PATIENCE), lambda rows: model.predict(x.iloc[rows]), lambda: model.tree_count_


def hist(x, y, a, v, t, names, setting=None, **more):
    # (It takes at most 255 names in a column: the cities are written as numbers first.)
    many = [name for name in names if x[name].nunique() > 255]
    started = time.perf_counter()
    x = as_categories(as_numbers(x, y, a, many), [name for name in names if name not in many])
    writing = time.perf_counter() - started
    if setting:
        more.update(learning_rate=setting["share"], max_leaf_nodes=2 ** setting["levels"], l2_regularization=setting["price"], max_features=setting["columns"])
    kept = {}
    if v is None:
        model = HistGradientBoostingRegressor(random_state=0, **more)
        return lambda: model.fit(x.iloc[a], y[a]), lambda rows: model.predict(x.iloc[rows]), lambda: model.n_iter_, writing
    model = HistGradientBoostingRegressor(random_state=0, max_iter=MOST, early_stopping=True, n_iter_no_change=PATIENCE, tol=0, **more)

    def learn():
        model.fit(x.iloc[a], y[a], X_val=x.iloc[v], y_val=y[v])
        # (It keeps the trees grown while waiting: we go back to the lowest error, as the others do.)
        kept["trees"] = 1 + int(np.argmin([rmse(answers, y[v]) for answers in model.staged_predict(x.iloc[v])]))

    def answer(rows):
        for trees, answers in enumerate(model.staged_predict(x.iloc[rows]), 1):
            if trees == kept["trees"]:
                return answers
    return learn, answer, lambda: kept["trees"], writing


WAYS = {"xgboost": xgb, "lightgbm": lgb, "catboost": cat, "sklearn": hist}


def run(way, x, y, a, v, t, names, setting=None, **more):
    learn, answer, trees, *writing = WAYS[way](x, y, a, v, t, names, setting, **more)
    started = time.perf_counter()
    learn()
    seconds = time.perf_counter() - started + sum(writing)
    return {"fresh": round(rmse(answer(t), y[t]), 4), "aside": None if v is None else round(rmse(answer(v), y[v]), 4), "trees": int(trees()), "seconds": round(seconds, 3)}


def ours(name, x, y, a, v, t, names, setting=None):
    setting = setting or {"share": 0.1, "levels": 5, "price": 1}
    job = {
        "table": f"./{name}.json", "names": [x.columns.get_loc(one) for one in names], "answer": len(x.columns),
        "training": a.tolist(), "aside": (t if v is None else v).tolist(), "fresh": t.tolist(),
        "settings": {"share": setting["share"], "leaves": 2 ** setting["levels"], "price": setting["price"], "growth": "level", "most": 255, "trees": 100 if v is None else MOST, "patience": MOST if v is None else PATIENCE},
    }
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "job.json"
        path.write_text(json.dumps(job))
        said = json.loads(subprocess.run(["node", str(HERE / "ours.ts"), str(path)], capture_output=True, text=True, check=True).stdout)
    if v is None:  # (as it comes: a hundred trees, no looking at the best moment)
        return {"fresh": round(said["last"], 4), "aside": None, "trees": 100, "seconds": round(said["seconds"], 3)}
    return {"fresh": round(said["fresh"], 4), "aside": round(said["aside"], 4), "trees": said["trees"], "seconds": round(said["seconds"], 3)}


OTHERS = {
    "xgboost, names in groups": ("rent", "xgboost", {"max_cat_to_onehot": 4}),
    "lightgbm, fewer rows": (None, "lightgbm", {"data_sample_strategy": "goss"}),
    "lightgbm, trusting small cities": ("rent", "lightgbm", {"cat_smooth": 1}),
    "xgboost, city as a number": ("rent", "xgboost", "city"),
    "lightgbm, city as a number": ("rent", "lightgbm", "city"),
    **{f"{way}, no city": ("rent", way, "none") for way in WAYS},
    "xgboost, share 0.1": ("plant", "xgboost", {"learning_rate": 0.1}),
    "lightgbm, share 0.3": ("plant", "lightgbm", {"learning_rate": 0.3}),
    "sklearn, share 0.3": ("plant", "sklearn", {"learning_rate": 0.3}),
    "ours, share 0.3": ("plant", "ours", {"share": 0.3, "levels": 5, "price": 1}),
    "catboost, share 0.3, 100 trees": ("plant", "catboost", {"learning_rate": 0.3, "iterations": 100}),
}


def jobs():
    """Everything there is to do, the slowest last."""
    for draw in range(DRAWS):
        for name in ["rent", "plant"]:
            for way in ["mean", *WAYS, "ours"]:
                yield name, "default", way, draw, None
            for other, (only, _, _) in OTHERS.items():
                if only in (None, name):
                    yield name, "other", other, draw, None
    for draw in range(DRAWS):
        for name in ["plant", "rent"]:
            for attempt in range(ATTEMPTS):
                for way in [*WAYS, "ours"]:
                    yield name, "tuned", way, draw, attempt


def do(name, kind, way, draw, attempt):
    x, y, names = TABLES[name]
    a, v, t = parts(len(y), draw)
    if way == "mean":  # (no learning at all: the same answer for every row)
        return {"fresh": round(rmse(y[a].mean(), y[t]), 4)}
    if kind == "other":
        _, base, change = OTHERS[way]
        if change == "city":
            return run(base, as_numbers(x, y, a, ["city"]), y, a, None, t, [one for one in names if one != "city"])
        if change == "none":
            return run(base, x.drop(columns="city"), y, a, None, t, [one for one in names if one != "city"])
        if base == "ours":
            return ours(name, x, y, a, None, t, names, change)
        return run(base, x, y, a, None, t, names, **change)
    setting = drawn(draw)[attempt - 1] if attempt else None
    v = v if kind == "tuned" else None
    return ours(name, x, y, a, v, t, names, setting) if way == "ours" else run(way, x, y, a, v, t, names, setting)


def save(path, results):
    lines = ",\n".join(f'  {json.dumps(key)}: {json.dumps(value)}' for key, value in results.items())
    path.write_bytes(f'{{\n"versions": {json.dumps(VERSIONS)},\n"threads": {THREADS},\n"results": {{\n{lines}\n}}\n}}\n'.encode("utf-8"))


TABLES = {name: table(name) for name in ["rent", "plant"]}
if __name__ == "__main__":
    if sys.argv[1:] == ["times"]:
        times = {}
        for draw in range(5):
            for name in TABLES:
                for way in [*WAYS, "ours"]:
                    times.setdefault(f"{name} {way}", []).append(do(name, "default", way, draw, None)["seconds"])
        save(HERE / "times.json", times)
        sys.exit()
    minutes, started = float(sys.argv[1]) if len(sys.argv) > 1 else 1e9, time.time()
    results = json.loads(OUT.read_text("utf-8"))["results"] if OUT.exists() else {}
    for job in jobs():
        key = " / ".join(str(part) for part in job if part is not None)
        if key in results:
            continue
        if time.time() - started > 60 * minutes:
            print("to go on:", key)
            sys.exit(1)
        results[key] = do(*job)
        print(key, results[key], flush=True)
        save(OUT, results)
    print("done")
