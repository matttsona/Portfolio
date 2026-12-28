"""The Python program of the lesson "K-means su tanti dati" on ten draws of its million deliveries, and what its text says beside it: k-means on a
sample, one processor alone, `fit` in place of `partial_fit`. It writes the JSON beside it.
The seconds are of one computer: python -I tests/unit/counts-k-means-tanti-dati-pratica.py (some minutes, with nothing else running)."""
import json, os, statistics, time, warnings
import faiss, numpy, sklearn
import numpy as np
from faiss.contrib.e_means import NumpyEmeans
from sklearn.cluster import KMeans, MiniBatchKMeans
from sklearn.metrics import pairwise_distances_argmin_min
from threadpoolctl import threadpool_limits

warnings.filterwarnings("ignore")
rounds = {}

def data(seed):
    rng = np.random.default_rng(seed)
    middles = rng.uniform(0, 25, (100, 2))
    quarters = rng.integers(100, size=1_000_000)
    return rng, middles, (middles[quarters] + rng.normal(0, 0.3, (1_000_000, 2))).astype("float32")

def k_means(points, rng, seed):
    model = KMeans(100, random_state=seed).fit(points)
    rounds[seed] = model.n_iter_
    return model.cluster_centers_

def mini_batch(points, rng, seed):
    model = MiniBatchKMeans(100, random_state=seed)
    mixed = rng.permutation(1_000_000)
    for start in range(0, 1_000_000, 10_000):
        model.partial_fit(points[mixed[start:start + 10_000]])
    return model.cluster_centers_

def e_means(points, rng, seed):
    return NumpyEmeans(2, 100, nepochs=1, seed=seed).train(points)[0]

def on_a_sample(points, rng, seed):
    few = rng.choice(points, 20_000, replace=False)
    return KMeans(100, random_state=seed).fit(few).cluster_centers_

def fit(points, rng, seed):
    return MiniBatchKMeans(100, random_state=seed).fit(points).cluster_centers_

def total(points, centres):
    distances = pairwise_distances_argmin_min(points, centres)[1]
    return float((distances ** 2).sum())

def go(method, points, rng, seed):
    before = time.perf_counter()
    centres = method(points, rng, seed)
    seconds = time.perf_counter() - before
    return total(points, centres), seconds

METHODS = [k_means, mini_batch, e_means, on_a_sample]
draws = []
rng, _, points = data(0)
k_means(points, rng, 0)  # (The first run of a library is slower.)
for seed in range(10):
    rng, middles, points = data(seed)
    row = {method.__name__: go(method, points, rng, seed) for method in METHODS}
    lowest = min([value for value, _ in row.values()] + [total(points, KMeans(100, init=middles, n_init=1).fit(points).cluster_centers_)])
    draws.append({name: {"total": round(value), "above": 100 * (value / lowest - 1), "seconds": round(seconds, 3)} for name, (value, seconds) in row.items()})
    print(seed, rounds[seed], draws[-1], flush=True)
rng, _, points = data(0)
slow = go(fit, points, rng, 0)[1]
print("fit", slow, flush=True)
alone = {method.__name__: [] for method in METHODS}
faiss.omp_set_num_threads(1)
with threadpool_limits(1):
    for _ in range(3):
        rng, _, points = data(0)
        for method in METHODS:
            alone[method.__name__].append(go(method, points, rng, 0)[1])
middle = lambda name, what: statistics.median(draw[name][what] for draw in draws)
names = [method.__name__ for method in METHODS]
report = {
    "with": {"scikit-learn": sklearn.__version__, "faiss": faiss.__version__, "numpy": numpy.__version__, "processors": os.cpu_count()},
    "rounds": [rounds[seed] for seed in range(10)],
    "first": draws[0],
    "above": {name: middle(name, "above") for name in names},
    "each": {name: [round(draw[name]["above"], 3) for draw in draws] for name in names},
    "seconds": {name: middle(name, "seconds") for name in names},
    "one processor": {name: round(statistics.median(values), 3) for name, values in alone.items()},
    "fit": round(slow, 1),
}
with open(os.path.splitext(os.path.abspath(__file__))[0] + ".json", "w", encoding="utf-8", newline="\n") as file:
    json.dump(report, file, indent=1)
    file.write("\n")
print(json.dumps(report, indent=1))
