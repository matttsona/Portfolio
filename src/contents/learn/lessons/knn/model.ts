// The lesson's algorithm: the k nearest neighbours. The demos run it and the text shows it.
// Pure (tests/unit/lesson-knn.test.ts).

export interface Point {
  x: number;
  y: number;
}

// #region squared
export function squared(p: Point, q: Point) {
  const across = p.x - q.x;
  const up = p.y - q.y;
  return across * across + up * up;
}
// #endregion

// #region nearest
export const flipper = 200;
export const bill = 45;
export const k = 3;

export function nearest(known: Point[], p: Point, k: number) {
  const list = known.map((q, i) => ({ i, far: squared(p, q) }));
  list.sort((a, b) => a.far - b.far);
  return list.slice(0, k);
}
// #endregion

// #region vote
export function vote(labels: string[]) {
  let best = labels[0];
  for (const label of labels) {
    const votes = labels.filter((other) => other === label).length;
    const most = labels.filter((other) => other === best).length;
    if (votes > most) best = label;
  }
  return best;
}
// #endregion

// #region difference
export function difference(a: number[], b: number[]) {
  const shared = a.filter((word) => b.includes(word)).length;
  const all = a.length + b.length - shared;
  return 1 - shared / all;
}
// #endregion

/** The words that are in one message only. */
export const unshared = (a: readonly number[], b: readonly number[]) => a.length + b.length - 2 * a.filter((word) => b.includes(word)).length;

/** The indexes from the nearest to the farthest; at the same distance, in the order of the list. */
export const inOrder = (distances: ArrayLike<number>): number[] => Array.from(distances, (_, i) => i).sort((a, b) => distances[a] - distances[b] || a - b);

/** Five rounds of cross-validation on rows already in a drawn order: the errors with each k, all together. */
export function rounds(rows: readonly (readonly number[])[], labels: readonly string[], ks: readonly number[], folds = 5): number[] {
  const errors = ks.map(() => 0);
  rows.forEach((row, i) => {
    const others = rows.map((_, j) => j).filter((j) => j % folds !== i % folds);
    const order = inOrder(others.map((j) => rows[j].reduce((sum, value, c) => sum + (value - row[c]) ** 2, 0))).slice(0, Math.max(...ks)).map((at) => labels[others[at]]);
    ks.forEach((k, at) => (errors[at] += Number(vote(order.slice(0, k)) !== labels[i])));
  });
  return errors;
}

/** The same numbers from the same seed (mulberry32). */
export function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A number drawn from the bell curve: mean 0, typical distance 1. */
export const bell = (draw: () => number) => Math.sqrt(-2 * Math.log(1 - draw())) * Math.cos(2 * Math.PI * draw());
