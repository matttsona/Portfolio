// The lesson's algorithm: the four outcomes of a rule with one threshold, the measures taken on them, and the search
// for the threshold that costs least. The demos run these functions and the text shows them, region by region.
// Pure (tests/unit/lesson-errori.test.ts).

// #region outcomes
export function outcomes(x: number[], y: number[], t: number) {
  const cells = { tp: 0, fp: 0, fn: 0, tn: 0 };
  for (let i = 0; i < x.length; i++) {
    const positive = x[i] >= t;
    const patient = y[i] === 1;
    if (positive && patient) cells.tp++;
    if (positive && !patient) cells.fp++;
    if (!positive && patient) cells.fn++;
    if (!positive && !patient) cells.tn++;
  }
  return cells;
}
// #endregion
export type Cells = ReturnType<typeof outcomes>;
export type Cell = keyof Cells;

// #region measures
export function precision(cells: Cells) {
  return cells.tp / (cells.tp + cells.fp);
}

export function recall(cells: Cells) {
  return cells.tp / (cells.tp + cells.fn);
}
// #endregion

export const total = ({ tp, fp, fn, tn }: Cells) => tp + fp + fn + tn;
export const accuracy = (cells: Cells) => (cells.tp + cells.tn) / total(cells);
export const f1 = ({ tp, fp, fn }: Cells) => (2 * tp) / (2 * tp + fp + fn);
/** The same, from the two measures. */
export const f1Of = (p: number, r: number) => (p + r === 0 ? 0 : (2 * p * r) / (p + r));

/** The thresholds tried: whole numbers, in U/L. */
export const LOWEST = 20, HIGHEST = 120;

// #region choose
export const x = [35.6, 48.4, 95.4, 19.4, 22, 24.8, 27.8, 31.9, 35.8, 26.4, 42.3, 52.6];
export const y = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
export const missed = 10;
export const alarm = 1;

export function* choose(x: number[], y: number[], missed: number, alarm: number) {
  const best = { t: 0, cost: Infinity };
  for (let t = 20; t <= 120; t++) {
    const cells = outcomes(x, y, t);
    const cost = cells.fn * missed + cells.fp * alarm;
    if (cost < best.cost) {
      best.t = t;
      best.cost = cost;
    }
    yield { t, cells, cost, best };
  }
}
// #endregion

/** The threshold chosen, with its cost. */
export function chosen(x: number[], y: number[], missed: number, alarm: number): { t: number; cost: number } {
  let best = { t: 0, cost: 0 };
  for (const step of choose(x, y, missed, alarm)) best = step.best;
  return best;
}

/** The outcome of one case. */
export const cellOf = (x: number, y: number, t: number): Cell => (x >= t ? (y ? "tp" : "fp") : y ? "fn" : "tn");

/** outcomes() one case at a time: at each step, the cells with those looked at so far. */
export function* sort(x: readonly number[], y: readonly number[], t: number) {
  for (let i = 0; i < x.length; i++) yield { i, cell: cellOf(x[i], y[i], t), cells: outcomes(x.slice(0, i + 1), y.slice(0, i + 1), t) };
}

/** outcomes() at each threshold, from the lowest up. */
export function* sweep(x: number[], y: number[]) {
  for (let t = LOWEST; t <= HIGHEST; t++) yield { t, cells: outcomes(x, y, t) };
}

/** The same model on a thousand people, `ill` of them patients: it is right as often as it was on each group. */
export function among(ill: number, cells: Cells, all = 1000): Cells {
  const tp = Math.round((ill * cells.tp) / (cells.tp + cells.fn)), fp = Math.round(((all - ill) * cells.fp) / (cells.fp + cells.tn));
  return { tp, fp, fn: ill - tp, tn: all - ill - fp };
}

/** A point of the ROC curve for each threshold that changes something, from "never positive" to "always positive". */
export function roc(x: number[], y: number[]): { t: number; far: number; recall: number }[] {
  return [Infinity, ...[...new Set(x)].sort((a, b) => b - a)].map((t) => {
    const { tp, fp, fn, tn } = outcomes(x, y, t);
    return { t, far: fp / (fp + tn), recall: tp / (tp + fn) };
  });
}
/** The area under it, slice by slice. */
export function area(points: readonly { far: number; recall: number }[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += ((points[i].far - points[i - 1].far) * (points[i].recall + points[i - 1].recall)) / 2;
  return sum;
}
