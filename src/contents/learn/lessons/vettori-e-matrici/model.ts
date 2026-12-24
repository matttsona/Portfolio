// The lesson's calculations: the dot product, lengths and angles, three distances, a matrix times a vector. The demos
// run these functions and the text shows them, region by region. Pure (tests/unit/lesson-vettori.test.ts).

// #region dot
export function dot(a: number[], b: number[]) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}
// #endregion

// #region cosine
export function length(a: number[]) {
  return Math.sqrt(dot(a, a));
}
export function cosine(a: number[], b: number[]) {
  return dot(a, b) / (length(a) * length(b));
}
// #endregion

// #region multiply
export const tastes = [3, 1, -2];

export function* multiply(table: number[][], tastes: number[]) {
  const scores: number[] = [];
  for (const film of table) {
    scores.push(0);
    for (let i = 0; i < film.length; i++) {
      scores[scores.length - 1] += film[i] * tastes[i];
      yield scores;
    }
  }
}
// #endregion

export const euclidean = (a: number[], b: number[]) => length(a.map((x, i) => x - b[i]));
export const manhattan = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0);
/** 0 for the same direction, 1 at a right angle, 2 for opposite ones. */
export const cosineDistance = (a: number[], b: number[]) => 1 - cosine(a, b);

/** The whole product, without the steps. */
export const times = (table: readonly number[][], vector: number[]) => table.map((row) => dot(row, vector));
