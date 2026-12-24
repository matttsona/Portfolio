// The lesson's calculations: the height of a trail and its slope, measured and exact, and the two slopes of a
// mountain. The demos run these functions and the text shows them, region by region. Pure
// (tests/unit/lesson-derivate.test.ts).

// #region altitude
export function altitude(x: number) {
  return 10 * x ** 3 - 90 * x ** 2 + 240 * x + 1000;
}
// #endregion

// #region exact
export function slopeAt(x: number) {
  return 30 * x ** 2 - 180 * x + 240;
}
// #endregion

// #region measure
export const start = 1;

export function* measure(start: number) {
  for (const h of [1, 0.5, 0.1, 0.01, 0.001]) {
    const climb = altitude(start + h) - altitude(start);
    yield { h, climb, slope: climb / h };
  }
}
// #endregion

// #region gradient
export function gradient(height: (x: number, y: number) => number, x: number, y: number) {
  const h = 0.000001;
  const east = (height(x + h, y) - height(x, y)) / h;
  const north = (height(x, y + h) - height(x, y)) / h;
  return { east, north };
}
// #endregion
