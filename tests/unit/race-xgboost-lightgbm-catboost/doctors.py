"""The exercise "which" of the lesson "XGBoost, LightGBM e CatBoost", tried: 3000 made-up doctors, six or seven visits of each
to learn from, one more to judge. RMSE of LightGBM as it comes, trusting rare names, with twice the trees, and with the doctor
written as a number by fifths. Five draws, saved in doctors.json:

    python -I doctors.py
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor

sys.path.insert(0, str(Path(__file__).resolve().parent))
from race import as_numbers, rmse  # noqa: E402  (the same encoding as in the race)

DOCTORS = 3000


def drawn(seed):
    random = np.random.default_rng(seed)
    doctor = np.repeat(np.arange(DOCTORS), random.integers(6, 8, DOCTORS) + 1)
    size = random.uniform(30, 150, len(doctor))
    y = 0.1 * size + random.normal(0, 4, DOCTORS)[doctor] + random.normal(0, 2, len(doctor))
    first = np.r_[True, doctor[1:] != doctor[:-1]]
    return pd.DataFrame({"size": size, "doctor": doctor}), y, np.flatnonzero(~first), np.flatnonzero(first)


def error(x, y, training, fresh, **settings):
    return round(rmse(LGBMRegressor(n_jobs=4, verbose=-1, **settings).fit(x.iloc[training], y[training]).predict(x.iloc[fresh]), y[fresh]), 4)


results = {"default": [], "cat_smooth 1": [], "200 trees": [], "by fifths": []}
for seed in range(5):
    x, y, training, fresh = drawn(seed)
    names = x.astype({"doctor": "category"})
    results["default"].append(error(names, y, training, fresh))
    results["cat_smooth 1"].append(error(names, y, training, fresh, cat_smooth=1))
    results["200 trees"].append(error(names, y, training, fresh, n_estimators=200))
    results["by fifths"].append(error(as_numbers(x, y, training, ["doctor"]), y, training, fresh))
Path(__file__).with_name("doctors.json").write_bytes((json.dumps(results, indent=1).replace("\n  ", " ").replace("\n ]", " ]") + "\n").encode("utf-8"))
print(results)
