// The lesson's calculations: how much each point listens to the others, and the pushes and pulls that move the points of
// the map until the two agree. The demos run these functions and the text shows them, region by region. For hundreds of
// points fast.ts does the same sums in less time. Pure (tests/unit/lesson-mappe-di-dati.test.ts).

// #region points
export const a = [1, 2, 1, 4, 5, 4];
export const b = [1, 1, 2, 3, 4, 4];
export const c = [1, 1, 2, 1, 1, 2];
export const perplexity = 2.5;
// #endregion

/** A point on the map: two numbers. */
export type Place = [number, number];

// #region squared
export function squared(p: number[], q: number[]) {
  let sum = 0;
  for (let k = 0; k < p.length; k++) {
    sum += (p[k] - q[k]) ** 2;
  }
  return sum;
}
// #endregion

// #region listen
export function listen(far: number[], width: number) {
  const nearest = Math.min(...far);
  const heights = far.map((d) => Math.exp((nearest - d) / (2 * width ** 2)));
  const total = heights.reduce((sum, height) => sum + height, 0);
  return heights.map((height) => height / total);
}
// #endregion

// #region heard
export function heard(shares: number[]) {
  let bits = 0;
  for (const share of shares) {
    if (share > 0) bits -= share * Math.log2(share);
  }
  return 2 ** bits;
}
// #endregion

// #region widthFor
export function widthFor(far: number[], perplexity: number) {
  let low = 0;
  let high = 1;
  while (heard(listen(far, high)) < perplexity) high = high * 2;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (heard(listen(far, middle)) < perplexity) low = middle;
    else high = middle;
  }
  return high;
}
// #endregion

/** The weight of each pair among the data: the two shares, one for each way, over the number of points. All the pairs together make 1. */
export function pairsOf(rows: number[][], perplexity: number): number[][] {
  const shares = rows.map((row, i) => {
    const far = rows.filter((_, j) => j !== i).map((other) => squared(row, other)), list = listen(far, widthFor(far, perplexity));
    return [...list.slice(0, i), 0, ...list.slice(i)];
  });
  return shares.map((row, i) => row.map((share, j) => (share + shares[j][i]) / rows.length));
}

// #region nearness
export function nearness(map: Place[]) {
  return map.map((p) => map.map((q) => (p === q ? 0 : 1 / (1 + squared(p, q)))));
}
// #endregion

// #region pulls
export function pulls(map: Place[], above: number[][]) {
  const near = nearness(map);
  const total = totalOf(near);
  return map.map((p, i) => {
    const pull: Place = [0, 0];
    map.forEach((q, j) => {
      const strength = 2 * (above[i][j] - near[i][j] / total) * near[i][j];
      pull[0] += strength * (q[0] - p[0]);
      pull[1] += strength * (q[1] - p[1]);
    });
    return pull;
  });
}
// #endregion

// #region total
export function totalOf(near: number[][]) {
  return near.flat().reduce((sum, value) => sum + value, 0) / 2;
}
// #endregion

/** How far the map is from the data: the divergence between the weights of the pairs, in bits. */
export function divergence(above: number[][], map: Place[]): number {
  const near = nearness(map), total = totalOf(near);
  let bits = 0;
  above.forEach((row, i) => row.forEach((p, j) => j > i && p > 0 && (bits += p * Math.log2((p * total) / near[i][j]))));
  return bits;
}

// #region descend
export function* descend(above: number[][], start: Place[], rate: number, steps: number) {
  let map = start;
  for (let step = 0; step <= steps; step++) {
    const pull = pulls(map, above);
    yield { step, map, pull };
    map = map.map(([x, y], i): Place => [x + rate * pull[i][0], y + rate * pull[i][1]]);
  }
}
// #endregion
