# The counts of the lesson "La PCA" that need a library or the whole archive: handwritten digits recognised from 64 columns
# or from a few directions, over 200 splits (and 200 others, to see how much a number moves), and the directions of the
# twelve months on every station of the archive. The sixty cities and the penguins of the lesson are worked out again here,
# with NumPy and scikit-learn: the test compares them with the lesson's own code. Run it after a change of the lesson's program, with the libraries it names:
# python -I tests/unit/counts-pca.py <wmo_normals_9120_TAVG_min24.csv> (about two minutes; the file's address is in the
# lesson's data/cities.json). It writes the JSON beside it.
import csv
import json
import platform
import sys
from pathlib import Path

import numpy as np
import sklearn
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline

SPLITS, SEEN, KEPT = 200, 900, [2, 5, 10, 20]
X, y = load_digits(return_X_y=True)


def wrong(seed):
    X_seen, X_new, y_seen, y_new = train_test_split(X, y, train_size=SEEN, stratify=y, random_state=seed)
    counts = []
    for count in KEPT:  # the directions are learnt from the cases seen alone
        model = make_pipeline(PCA(count, random_state=0), KNeighborsClassifier(5)).fit(X_seen, y_seen)
        counts.append(int((model.predict(X_new) != y_new).sum()))
    widest = np.argsort(X_seen.var(axis=0))[::-1]  # some of the columns as they are: those that vary most
    for columns in (widest[:20], slice(None), widest[:30]):
        model = KNeighborsClassifier(5).fit(X_seen[:, columns], y_seen)
        counts.append(int((model.predict(X_new[:, columns]) != y_new).sum()))
    held = PCA(20, random_state=0).fit(X_seen).explained_variance_ratio_.sum()
    return counts, float(held)


def summary(seeds):
    drawn = [wrong(seed) for seed in seeds]
    rows, held = np.array([counts for counts, _ in drawn]), np.array([share for _, share in drawn])
    twenty, all_columns = rows[:, 3], rows[:, 5]
    return {
        "first": rows[0].tolist(), "means": rows.mean(axis=0).round(3).tolist(), "medians": np.median(rows, axis=0).tolist(),
        "twentyWins": int((twenty < all_columns).sum()), "allWins": int((twenty > all_columns).sum()),
        "heldByTwenty": [round(float(value), 4) for value in (held.min(), held.mean(), held.max())],
    }


stations = np.array([[float(value) for value in row[9:21]] for row in list(csv.reader(open(sys.argv[1], encoding="latin-1")))[1:]])
stations = stations[(stations > -90).all(axis=1)]
months = PCA().fit(stations)
rebuilt = PCA(2).fit(stations)
gap = np.abs(rebuilt.inverse_transform(rebuilt.transform(stations)) - stations)

DATA = Path(__file__).resolve().parents[2] / "src/contents/learn/lessons"


def angle_of(rows):
    x, y = PCA(1).fit(rows).components_[0]
    return float(np.degrees(np.arctan2(y, x)) % 180)


def rounded(values, digits=4):
    return np.asarray(values, dtype=float).round(digits).tolist()


cities = json.loads((DATA / "pca/data/cities.json").read_text(encoding="utf-8"))["cities"]
year = np.array([city["months"] for city in cities])
gaps = [np.abs(year - year.mean(axis=0)).mean()]
for count in range(1, 13):
    kept = PCA(count, svd_solver="full").fit(year)
    gaps.append(np.abs(kept.inverse_transform(kept.transform(year)) - year).mean())
two = year[:, [0, 3]]
comma = two.copy()
comma[[city["en"] for city in cities].index("Bogotá"), 1] *= 10
whole_year = PCA().fit(year)

birds = json.loads((DATA / "pca/data/penguins.json").read_text(encoding="utf-8"))
species = json.loads((DATA / "svm/data/penguins.json").read_text(encoding="utf-8"))["species"]
bodies = np.array([birds[name] for name in ("bill", "depth", "flipper", "mass")], dtype=float).T
male, gentoo = (np.array([letter == wanted for letter in letters]) for letters, wanted in ((birds["sex"], "M"), (species, "G")))
common = (bodies - bodies.mean(axis=0)) / bodies.std(axis=0)
scales = {"grams": bodies, "kilos": bodies / [1, 1, 1, 1000], "common": common, "metres": bodies / [1, 1, 1000, 1000]}


def fewest(group, degrees):
    # every cut between two different shadows, either side up
    shadows = common[:, [1, 3]] @ [np.cos(np.radians(degrees)), np.sin(np.radians(degrees))]
    cuts = [-np.inf, *np.unique(shadows)]
    wrong = [int(((shadows > cut) != group).sum()) for cut in cuts]
    return min(min(wrong), len(group) - max(wrong))


def first_of(rows):
    fitted = PCA(1).fit(rows)
    arrow = fitted.components_[0]
    return [*rounded(arrow * np.sign(arrow[np.abs(arrow).argmax()])), round(float(fitted.explained_variance_ratio_[0]), 6)]


apart = common[:, [1, 3]].copy()  # depth and mass, once each species has lost its own mean
for name in "ACG":
    own = np.array([letter == name for letter in species])
    apart[own] -= apart[own].mean(axis=0)

again = {
    "shares": rounded(np.cumsum(whole_year.explained_variance_ratio_), 6), "gaps": rounded(gaps),
    "weights": [rounded(arrow * np.sign(arrow[6])) for arrow in whole_year.components_[:2]],
    "angle": round(angle_of(two), 3), "angleWithoutComma": round(angle_of(comma), 3), "slope": round(float(np.polyfit(two[:, 0], two[:, 1], 1)[0]), 5),
    "scales": {name: first_of(rows) for name, rows in scales.items()},
    "speciesOut": [round(angle_of(apart), 2), fewest(male, angle_of(apart))],
    "sexWrong": [fewest(male, degrees) for degrees in range(180)], "gentooWrong": fewest(gentoo, 135),
}
result = {
    "with": [f"scikit-learn {sklearn.__version__}", f"NumPy {np.__version__}", f"Python {platform.python_version()}"],
    "digits": len(y), "columns": X.shape[1], "seen": SEEN, "new": len(y) - SEEN, "splits": SPLITS,
    "order": [*(f"{count} directions" for count in KEPT), "20 columns as they are", "all the columns", "30 columns as they are"],
    "sets": [summary(range(SPLITS)), summary(range(SPLITS, 2 * SPLITS))],
    "stations": len(stations), "shares": months.explained_variance_ratio_[:3].round(5).tolist(), "gapOfTwo": round(float(gap.mean()), 4), "again": again,
}
Path(__file__).with_suffix(".json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8", newline="\n")
