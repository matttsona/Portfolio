"""The counts of the ideas done again, by a second program written apart from the lesson's (numpy, Python 3.13):

    python -I again.py [draws] [table]      it compares its numbers with ../counts-xgboost-lightgbm-catboost.json

Only the draws of the generator (mulberry32) are the same on purpose: both must cut the rows in the same way.
"""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SAVED = json.loads((HERE.parent / "counts-xgboost-lightgbm-catboost.json").read_text("utf-8"))
M = 0xFFFFFFFF


def mulberry(seed):
    while True:
        seed = (seed + 0x6D2B79F5) & M
        t = ((seed ^ (seed >> 15)) * (1 | seed)) & M
        t ^= (t + (((t ^ (t >> 7)) * (61 | t)) & M)) & M
        yield ((t ^ (t >> 14)) & M) / 2**32


def shuffled(values, random):
    values = list(values)
    for i in range(len(values) - 1, 0, -1):
        j = int(next(random) * (i + 1))
        values[i], values[j] = values[j], values[i]
    return values


def as_numbers(names, y, training, how):
    """Each name as (sum of its answers + mean) / (how many + 1)."""
    mean = y[training].mean()
    n = int(names.max()) + 1
    sums = np.bincount(names[training], y[training], n)
    counts = np.bincount(names[training], minlength=n)
    codes = ((sums + mean) / (counts + 1))[names]
    if how == "others":
        codes[training] = (sums[names[training]] - y[training] + mean) / counts[names[training]]
    if how == "before":
        seen = {}
        for row in shuffled(training, mulberry(1)):
            past = seen.setdefault(int(names[row]), [])
            codes[row] = (sum(past) + mean) / (len(past) + 1)
            past.append(y[row])
    return codes


def borders(values, most):
    values = np.sort(values[~np.isnan(values)])
    changes = np.flatnonzero(values[1:] > values[:-1]) + 1
    if len(changes) >= most:
        wanted = np.searchsorted(changes, np.arange(1, most) * len(values) / most)
        changes = np.unique(changes[wanted[wanted < len(changes)]])
    return (values[changes - 1] + values[changes]) / 2


class Tree:
    def __init__(self, codes, sizes, target, weight, price):
        self.codes, self.sizes, self.target, self.weight, self.price = codes, sizes, target, weight, price

    def gains(self, rows):
        """For each column, the gain of every cut with the rows without a value on the left and on the right."""
        out = []
        w, t = self.weight[rows], self.target[rows] * self.weight[rows]
        for k, size in enumerate(self.sizes):
            code = self.codes[k][rows]
            s, n = np.bincount(code, t, size + 2), np.bincount(code, w, size + 2)
            left, count = np.cumsum(s[:-1]), np.cumsum(n[:-1])
            both, whole = [], np.cumsum(s)[-1]
            for extra in (1, 0):
                a, c = left + extra * s[-1], count + extra * n[-1]
                b, d = whole - a, n.sum() - c
                with np.errstate(divide="ignore", invalid="ignore"):
                    gain = a * a / (c + self.price) + b * b / (d + self.price) - whole * whole / (n.sum() + self.price)
                both.append(np.where((c == 0) | (d == 0), 0 if self.together else -np.inf, gain))
            out.append(np.array(both))
        return out

    def pick(self, gains):
        best = (1e-9, None)
        for k, both in enumerate(gains):
            # (Equal gains: the first column wins, and in it the first cut.)
            if both.size and both.max() > best[0] * (1 + 1e-9 if best[1] else 1):
                at, side = np.unravel_index((both.T >= both.max() * (1 - self.tie)).argmax(), both.T.shape)
                best = (both.max(), (k, at + 1, side))
        return best

    def sides(self, rows, asked):
        k, at, side = asked
        code = self.codes[k][rows]
        right = np.where(code == self.sizes[k] + 1, side == 1, code >= at)
        return rows[~right], rows[right]

    def grow(self, rows, growth, leaves):
        """The questions of the tree: a list of (leaf, question, left, right), the leaves numbered from 0."""
        self.together = growth == "same"
        self.tie = 1e-9 if self.together else 0
        nodes, asked = [rows], {}

        def cut(node, question):
            for part in self.sides(nodes[node], question):
                nodes.append(part)
            asked[node] = (question, len(nodes) - 2, len(nodes) - 1)
            return [len(nodes) - 2, len(nodes) - 1]

        if growth == "leaf":
            open_ = {0: self.pick(self.gains(rows))}
            while len(open_) < leaves:
                node = max(open_, key=lambda one: open_[one][0] if open_[one][1] else -1)
                gain, question = open_.pop(node)
                if not question:
                    break
                for child in cut(node, question):
                    open_[child] = self.pick(self.gains(nodes[child]))
        else:
            level = [0]
            while len(level) and 2 ** (depth := getattr(self, "depth", 0)) < leaves:
                self.depth = depth + 1
                if self.together:
                    every = [self.gains(nodes[node]) for node in level]
                    _, question = self.pick([sum(one[k] for one in every) for k in range(len(self.sizes))])
                    level = [child for node in level for child in cut(node, question)] if question else []
                else:
                    following = []
                    for node in level:
                        _, question = self.pick(self.gains(nodes[node]))
                        if question:
                            following += cut(node, question)
                    level = following
        self.nodes, self.asked = nodes, asked

    def answers(self):
        """One for every row there is, those learned from and the others."""
        out = np.empty(len(self.target))
        stack = [(0, np.arange(len(self.target)))]
        while stack:
            node, rows = stack.pop()
            if node in self.asked:
                question, left, right = self.asked[node]
                a, b = self.sides(rows, question)
                stack += [(left, a), (right, b)]
            else:
                mine = self.nodes[node]
                out[rows] = (self.target[mine] * self.weight[mine]).sum() / max(self.weight[mine].sum() + self.price, 1e-300)
        return out


