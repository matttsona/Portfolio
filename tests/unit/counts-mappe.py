# The counts of the lesson "Mappe di dati" that need a library or many draws. The maps of the lesson's three hundred digits
# are made again here by scikit-learn (and, with the bell on the map, by a descent written again with NumPy): the test
# compares them with the lesson's own code. The rest are counts over many draws: groups of other sizes and distances, pure
# noise, the start, the clusters looked for on the map. It writes counts-mappe.json beside it and, for the demo on the
# start, the lesson's data/ring.json. Run it after a change of the lesson's program, with the libraries it names:
# python tests/unit/counts-mappe.py [part…]   (parts: digits centres groups noise starts wider clusters ring; all of them about half an hour)
import json
import platform
import sys
import warnings
from pathlib import Path

import numpy as np
import sklearn
import umap
from scipy.spatial.distance import pdist, squareform
from sklearn.cluster import HDBSCAN, KMeans
from sklearn.datasets import load_digits
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE
from sklearn.metrics import adjusted_rand_score
from sklearn.neighbors import NearestNeighbors

warnings.filterwarnings("ignore")
HERE = Path(__file__)
LESSON = HERE.resolve().parents[2] / "src/contents/learn/lessons/mappe-di-dati"
X_ALL, Y_ALL = load_digits(return_X_y=True)


def tsne(rows, start, seed=0, perplexity=30, rounds=1000, method="barnes_hut"):
    fitted = TSNE(perplexity=perplexity, init=start, random_state=seed, max_iter=rounds, method=method)
    return fitted.fit_transform(rows), fitted.kl_divergence_ / np.log(2)


def umap_of(rows, start, seed=0, neighbours=15):
    return umap.UMAP(n_neighbors=neighbours, init=start, random_state=seed, n_jobs=1, compatibility_layout=True).fit_transform(rows)


def near(rows, k):
    return NearestNeighbors(n_neighbors=k).fit(rows).kneighbors(return_distance=False)


def kept(rows, places, k):
    above, below = near(rows, k), near(places, k)
    return float(np.mean([len(set(a) & set(b)) / k for a, b in zip(above, below)]))


def strangers(places, labels):  # whose nearest point is another digit
    return int((labels[near(places, 1)[:, 0]] != labels).sum())


def agreement(rows, places):
    return float(np.corrcoef(pdist(rows), pdist(places))[0, 1])


def spread(values, digits=3):  # the least, the 10th of a hundred, the median, the 90th, the most
    return [round(float(v), digits) for v in np.quantile(values, [0, 0.1, 0.5, 0.9, 1])]


def shadows(rows):
    scores = PCA(2, svd_solver="full").fit_transform(rows)
    return scores / scores[:, 0].std() * 1e-4


def weights(rows, perplexity):
    far, n = squareform(pdist(rows, "sqeuclidean")), len(rows)
    shares = np.zeros((n, n))
    for i in range(n):
        others = np.arange(n) != i
        low, high = -30.0, 30.0
        for _ in range(100):
            sharp = np.exp((low + high) / 2)
            heights = np.exp((far[i][others].min() - far[i][others]) * sharp)
            part = heights / heights.sum()
            bits = -(part[part > 0] * np.log2(part[part > 0])).sum()
            low, high = ((low + high) / 2, high) if 2**bits > perplexity else (low, (low + high) / 2)
        shares[i][others] = part
    return (shares + shares.T) / (2 * n)


def bell_map(pairs, start, rounds=500):
    # The same descent as scikit-learn's, with a bell in place of the long tail and a rate of 1.
    places, move, pace = start.copy(), np.zeros_like(start), np.ones_like(start)
    for step in range(rounds + 1):
        far = squareform(pdist(places, "sqeuclidean"))
        close = np.exp(-far)
        np.fill_diagonal(close, 0)
        share = close / close.sum()
        if step == rounds:
            some = pairs > 0
            return places, float((pairs[some] * (np.log2(pairs[some]) + far[some] * np.log2(np.e) + np.log2(close.sum()))).sum())
        if step == 250:
            move[:], pace[:] = 0, 1
        pull = (12 if step < 250 else 1) * pairs - share
        slope = 4 * (pull.sum(axis=1)[:, None] * places - pull @ places)
        pace = np.clip(np.where(slope * move < 0, pace + 0.2, pace * 0.8), 0.01, None)
        move = (0.5 if step < 250 else 0.8) * move - pace * slope
        places = places + move


