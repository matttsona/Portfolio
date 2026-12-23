// The lesson's algorithm: a straight line with two open numbers, how far it is from the data, and the least squares
// that choose the two numbers. The demos run these functions and the text shows them, region by region. Pure
// (tests/unit/lesson-regressione.test.ts).

// #region predict
export function predict(x: number, a: number, b: number) {
  return a * x + b;
}
// #endregion

// #region squares
export function sumOfSquares(x: number[], y: number[], a: number, b: number) {
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    const residual = y[i] - predict(x[i], a, b);
    sum = sum + residual * residual;
  }
  return sum;
}
// #endregion

// #region mean
export function mean(values: number[]) {
  let sum = 0;
  for (const value of values) sum = sum + value;
  return sum / values.length;
}
// #endregion

// #region fit
export const x = [-6, 4, 9, 13, 17, 23];
export const y = [6, 12, 18, 22, 19, 31];

export function* fit(x: number[], y: number[]) {
  const mx = mean(x);
  const my = mean(y);
  let products = 0;
  let squares = 0;
  for (let i = 0; i < x.length; i++) {
    products = products + (x[i] - mx) * (y[i] - my);
    squares = squares + (x[i] - mx) * (x[i] - mx);
    yield { products, squares };
  }
  const a = products / squares;
  const b = my - a * mx;
  yield { products, squares, a, b };
}
// #endregion

export interface Line {
  a: number;
  b: number;
}
/** The line of least squares. */
export function fitted(x: number[], y: number[]): Line {
  let line: Line = { a: 0, b: 0 };
  for (const step of fit(x, y)) if ("a" in step) line = { a: step.a!, b: step.b! };
  return line;
}

/** The sum of squares, one day at a time. */
export function* walk(x: number[], y: number[], a: number, b: number) {
  for (let i = 0; i < x.length; i++) {
    const guess = predict(x[i], a, b), residual = y[i] - guess;
    yield { i, guess, residual, square: residual * residual, sum: sumOfSquares(x.slice(0, i + 1), y.slice(0, i + 1), a, b) };
  }
}

/** How far from the data, on average: the mean of the distances, and the square root of the mean square. */
export function judge(x: number[], y: number[], { a, b }: Line): { mae: number; rmse: number } {
  const distances = x.map((v, i) => Math.abs(y[i] - predict(v, a, b)));
  return { mae: mean(distances), rmse: Math.sqrt(sumOfSquares(x, y, a, b) / x.length) };
}
/** The share of the squares of the mean that the line takes away. */
export const rSquared = (x: number[], y: number[], { a, b }: Line) => 1 - sumOfSquares(x, y, a, b) / sumOfSquares(x, y, 0, mean(y));
