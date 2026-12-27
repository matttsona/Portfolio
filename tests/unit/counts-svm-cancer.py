# The 200 splits of the breast lumps that the lesson "Il margine più largo: SVM" speaks of in "In pratica": the lesson's
# own program, with the split changed each time. Run it after a change of that program, with the libraries it names:
# python -I tests/unit/counts-svm-cancer.py (about two minutes). It writes the JSON beside it.
import json
import platform
from pathlib import Path

import numpy as np
import sklearn
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GridSearchCV, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

SPLITS = 200
X, y = load_breast_cancer(return_X_y=True)
strengths = np.logspace(-3, 2, 16)


def wrong(seed):
    X_seen, X_new, y_seen, y_new = train_test_split(X, y, train_size=200, stratify=y, random_state=seed)
    counts = []
    for model, name, values in (
        (SVC(kernel="linear"), "svc__C", strengths),
        (LogisticRegression(max_iter=5000), "logisticregression__alpha", 1 / strengths),
    ):
        search = GridSearchCV(make_pipeline(StandardScaler(), model), {name: values}).fit(X_seen, y_seen)
        counts.append(int((search.predict(X_new) != y_new).sum()))
    return counts


rows = np.array([wrong(seed) for seed in range(SPLITS)])
svm, logistic = rows.T
result = {
    "with": [f"scikit-learn {sklearn.__version__}", f"NumPy {np.__version__}", f"Python {platform.python_version()}"],
    "rows": len(y), "columns": X.shape[1], "splits": SPLITS, "first": rows[0].tolist(),
    "medians": np.median(rows, axis=0).tolist(), "means": rows.mean(axis=0).round(3).tolist(),
    "svmWins": int((svm < logistic).sum()), "logisticWins": int((svm > logistic).sum()),
}
Path(__file__).with_suffix(".json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8", newline="\n")
