// The lesson's algorithm: small trees in a row, each grown on what the ones before it got wrong. The demos run these
// functions and the text shows them, region by region. Pure (tests/unit/lesson-boosting.test.ts).

/** A day as the algorithm sees it: x, its columns (numbers); y, the bikes rented, in thousands. */
export interface Day {
  x: number[];
  y: number;
}
/** A tree that answers with a number. Without a question it is a leaf: it answers `value`. */
export interface Tree {
  value: number;
  /** "Is column k at least t?" */
  k?: number;
  t?: number;
  no?: Tree;
  yes?: Tree;
}

// The worked example: six real days without rain or snow (days.ts), in round numbers.
// #region settings
export const x = [-4, 6, 14, 22, 29, 31];
export const y = [7, 19, 27, 31, 28, 20];
export const share = 0.5;
export const trees = 3;
export const depth = 1;
// #endregion
export const table = (x: readonly number[], y: readonly number[]): Day[] => x.map((value, i) => ({ x: [value], y: y[i] }));

// #region mean
export function mean(values: number[]) {
  let sum = 0;
  for (const value of values) sum = sum + value;
  return sum / values.length;
}
// #endregion

/** Two sums closer than this are the same: only the last bits of a double differ. */
export const TINY = 1e-9;
export interface Cut {
  k: number;
  t: number;
  /** How much of the sum of squares goes. */
  gain: number;
}
/**
 * The question that leaves the lowest sum of squares when each side answers its own mean. The points tried are those
 * halfway between neighbouring values, as in the lessons on trees; here in one pass over the days put in order, instead
 * of one for each point. `columns`: those it may ask about, all of them if left out.
 */
export function bestCut(days: readonly Day[], values: readonly number[], columns: readonly number[] = days[0].x.map((_, k) => k)): Cut | undefined {
  const n = days.length, total = values.reduce((sum, value) => sum + value, 0), whole = (total * total) / n;
  let best: Cut | undefined;
  for (const k of columns) {
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => days[a].x[k] - days[b].x[k]);
    let left = 0;
    for (let i = 1; i < n; i++) {
      left += values[order[i - 1]];
      const before = days[order[i - 1]].x[k], after = days[order[i]].x[k];
      if (before === after) continue;
      const gain = (left * left) / i + (total - left) ** 2 / (n - i) - whole;
      if (gain > (best?.gain ?? 0) + TINY) best = { k, t: (before + after) / 2, gain };
    }
  }
  return best;
}

// #region grow
export function growTree(days: Day[], values: number[], depth: number): Tree {
  const value = mean(values);
  const cut = depth > 0 ? bestCut(days, values) : undefined;
  if (!cut) return { value };
  const { k, t } = cut;
  const no = (_: unknown, i: number) => days[i].x[k] < t;
  const yes = (_: unknown, i: number) => days[i].x[k] >= t;
  return {
    value, k, t,
    no: growTree(days.filter(no), values.filter(no), depth - 1),
    yes: growTree(days.filter(yes), values.filter(yes), depth - 1),
  };
}
// #endregion

// #region answer
export function answer(tree: Tree, x: number[]): number {
  if (tree.k === undefined) return tree.value;
  return answer(x[tree.k] >= tree.t! ? tree.yes! : tree.no!, x);
}
// #endregion

// #region boost
export function* boost(days: Day[], trees: number, share: number, depth: number) {
  const start = mean(days.map((day) => day.y));
  const row: Tree[] = [];
  let F = days.map(() => start);
  yield { start, row, F };
  for (let m = 1; m <= trees; m++) {
    const residuals = days.map((day, i) => day.y - F[i]);
    const h = growTree(days, residuals, depth);
    row.push(h);
    F = days.map((day, i) => F[i] + share * answer(h, day.x));
    yield { start, row, F };
  }
}
// #endregion

// #region predict
export function predict(x: number[], start: number, row: Tree[], share: number) {
  let F = start;
  for (const h of row) F = F + share * answer(h, x);
  return F;
}
// #endregion

// #region stop
export function* learn(training: Day[], fresh: Day[], trees: number, share: number, depth: number, patience: number) {
  let F: number[] = [];
  let best = Infinity;
  let kept = 0;
  for (const step of boost(training, trees, share, depth)) {
    const m = step.row.length;
    if (m === 0) F = fresh.map(() => step.start);
    else F = fresh.map((day, i) => F[i] + share * answer(step.row[m - 1], day.x));
    const error = judge(fresh, F).rmse;
    if (error < best) {
      best = error;
      kept = m;
    }
    yield { m, error, kept, best, seen: judge(training, step.F).rmse };
    if (m - kept >= patience) return;
  }
}
// #endregion
export interface Progress {
  /** How many trees so far. */
  m: number;
  /** The RMSE on the days kept aside, and on the training ones. */
  error: number;
  seen: number;
  /** The number of trees with the lowest error so far, and that error. */
  kept: number;
  best: number;
}

export const squares = (values: readonly number[]): number => values.reduce((sum, value) => sum + value * value, 0);
/** How far the answers are from the data: the mean of the distances, and the square root of the mean square. */
export function judge(days: readonly Day[], answers: readonly number[]): { mae: number; rmse: number } {
  const residuals = days.map(({ y }, i) => y - answers[i]);
  return { mae: residuals.reduce((sum, value) => sum + Math.abs(value), 0) / days.length, rmse: Math.sqrt(squares(residuals) / days.length) };
}
