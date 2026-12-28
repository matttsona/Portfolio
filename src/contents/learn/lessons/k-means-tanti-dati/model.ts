// The lesson's algorithms: a centre that moves for every point, the step of mini-batch k-means and the one of e-means. The demos
// run these very functions and the text shows them, region by region. Pure (tests/unit/lesson-k-means-tanti-dati.test.ts).

/** Its measures, one after the other. */
export type Point = number[];

export function squared(p: Point, c: Point) {
  let sum = 0;
  for (let j = 0; j < p.length; j++) sum += (p[j] - c[j]) * (p[j] - c[j]);
  return sum;
}
export function nearest(p: Point, centres: Point[]) {
  let best = 0, least = squared(p, centres[0]);
  for (let g = 1; g < centres.length; g++) {
    const far = squared(p, centres[g]);
    if (far < least) {
      least = far;
      best = g;
    }
  }
  return best;
}

// #region move
export function move(centre: Point, point: Point, share: number) {
  for (let j = 0; j < centre.length; j++) {
    centre[j] = centre[j] + share * (point[j] - centre[j]);
  }
}
// #endregion

// #region handful
export function miniBatch(handful: Point[], centres: Point[], seen: number[]) {
  const groups = handful.map((p) => nearest(p, centres));
  handful.forEach((p, i) => {
    const g = groups[i];
    seen[g] = seen[g] + 1;
    move(centres[g], p, 1 / seen[g]);
  });
}
// #endregion

// #region fade
export function eMeans(handful: Point[], centres: Point[], weight: number[], step: number) {
  const groups = handful.map((p) => nearest(p, centres));
  for (let g = 0; g < centres.length; g++) weight[g] = (1 - step) * weight[g];
  handful.forEach((p, i) => {
    const g = groups[i];
    weight[g] = weight[g] + step;
    move(centres[g], p, step / weight[g]);
  });
}
// #endregion