def digits():
    data = json.loads((LESSON / "data/digits.json").read_text(encoding="utf-8"))
    rows = np.array([[int(sign, 17) for sign in line] for line in data["pixels"]], dtype=float)
    labels = np.array([int(sign) for sign in data["digit"]])
    start = shadows(rows)
    found = {"columns": strangers(rows, labels), "pca": [round(kept(rows, start, 10), 4), strangers(start, labels)]}

    def row(places, bits):
        return [round(bits, 4), round(kept(rows, places, 10), 4), strangers(places, labels)]

    for perplexity in (5, 30, 100):
        found[f"long{perplexity}"] = row(*tsne(rows, start, perplexity=perplexity, rounds=500, method="exact"))
    pairs = weights(rows, 30)
    found["bell30"] = row(*bell_map(pairs, start))
    draws = [row(*tsne(rows, "random", seed, 30, 500, "exact")) for seed in range(50)]
    bells = [row(*bell_map(pairs, np.random.default_rng(seed).normal(size=(len(rows), 2)) * 1e-4)) for seed in range(20)]
    for name, all_of in (("longRandom", draws), ("bellRandom", bells)):
        found[name] = {"draws": len(all_of), "kept": spread([r[1] for r in all_of]), "strangers": spread([r[2] for r in all_of], 1)}
    ump = [umap_of(rows, start, seed) for seed in range(20) for start in ("spectral",)]
    found["umap"] = {"draws": 20, "kept": spread([kept(rows, places, 10) for places in ump]), "strangers": spread([strangers(places, labels) for places in ump], 1)}
    return found


def centres():  # for each kind of digit, the nearest other kind: over the columns and on the map
    data = json.loads((LESSON / "data/digits.json").read_text(encoding="utf-8"))
    rows = np.array([[int(sign, 17) for sign in line] for line in data["pixels"]], dtype=float)
    labels = np.array([int(sign) for sign in data["digit"]])

    def nearest_kind(points):
        far = squareform(pdist(np.array([points[labels == digit].mean(axis=0) for digit in range(10)])))
        np.fill_diagonal(far, np.inf)
        return far.argmin(axis=1).tolist()

    up = nearest_kind(rows)
    maps = [nearest_kind(tsne(rows, "random", seed, 30, 500, "exact")[0]) for seed in range(50)]
    return {
        "columns": up, "map30": nearest_kind(tsne(rows, shadows(rows), perplexity=30, rounds=500, method="exact")[0]), "draws": len(maps),
        "right": spread([sum(a == b for a, b in zip(up, down)) for down in maps], 1), "zeros": {str(digit): [down[0] for down in maps].count(digit) for digit in range(10) if [down[0] for down in maps].count(digit)},
    }


GROUP = 50


def three(seed, wide, far):  # A at 0, B at 40 and `wide` times as wide, C on the other side, `far` times as far
    draw = np.random.default_rng(seed)
    rows = draw.normal(size=(3 * GROUP, 50)) * np.repeat([1, wide, 1], GROUP)[:, None]
    rows[:, 0] += np.repeat([0, 40, -40 * far], GROUP)
    return rows


def shape(places):
    parts = places.reshape(3, GROUP, -1)
    middle = parts.mean(axis=1)
    width = [float(np.linalg.norm(part - centre, axis=1).mean()) for part, centre in zip(parts, middle)]
    return width[1] / width[0], float(np.linalg.norm(middle[2] - middle[0]) / np.linalg.norm(middle[1] - middle[0]))


def groups():
    found = {}
    for wide, far in ((1, 1), (3, 1), (1, 10), (3, 10)):
        for perplexity in (15, 30):
            both = []
            for seed in range(100):
                rows = three(seed, wide, far)
                both.append((*shape(rows), *shape(tsne(rows, shadows(rows), seed, perplexity, 500, "exact")[0])))
            found[f"wide{wide} far{far} perplexity{perplexity}"] = {name: spread([row[k] for row in both]) for k, name in enumerate(("trueWidth", "trueFar", "width", "far"))}
        both = []
        for seed in range(20):
            rows = three(seed, wide, far)
            both.append(shape(umap_of(rows, "spectral", seed)))
        found[f"wide{wide} far{far} umap"] = {name: spread([row[k] for row in both]) for k, name in enumerate(("width", "far"))}
    return found


def count_groups(places):
    return int(HDBSCAN(min_cluster_size=5, copy=True).fit_predict(places).max() + 1)


def noise():
    found = {"points": 300, "columns": 50, "draws": 100}
    clouds = [np.random.default_rng(seed).normal(size=(300, 50)) for seed in range(100)]
    counted = [count_groups(rows) for rows in clouds]
    found["groupsInColumns"] = {str(n): counted.count(n) for n in sorted(set(counted))}
    for perplexity in (2, 5, 30):
        maps = [tsne(rows, "random", seed, perplexity, 500)[0] for seed, rows in enumerate(clouds)]
        found[f"tsne{perplexity}"] = {"groups": spread([count_groups(places) for places in maps], 1), "kept5": spread([kept(rows, places, 5) for rows, places in zip(clouds, maps)])}
        again = [tsne(rows, "random", 1000 + seed, perplexity, 500)[0] for seed, rows in enumerate(clouds[:30])]
        found[f"tsne{perplexity}"]["again5"] = spread([kept(one, two, 5) for one, two in zip(maps, again)])
    for neighbours in (5, 15):
        maps = [umap_of(rows, "spectral", seed, neighbours) for seed, rows in enumerate(clouds[:30])]
        found[f"umap{neighbours}"] = {"groups": spread([count_groups(places) for places in maps], 1), "kept5": spread([kept(rows, places, 5) for rows, places in zip(clouds, maps)])}
    # The same two questions to the 300 digits, where the groups are true.
    data = json.loads((LESSON / "data/digits.json").read_text(encoding="utf-8"))
    rows = np.array([[int(sign, 17) for sign in line] for line in data["pixels"]], dtype=float)
    maps = [tsne(rows, "random", seed, 30, 500)[0] for seed in range(30)]
    found["digits30"] = {"kept5": spread([kept(rows, places, 5) for places in maps]), "again5": spread([kept(one, two, 5) for one, two in zip(maps, maps[1:])])}
    return found


