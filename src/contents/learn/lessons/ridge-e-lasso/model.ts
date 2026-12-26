// The lesson's algorithm: a line with many columns and a price on its weights, found one weight at a time. The demos run
// these functions and the text shows them, region by region. Pure (tests/unit/lesson-ridge-e-lasso.test.ts).

// #region shrink
export function shrink(value: number, by: number) {
  if (value > by) return value - by;
  if (value < -by) return value + by;
  return 0;
}
// #endregion

// #region descend
export const absolute = 100;
export const squared = 0;

export function* descend(x: number[][], y: number[], absolute: number, squared: number, rounds: number) {
  const w = x.map(() => 0);
  const left = [...y];
  for (let round = 0; round < rounds; round++) {
    for (let j = 0; j < x.length; j++) {
      let pull = 0;
      let size = 0;
      for (let i = 0; i < y.length; i++) {
        pull += x[j][i] * (left[i] + x[j][i] * w[j]);
        size += x[j][i] * x[j][i];
      }
      const next = shrink(pull, absolute / 2) / (size + squared);
      for (let i = 0; i < y.length; i++) left[i] += x[j][i] * (w[j] - next);
      w[j] = next;
      yield { round, j, pull, size, w: [...w] };
    }
  }
}
// #endregion
