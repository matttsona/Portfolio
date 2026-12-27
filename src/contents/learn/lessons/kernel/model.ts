// The lesson's calculations: the same dot product up there, column by column, and down here in one go; the bell, and the
// score as a sum of bells. The demos run these functions and the text shows them, region by region. Pure
// (tests/unit/lesson-kernel.test.ts).

// #region columns
export function columns(p: number[]) {
  const r = Math.sqrt(2);
  return [1, r * p[0], r * p[1], p[0] * p[0], p[1] * p[1], r * p[0] * p[1]];
}
// #endregion

// #region above
export const x = [1, 2];
export const z = [3, 1];

export function* above(x: number[], z: number[]) {
  const a = columns(x);
  const b = columns(z);
  let sum = 0;
  for (let j = 0; j < a.length; j++) {
    sum += a[j] * b[j];
    yield { column: j, sum };
  }
}
// #endregion

// #region below
export function below(x: number[], z: number[]) {
  const inner = x[0] * z[0] + x[1] * z[1] + 1;
  return inner * inner;
}
// #endregion

// #region bell
export function bell(x: number, z: number, gamma: number) {
  return Math.exp(-gamma * (x - z) ** 2);
}
// #endregion

// #region score
export function score(x: number, points: number[], force: number[], side: number[], b: number, gamma: number) {
  let sum = b;
  for (let i = 0; i < points.length; i++) {
    sum += force[i] * side[i] * bell(points[i], x, gamma);
  }
  return sum;
}
// #endregion
