// The lesson's algorithm: a straight border with the widest street, found by going down the slope of its cost. The demos
// run these functions and the text shows them, region by region. Pure (tests/unit/lesson-svm.test.ts).

// #region score
export function score(point: number[], w: number[], b: number) {
  return w[0] * point[0] + w[1] * point[1] + b;
}
// #endregion

// #region descend
export const C = 1;
export const rate = 0.01;
export const calm = 0.01;

export function* descend(points: number[][], side: number[], C: number, rate: number, calm: number, steps: number) {
  const w = [0, 0];
  let b = 0;
  for (let step = 1; step <= steps; step++) {
    const slope = [w[0], w[1], 0];
    let pushing = 0;
    for (let i = 0; i < points.length; i++) {
      if (side[i] * score(points[i], w, b) >= 1) continue;
      slope[0] -= C * side[i] * points[i][0];
      slope[1] -= C * side[i] * points[i][1];
      slope[2] -= C * side[i];
      pushing += 1;
    }
    const pace = rate / (1 + calm * step);
    w[0] -= pace * slope[0];
    w[1] -= pace * slope[1];
    b -= pace * slope[2];
    yield { step, pushing, w: [...w], b };
  }
}
// #endregion