def learn(columns, y, parts, share=0.1, patience=50, most=255, price=1.0, leaves=32, growth="level", sample=None):
    training, aside, fresh = parts
    cuts = [borders(column[training], most) for column in columns]
    codes = [np.where(np.isnan(column), len(edges) + 1, np.searchsorted(edges, column, side="right")) for column, edges in zip(columns, cuts)]
    now = np.full(len(y), y[training].mean())
    random = mulberry(1)
    best = None
    for trees in range(1, 3001):
        target, weight, rows = y - now, np.ones(len(y)), training
        if sample:
            order = training[np.argsort(-np.abs(target[training]), kind="stable")]
            large, few = round(sample[0] * len(order)), round(sample[1] * len(order))
            chosen = np.array(shuffled(order[large:], random)[:few])
            weight[chosen] = (len(order) - large) / few
            rows = np.concatenate([order[:large], chosen])
        tree = Tree(codes, [len(edges) for edges in cuts], target, weight, price)
        tree.grow(rows, growth, leaves)
        now = now + share * tree.answers()
        errors = [float(np.sqrt(np.mean((y[part] - now[part]) ** 2))) for part in (training, aside, fresh)]
        if best is None or errors[1] < best[2]:
            best = (trees, *errors)
        elif trees - best[0] >= patience:
            break
    return best


IDEAS = {
    "base": {}, "8 intervals": {"most": 8}, "price 10": {"price": 10.0}, "leaf by leaf": {"growth": "leaf"}, "same question": {"growth": "same"},
    "large residuals": {"sample": (0.2, 0.1)}, "city from all": {"city": "all"}, "city from the others": {"city": "others"}, "names from the others": {"city": "others", "every": True}, "photo names from the others": {"photo": "others"},
}


def main(draws):
    worst = 0.0
    for name in sys.argv[2:] or ("rent", "plant"):
        file = json.loads((HERE / f"{name}.json").read_text("utf-8"))
        rows = np.array([[np.nan if value is None else value for value in row] for row in file["rows"]], float)
        y, n = rows[:, -1], len(rows)
        for draw in range(1, draws + 1):
            order = np.array(shuffled(range(n), mulberry(draw)))
            parts = order[: int(0.6 * n)], order[int(0.6 * n) : int(0.8 * n)], order[int(0.8 * n) :]
            for idea, settings in IDEAS.items():
                key = f"{name} / {idea} / {draw}"
                if key not in SAVED:
                    continue
                settings = dict(settings)
                city, every = settings.pop("city", "before"), settings.pop("every", False)
                photo = settings.pop("photo", "before")
                columns = [as_numbers(rows[:, k].astype(int), y, parts[0], city if every or label == "city" else photo if label == "photo" else "before") if label in file.get("names", {}) else rows[:, k] for k, label in enumerate(file["columns"][:-1])]
                mine, saved = learn(columns, y, parts, **settings), SAVED[key]
                apart = max(abs(a - b) / b for a, b in zip(mine[1:], saved[1:]))
                worst = max(worst, apart)
                print(f"{key:40} {[round(value, 4) for value in mine]} {saved} {'same' if apart < 1e-4 and mine[0] == saved[0] else f'apart by {apart:.2%}'}", flush=True)
    print(f"worst: {worst:.3%}")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 2)
