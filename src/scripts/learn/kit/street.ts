// The widest street between two groups, seen from the points: how much each one holds it up (SMO). All it asks is how
// alike each pair of points is, so that the border can also be a curve. Pure: no DOM.

/** The price of being inside the street: one for all, or one for each case. */
export type Price = number | readonly number[];
export interface Forces {
  /** How much each case holds the street up: 0 for whoever is beyond the edge, its price at most. */
  push: number[];
  /** The fixed number of the score. */
  b: number;
  /** Pairs of cases moved. */
  moves: number;
}
/**
 * The lowest cost, exactly: two pushes at a time, up or down together so that the two groups (`y`, 1 or -1) keep pushing
 * alike (the way of SMO; the pair is chosen as in LIBSVM). `alike[i][j]` is the dot product of cases i and j, or a kernel.
 */
export function hold(alike: readonly (readonly number[])[], y: readonly number[], price: Price, tolerance = 1e-8): Forces {
  const n = y.length, C = typeof price === "number" ? Array<number>(n).fill(price) : price, push = Array<number>(n).fill(0), slope = Array<number>(n).fill(-1);
  const up = (i: number) => (y[i] > 0 ? push[i] < C[i] : push[i] > 0), down = (i: number) => (y[i] > 0 ? push[i] > 0 : push[i] < C[i]);
  let high = 0, low = 0, moves = 0;
  for (; moves < 1_000_000; moves++) {
    let i = -1, j = -1, best = 0;
    high = -Infinity;
    low = Infinity;
    for (let k = 0; k < n; k++) if (up(k) && -y[k] * slope[k] > high) [high, i] = [-y[k] * slope[k], k];
    for (let k = 0; k < n; k++) {
      if (!down(k)) continue;
      const here = -y[k] * slope[k], gap = high - here;
      low = Math.min(low, here);
      const gain = gap > 0 ? gap ** 2 / Math.max(1e-12, alike[i][i] + alike[k][k] - 2 * alike[i][k]) : 0;
      if (gain > best) [best, j] = [gain, k];
    }
    if (high - low < tolerance || j < 0) break;
    const room = (k: number, way: number) => (way > 0 ? C[k] - push[k] : push[k]);
    const move = Math.min((high + y[j] * slope[j]) / Math.max(1e-12, alike[i][i] + alike[j][j] - 2 * alike[i][j]), room(i, y[i]), room(j, -y[j]));
    // (Exactly 0 or C at the ends: these are what tells who holds the street.)
    const set = (k: number, way: number) => (push[k] = move === room(k, way) ? (way > 0 ? C[k] : 0) : push[k] + way * move);
    set(i, y[i]);
    set(j, -y[j]);
    for (let k = 0; k < n; k++) slope[k] += y[k] * move * (alike[i][k] - alike[j][k]);
  }
  return { b: (high + low) / 2, push, moves };
}
