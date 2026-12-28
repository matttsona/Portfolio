# The counts of the lesson "Trovare le anomalie" that need a library or the tables of ADBench. The race on eleven tables,
# with the makers' settings (and with other numbers of neighbours, to see how much they matter); columns of noise added to
# a table; the same table with fewer anomalies, to see what hides them. And the lesson's invented payments, drawn and
# worked out again here with NumPy and scikit-learn: the test compares them with the lesson's own code.
# Run it after a change of the lesson's program, with the libraries it names:
# python -I tests/unit/counts-anomalie.py <folder of the .npz files> (about ten minutes; the files' address is in the
# lesson's data/race.json). It writes the JSON beside it, and the lesson's data/race.json.
import json
import math
import platform
import sys
from pathlib import Path

import numpy as np
import sklearn
from sklearn.ensemble import IsolationForest
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.neighbors import LocalOutlierFactor, NearestNeighbors

HERE = Path(__file__).resolve()
LESSON = HERE.parents[2] / "src/contents/learn/lessons/anomalie"
# Every table of ADBench that comes from the UCI archive, is not about people, has fewer than 50,000 rows and fewer than
# 10% of anomalies. The rule was written before the race. (Japanese Vowels is out: there the anomaly is one speaker's voice.)
TABLES = {
    "glass": "14_glass", "wine": "45_wine", "letters": "20_letter", "molecules": "25_musk", "waves": "41_Waveform", "trees": "44_Wilt",
    "scans": "26_optdigits", "blocks": "27_PageBlocks", "satellite": "31_satimage-2", "pen": "28_pendigits", "shuttle": "32_shuttle",
}
SEEDS, STEPS, OTHER = 100, 30, [5, 10, 20, 50, 100]


def order(scores):
    return np.argsort(-scores, kind="stable")


def on_scale(X):
    X = X[:, X.std(axis=0) > 0]
    return (X - X.mean(axis=0)) / X.std(axis=0)


def centre(Z):
    return np.sqrt((Z**2).sum(axis=1))


def forest(Z, seed, trees=100):
    return -IsolationForest(n_estimators=trees, random_state=seed, n_jobs=-1).fit(Z).score_samples(Z)


def crowd(Z, ks):
    """The k-th neighbour's distance and the local outlier factor, for each k."""
    far, who = NearestNeighbors(n_neighbors=max(ks)).fit(Z).kneighbors()
    return {k: far[:, k - 1] for k in ks}, {k: -LocalOutlierFactor(n_neighbors=k).fit(Z).negative_outlier_factor_ for k in ks}


def by_hand(Z, k):
    """The same two, straight from their definitions: a second opinion on the library."""
    far = np.sqrt(np.maximum(((Z[:, None] - Z[None]) ** 2).sum(axis=2), 0))
    np.fill_diagonal(far, np.inf)
    near = np.argsort(far, axis=1, kind="stable")[:, :k]
    reach = np.take_along_axis(far, near, axis=1)
    kth = reach[:, -1]
    room = np.maximum(reach, kth[near]).mean(axis=1)
    return kth, room * (1 / room[near]).mean(axis=1)


def found(scores, odd, checked):
    return int(odd[order(scores)[:checked]].sum())