def circle(seed, points=1000):
    angle = np.linspace(0, 2 * np.pi, points, endpoint=False)
    rows = np.random.default_rng(seed).normal(size=(points, 50)) * 0.02
    rows[:, 0] += np.cos(angle)
    rows[:, 1] += np.sin(angle)
    return rows


def starts():
    found, draws = {"draws": 20}, range(20)
    for name, make in (("ring", circle), ("digits", lambda seed: X_ALL)):
        few = 10 if name == "ring" else 30
        for start in ("pca", "random"):
            found[f"{name} tsne {start}"] = spread([agreement(rows, tsne(rows, start, seed, few)[0]) for seed in draws for rows in [make(seed)]])
        for start in ("spectral", "pca", "random"):
            found[f"{name} umap {start}"] = spread([agreement(rows, umap_of(rows, start, seed, 10 if name == "ring" else 15)) for seed in draws for rows in [make(seed)]])
        print(json.dumps(found, indent=1), flush=True)
    return found


def wider():  # the same ring with perplexity 30: what the 10 of the demo decides
    found, draws = {"draws": 20}, range(20)
    for start in ("pca", "random"):
        found[start] = spread([agreement(rows, tsne(rows, start, seed, 30)[0]) for seed in draws for rows in [circle(seed)]])
    return found


def clusters():
    found, draws = {"draws": 20}, range(20)
    places = {
        "columns": lambda seed: X_ALL, "pca2": lambda seed: PCA(2).fit_transform(X_ALL),
        "tsne": lambda seed: tsne(X_ALL, "random", seed)[0], "umap": lambda seed: umap_of(X_ALL, "spectral", seed),
    }
    for name, make in places.items():
        marks, dense, many, alone = [], [], [], []
        for seed in draws:
            rows = make(seed)
            marks.append(adjusted_rand_score(Y_ALL, KMeans(10, n_init=10, random_state=seed).fit_predict(rows)))
            groups = HDBSCAN(min_cluster_size=20, copy=True).fit_predict(rows)
            dense.append(adjusted_rand_score(Y_ALL, groups))
            many.append(groups.max() + 1)
            alone.append((groups < 0).sum())
        found[name] = {"kmeans": spread(marks), "hdbscan": spread(dense), "groups": spread(many, 1), "alone": spread(alone, 1)}
        print(name, found[name], flush=True)
    return found


def ring():
    rows, every = circle(0), 5
    maps = {}
    for method, make in (("tsne", lambda start, seed: tsne(rows, start, seed, 10)[0]), ("umap", lambda start, seed: umap_of(rows, start, seed, 10))):
        for name, start, seed in (("pca", "pca", 0), ("1", "random", 1), ("2", "random", 2), ("3", "random", 3)):
            places = make(start, seed)[::every]
            places = places - (places.max(axis=0) + places.min(axis=0)) / 2
            maps[f"{method} {name}"] = np.round(places / np.abs(places).max() * 1000).astype(int).ravel().tolist()
    data = {
        "source": "https://github.com/lmcinnes/umap", "made": "by us: tests/unit/counts-mappe.py, part ring", "licence": "None needed: computed for this lesson", "with": VERSIONS,
        "what": "1,000 points evenly spaced on a circle of radius 1 in two of 50 columns, each column off by a bell 0.02 wide; t-SNE with perplexity 10, UMAP with 10 neighbours; one point out of 5, x and y one after the other, from -1000 to 1000",
        "maps": maps,
    }
    (LESSON / "data/ring.json").write_text(json.dumps(data) + "\n", encoding="utf-8", newline="\n")
    return {name: round(agreement(rows[::every], np.array(places).reshape(-1, 2)), 4) for name, places in maps.items()}


VERSIONS = [f"scikit-learn {sklearn.__version__}", f"umap-learn {umap.__version__}", f"NumPy {np.__version__}", f"Python {platform.python_version()}"]
if __name__ == "__main__":
    saved = HERE.with_suffix(".json")
    result = json.loads(saved.read_text(encoding="utf-8")) if saved.exists() else {}
    for part in sys.argv[1:] or ("digits", "centres", "groups", "noise", "starts", "wider", "clusters", "ring"):
        result[part] = globals()[part]()
        result["with"] = VERSIONS
        saved.write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8", newline="\n")
        print(part, json.dumps(result[part]), flush=True)
