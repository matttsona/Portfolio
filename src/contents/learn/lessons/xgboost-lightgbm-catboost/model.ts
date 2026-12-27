// What the lesson changes in gradient boosting, in a few short functions: residuals added up by interval, the best cut with
// a price on the answers, a city written as a number. The program of the measures (grow.ts) and the demos run these very
// functions, and the text shows them region by region. Pure (tests/unit/lesson-xgboost-lightgbm-catboost.test.ts).

/** For each interval of a column, the residuals added up and how many rows. The last one is for the rows without a value. */
export interface Bins {
  sum: number[] | Float64Array;
  count: number[] | Float64Array;
}
export interface Cut {
  /** The first interval on the right; the rows without a value go where `missing` says. */
  from: number;
  missing: "left" | "right";
  gain: number;
}

// #region fill
export function fill(bins: Bins, rows: ArrayLike<number>, interval: ArrayLike<number>, residuals: ArrayLike<number>, weight: ArrayLike<number>) {
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    bins.sum[interval[row]] += weight[row] * residuals[row];
    bins.count[interval[row]] += weight[row];
  }
}
// #endregion

// #region answer
export const answerOf = (sum: number, count: number, price: number) => sum / (count + price);
export const score = (sum: number, count: number, price: number) => (sum * sum) / (count + price);
// #endregion

// #region cut
export function bestCut({ sum, count }: Bins, price: number) {
  const last = sum.length - 1;
  const all = total(sum), rows = total(count);
  let best: Cut = { from: 0, missing: "left", gain: 0 };
  let left = 0, seen = 0;
  for (let from = 1; from <= last; from++) {
    left += sum[from - 1];
    seen += count[from - 1];
    for (const missing of ["left", "right"] as const) {
      const s = missing === "left" ? left + sum[last] : left;
      const n = missing === "left" ? seen + count[last] : seen;
      if (n === 0 || n === rows) continue;
      const gain = score(s, n, price) + score(all - s, rows - n, price) - score(all, rows, price);
      if (gain > best.gain) best = { from, missing, gain };
    }
  }
  return best;
}
// #endregion
export function total(values: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum;
}

// #region before
export function codesBefore(city: number[], y: number[], order: number[], mean: number) {
  const sum: number[] = [], count: number[] = [], codes: number[] = [];
  for (const row of order) {
    const c = city[row];
    codes[row] = ((sum[c] ?? 0) + mean) / ((count[c] ?? 0) + 1);
    sum[c] = (sum[c] ?? 0) + y[row];
    count[c] = (count[c] ?? 0) + 1;
  }
  return codes;
}
// #endregion
/** A city as a number from all its rows: its code for a row never seen, whatever the way of writing the others. */
export function codeOf(city: ArrayLike<number>, y: ArrayLike<number>, rows: ArrayLike<number>, mean: number): (city: number) => number {
  const sum: number[] = [], count: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const c = city[rows[i]];
    sum[c] = (sum[c] ?? 0) + y[rows[i]];
    count[c] = (count[c] ?? 0) + 1;
  }
  return (c) => ((sum[c] ?? 0) + mean) / ((count[c] ?? 0) + 1);
}
/** The same for the rows to learn from, each without its own answer. */
export function codesWithoutMine(city: ArrayLike<number>, y: ArrayLike<number>, rows: ArrayLike<number>, mean: number): number[] {
  const sum: number[] = [], count: number[] = [], codes: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const c = city[rows[i]];
    sum[c] = (sum[c] ?? 0) + y[rows[i]];
    count[c] = (count[c] ?? 0) + 1;
  }
  for (let i = 0; i < rows.length; i++) codes[rows[i]] = (sum[city[rows[i]]] - y[rows[i]] + mean) / count[city[rows[i]]];
  return codes;
}
