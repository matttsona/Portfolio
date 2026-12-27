// The lesson's calculations: the table of the covariances of two columns, and the arrow that turns under it until it only
// stretches. The demos run these functions and the text shows them, region by region. Pure (tests/unit/lesson-pca.test.ts).

// #region points
export const a = [13, 15, 5, 7];
export const b = [24, 20, 20, 16];
export const start = [3, -1];
// #endregion

export const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);

// #region covariance
export function covariance(a: number[], b: number[]) {
  const meanA = mean(a);
  const meanB = mean(b);
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - meanA) * (b[i] - meanB);
  }
  return sum / a.length;
}
// #endregion

// #region turn
export function* turn(table: number[][], start: number[]) {
  let arrow = unit(start);
  let change = 1;
  while (change > 0.001) {
    const moved = table.map((row) => dot(row, arrow));
    const stretch = Math.hypot(...moved);
    const next = unit(moved);
    change = Math.hypot(...next.map((value, j) => value - arrow[j]));
    yield { arrow, moved, stretch, change };
    arrow = next;
  }
}
// #endregion

// #region unit
export function unit(arrow: number[]) {
  const long = Math.hypot(...arrow);
  return arrow.map((value) => value / long);
}
// #endregion
