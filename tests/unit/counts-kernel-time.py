# The times that the lesson "Il trucco del kernel" gives in "Il prezzo". Made-up cases with ten measures: the answer is
# whether a case is near the centre, and one label in ten is flipped. The knobs are the same for all sizes, not tuned.
# Five draws for each size, one thread, medians: python -I tests/unit/counts-kernel-time.py (about five minutes),
# and then once more with --softer, for the mistakes with C = 0.1.
# The seconds are those of the computer that ran it; the mistakes and the support vectors repeat. It writes the JSON beside it.
import os

for name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[name] = "1"
import json
import platform
import sys
import time
from pathlib import Path

import numpy as np
import sklearn
from sklearn.kernel_approximation import Nystroem, RBFSampler
from sklearn.pipeline import make_pipeline
from sklearn.svm import SVC, LinearSVC

MEASURES, NEAR, GAMMA, C, NEW, DRAWS, SIZES = 10, 9.34, 0.1, 1, 10_000, 5, (2000, 8000, 32_000)


def cases(rows, seed):
    random = np.random.default_rng([rows, seed])
    x = random.normal(size=(rows, MEASURES))
    near = (x**2).sum(axis=1) < NEAR
    return x, near, near ^ (random.random(rows) < 0.1)


def models(seed):
    return {
        "bell": SVC(gamma=GAMMA, C=C),
        "nystroem": make_pipeline(Nystroem(gamma=GAMMA, n_components=100, random_state=seed), LinearSVC(C=C)),
        "waves": make_pipeline(RBFSampler(gamma=GAMMA, n_components=300, random_state=seed), LinearSVC(C=C)),
        "straight": LinearSVC(C=C),
    }



def softer():
    """The largest size again with C ten times smaller, only for the mistakes: added to the JSON, whose seconds stay."""
    size, runs = SIZES[-1], []
    for seed in range(DRAWS):
        x, _, y = cases(size, seed)
        x_new, truth, _ = cases(NEW, 1000 + seed)
        columns = Nystroem(gamma=GAMMA, n_components=100, random_state=seed)
        both = SVC(gamma=GAMMA, C=C / 10), make_pipeline(columns, LinearSVC(C=C / 10))
        runs.append([100 * float((model.fit(x, y).predict(x_new) != truth).mean()) for model in both])
        print(runs[-1], flush=True)
    bell, nystroem = np.median(runs, axis=0).round(3).tolist()
    file = Path(__file__).with_suffix(".json")
    saved = json.loads(file.read_text(encoding="utf-8"))
    saved["softer"] = {"C": C / 10, "size": size, "bell": bell, "nystroem": nystroem}
    file.write_text(json.dumps(saved, indent=1) + "\n", encoding="utf-8", newline="\n")


if "--softer" in sys.argv:
    softer()
    sys.exit()
found = {}
for size in SIZES:
    runs = {}
    for seed in range(DRAWS):
        x, _, y = cases(size, seed)
        x_new, truth, _ = cases(NEW, 1000 + seed)
        for name, model in models(seed).items():
            start = time.perf_counter()
            model.fit(x, y)
            learnt = time.perf_counter()
            wrong = 100 * float((model.predict(x_new) != truth).mean())
            kept = int(model.n_support_.sum()) if name == "bell" else 0
            runs.setdefault(name, []).append([learnt - start, time.perf_counter() - learnt, wrong, kept])
    found[str(size)] = {name: np.median(rows, axis=0).round(3).tolist() for name, rows in runs.items()}
    print(size, found[str(size)], flush=True)
result = {
    "with": [f"scikit-learn {sklearn.__version__}", f"NumPy {np.__version__}", f"Python {platform.python_version()}"],
    "what": ["seconds to learn", "seconds to answer 10000", "% wrong on new cases, against the true answer", "support vectors"],
    "draws": DRAWS, "sizes": found,
}
Path(__file__).with_suffix(".json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8", newline="\n")
