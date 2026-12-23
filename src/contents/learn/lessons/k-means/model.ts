// The lesson's algorithm: k-means on points with two measures. The demos run these functions and the text shows them,
// region by region. Pure (tests/unit/lesson-kmeans.test.ts).

/** Two measures, x across and y up: here the flipper and the bill of a penguin. Neither is a label. */
export interface Point {
  x: number;
  y: number;
}

// #region squared
export function squared(p: Point, c: Point) {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return dx * dx + dy * dy;
}
// #endregion

// #region nearest
export function nearest(p: Point, centres: Point[]) {
  let best = 0;
  for (let g = 1; g < centres.length; g++) {
    if (squared(p, centres[g]) < squared(p, centres[best])) best = g;
  }
  return best;
}
// #endregion

// #region centre
export function centreOf(points: Point[], groups: number[], g: number, old: Point) {
  let x = 0;
  let y = 0;
  let n = 0;
  for (let i = 0; i < points.length; i++) {
    if (groups[i] === g) {
      x = x + points[i].x;
      y = y + points[i].y;
      n = n + 1;
    }
  }
  if (n === 0) return old;
  return { x: x / n, y: y / n };
}
// #endregion

// #region total
export function total(points: Point[], groups: number[], centres: Point[]) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    sum = sum + squared(points[i], centres[groups[i]]);
  }
  return sum;
}
// #endregion

// #region means
export function* kMeans(points: Point[], start: Point[]) {
  const centres = [...start];
  const groups = points.map(() => -1);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < points.length; i++) {
      const g = nearest(points[i], centres);
      if (g !== groups[i]) changed = true;
      groups[i] = g;
    }
    yield { groups, centres };
    for (let g = 0; g < centres.length; g++) {
      centres[g] = centreOf(points, groups, g, centres[g]);
    }
    yield { groups, centres };
  }
}
// #endregion

export interface Division {
  groups: number[];
  centres: Point[];
}
/** The last step of a run, and how many rounds it took (the last one only finds that nothing changes). */
export function settle(points: Point[], start: Point[]): Division & { total: number; rounds: number } {
  let last: Division = { groups: [], centres: start }, steps = 0;
  for (const step of kMeans(points, start)) {
    last = step;
    steps++;
  }
  return { groups: [...last.groups], centres: [...last.centres], total: total(points, last.groups, last.centres), rounds: steps / 2 };
}

/** The twelve penguins of the lesson, and where its two centres start: on the last and on the eighth of them. */
// #region data
export const flipper = [187, 190, 195, 185, 193, 217, 218, 230, 212, 228, 221, 228];
export const bill = [36, 39, 36, 39, 35, 46, 48, 52, 49, 56, 48, 51];
export const startFlipper = [228, 230];
export const startBill = [51, 52];
// #endregion
/** Two lists as points. (Of centres only the whole ones count: two lists changed one at a time may differ in length.) */
export const pointsOf = (x: readonly number[], y: readonly number[]): Point[] => x.slice(0, y.length).map((v, i) => ({ x: v, y: y[i] }));
export const twelve = pointsOf(flipper, bill);
export const START = pointsOf(startFlipper, startBill);