race, page = {}, []
for name, file in TABLES.items():
    table = np.load(f"{sys.argv[1]}/{file}.npz")
    X, odd = table["X"].astype(float), table["y"].astype(int).ravel()
    Z, many = on_scale(X), int(odd.sum())
    kths, lofs = crowd(Z, OTHER)
    forests = [forest(Z, seed) for seed in range(SEEDS)]
    rivals = {"column": np.abs(Z).max(axis=1), "centre": centre(Z), "kth": kths[5], "local": lofs[20]}
    first = {rival: found(scores, odd, many) for rival, scores in rivals.items()}
    drawn = sorted(found(scores, odd, many) for scores in forests)
    middle = np.median(X, axis=0)
    typical = np.median(np.abs(X - middle), axis=0)
    held = typical > 0
    first["forest"] = float(np.median(drawn))
    race[name] = {
        "rows": len(Z), "columns": Z.shape[1], "written": X.shape[1], "odd": many, "found": first, "forest": [drawn[0], drawn[9], drawn[89], drawn[-1]],
        "forestMean": round(float(np.mean(drawn)), 2), "chance": round(many**2 / len(Z), 2),
        # Two other measures, over the whole queue: the area under the ROC curve and the average precision.
        **{measure: {rival: round(float(np.mean([judge(odd, scores) for scores in (forests[:20] if rival == "forest" else [rivals[rival]])])), 3) for rival in first} for measure, judge in (("roc", roc_auc_score), ("precision", average_precision_score))},
        "ruler": found((np.abs(X - middle)[:, held] / typical[held]).max(axis=1), odd, many),
        "kth": {k: found(kths[k], odd, many) for k in OTHER}, "local": {k: found(lofs[k], odd, many) for k in OTHER},
    }
    if name in ("glass", "wine", "letters"):
        kth, lof = by_hand(Z, 5)[0], by_hand(Z, 20)[1]
        assert np.allclose(kth, kths[5]) and np.allclose(lof, lofs[20], rtol=1e-6), name
    depths = [max(1, round(many * step / 10)) for step in range(1, STEPS + 1)]
    curves = {rival: [found(scores, odd, checked) for checked in depths] for rival, scores in rivals.items()}
    curves["forest"] = [int(np.median([found(scores, odd, checked) for scores in forests])) for checked in depths]
    page.append({"id": name, "rows": len(Z), "columns": Z.shape[1], "odd": many, "found": curves})
    print(name, race[name], flush=True)

    if name == "satellite":
        # Columns of pure chance, side by side with the true ones.
        noise = {}
        for extra in (0, 36, 108, 360):
            counts = []
            for seed in range(20):
                W = np.hstack([Z, np.random.default_rng(seed).standard_normal((len(Z), extra))])
                row = [found(centre(on_scale(W)), odd, many), found(forest(W, seed), odd, many)]
                if seed < 5:
                    row.append(found(NearestNeighbors(n_neighbors=5).fit(W).kneighbors()[0][:, -1], odd, many))
                counts.append(row)
            noise[extra] = [round(float(np.mean([row[j] for row in counts if len(row) > j])), 1) for j in range(3)]
        print("noise", noise, flush=True)
        # The same with more trees; and LOF with more neighbours than there are anomalies.
        thousand = [found(forest(np.hstack([Z, np.random.default_rng(seed).standard_normal((len(Z), 360))]), seed, 1000), odd, many) for seed in range(20)]
        noise["thousand"] = round(float(np.mean(thousand)), 1)
        many_neighbours = {k: found(crowd(Z, [k])[1][k], odd, many) for k in (72, 100, 200, 300)}
        print(noise["thousand"], many_neighbours, flush=True)
        # The same table with only some of its anomalies: does the local comparison see them, when they are few?
        fewer = {}
        for kept in (5, 10, 15, 30, 71):
            shares = []
            for seed in range(20 if kept < many else 1):
                chosen = np.random.default_rng(seed).choice(np.flatnonzero(odd), kept, replace=False)
                rows = np.sort(np.concatenate([np.flatnonzero(odd == 0), chosen]))
                W, some = on_scale(X[rows]), odd[rows]
                shares.append([found(scores, some, kept) / kept for scores in (centre(W), crowd(W, [5])[0][5], crowd(W, [20])[1][20], forest(W, seed))])
            fewer[kept] = [round(100 * float(value), 1) for value in np.mean(shares, axis=0)]
        print("fewer", fewer, flush=True)


# The lesson's own data, drawn again.
def draws(seed):
    ticket = (seed * 48271) % 2147483647
    count = 0
    while True:
        ticket = (ticket * 48271) % 2147483647
        count += 1
        if count > 10:
            yield ticket / 2147483647


def bell(random):
    first = next(random)
    return math.sqrt(-2 * math.log(1 - first)) * math.cos(2 * math.pi * next(random))


def rounded(value, digits):  # as JavaScript's toFixed: the exact binary value, halves upwards
    from decimal import ROUND_HALF_UP, Decimal
    return float(Decimal(value).quantize(Decimal(1).scaleb(-digits), ROUND_HALF_UP))


def payment(random, morning):
    hour = rounded((8.5 if morning else 20.5) + bell(random), 1)
    return (hour, rounded(max(1.5, 5 + 1.6 * bell(random)), 1) if morning else float(math.floor(max(12, 50 + 12 * bell(random)) + 0.5)))


def distinct(count, draw):
    rows = []
    while len(rows) < count:
        row = draw(len(rows))
        if row not in rows:
            rows.append(row)
    return rows


def cafe(seed, count, mornings):
    random = draws(seed)
    return distinct(count, lambda i: payment(random, i < mornings))


day = np.array([*cafe(1, 70, 40), (8.2, 52)])
two = draws(2)
crowds = np.array([*distinct(60, lambda i: tuple(rounded(middle + wide * bell(two), 2) for middle, wide in (((2.5, 0.3), (5, 0.3)) if i < 30 else ((8, 1.3), (5, 1.3))))), (2.5, 3.4)])
hundred = draws(101)
month = np.array(distinct(2000, lambda i: payment(hundred, next(hundred) < 4 / 7) if i < 1990 else (rounded(6 + 17 * next(hundred), 1), rounded(2 + 118 * next(hundred), 1))))
week, four = cafe(3, 200, 114), draws(4)
gang = distinct(20, lambda i: (rounded(8 + 0.25 * bell(four), 2), rounded(60 + 1.5 * bell(four), 1)))


def place(scores, i):
    return int(np.flatnonzero(order(scores) == i)[0]) + 1


def alone(rows, who, random):
    """The cuts that leave a case alone: the lesson's program, written again."""
    box, cuts = rows, 0
    while len(box) > 1:
        open_ = [j for j in range(rows.shape[1]) if box[:, j].min() < box[:, j].max()]
        j = open_[random.integers(len(open_))]
        cut = random.uniform(box[:, j].min(), box[:, j].max())
        box, cuts = box[(box[:, j] > cut) == (who[j] > cut)], cuts + 1
    return cuts


dice = np.random.default_rng(0)
means = [float(np.mean([alone(day, who, dice) for _ in range(1000)])) for who in day]
Z = on_scale(day)
# The distance from the centre that knows how the two columns go together (Mahalanobis).
together = np.sqrt(np.einsum("ij,jk,ik->i", Z, np.linalg.inv(np.cov(Z.T, bias=True)), Z))
is_fraud = (np.arange(2000) >= 1990).astype(int)
tops = [[found(forest(month, seed), is_fraud, checked) for checked in (10, 20)] for seed in range(SEEDS)]
ours = {
    "sums": [round(float(rows.sum()), 3) for rows in (day, crowds, month, np.array(week), np.array(gang))],
    "odd": {"z": Z[70].round(4).tolist(), "cuts": round(means[70], 3), "others": round(float(np.median(means[:70])), 3), "next": round(sorted(means)[1], 3), "place": sorted(means).index(means[70]) + 1, "centre": place(centre(Z), 70), "together": place(together, 70), "correlation": round(float(np.corrcoef(Z.T)[0, 1]), 3)},
    "month": {"nineInTwelve": sum(found(forest(month, seed), is_fraud, 12) >= 9 for seed in range(SEEDS)), "forest": np.mean(tops, axis=0).round(2).tolist(), "all": np.median(tops, axis=0).tolist(), "centre": [found(centre(on_scale(month)), is_fraud, checked) for checked in (10, 20)]},
}
kths, lofs = crowd(crowds, [1, 2, 3, 5, 8, 10, 20, 30])
ours["crowds"] = {k: [place(kths[k], 60), place(lofs[k], 60), round(float(lofs[k][60]), 4)] for k in kths}
groups = {}
for size in (1, 5, 6, 12, 20):
    rows, mark = np.array(week + gang[:size]), np.array([0] * 200 + [1] * size)
    W = on_scale(rows)
    kths, lofs = crowd(W, [5, 11, 12, 20])
    groups[size] = {"kth": {k: found(kths[k], mark, size) for k in kths}, "local": {k: found(lofs[k], mark, size) for k in lofs}, "forest": round(float(np.mean([found(forest(rows, seed), mark, size) for seed in range(SEEDS)])), 2)}
ours["groups"] = groups

# A month learnt, and a new habit: two hundred lunches at one o'clock, all honest. A new draw of them for each forest.
alarms = []
for seed in range(SEEDS):
    lunches = np.column_stack([13 + 0.5 * dice.standard_normal(200), 15 + 3 * dice.standard_normal(200)])
    model = IsolationForest(random_state=seed).fit(month)
    line = np.sort(-model.score_samples(month))[-20]
    again = -IsolationForest(random_state=seed).fit(np.vstack([month, lunches])).score_samples(np.vstack([month, lunches]))
    alarms.append([int((-model.score_samples(lunches) >= line).sum()), int((order(again)[:20] >= 2000).sum())])
ours["lunches"] = {"alarms": np.median(alarms, axis=0).tolist(), "least": np.min(alarms, axis=0).tolist(), "most": np.max(alarms, axis=0).tolist(), "over190": sum(first >= 190 for first, _ in alarms), "under20": sum(first < 20 for first, _ in alarms), "sorted": sorted(first for first, _ in alarms)}
print(ours)

versions = {"python": platform.python_version(), "numpy": np.__version__, "sklearn": sklearn.__version__}
HERE.with_suffix(".json").write_text(json.dumps({"versions": versions, "race": race, "noise": noise, "neighbours": many_neighbours, "fewer": fewer, "ours": ours}, indent=1) + "\n", encoding="utf-8", newline="")
(LESSON / "data/race.json").write_text(json.dumps({
    "source": "https://github.com/Minqi824/ADBench/tree/main/adbench/datasets/Classical", "origin": "UCI Machine Learning Repository", "licence": "CC BY 4.0",
    "note": "How many anomalies each method finds among the first cases it points at: 0.1, 0.2 ... 3 times as many as the anomalies. The forest: the middle one of 100. Written by tests/unit/counts-anomalie.py.",
    "tables": page,
}, separators=(",", ":")) + "\n", encoding="utf-8", newline="")
