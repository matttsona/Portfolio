// The lesson's calculations: how far a value is from the middle of the others, how many random cuts leave a case alone,
// how crowded it is around a case and around its neighbours. The demos run these functions and the text shows them,
// region by region. Pure (tests/unit/lesson-anomalie.test.ts).

/** A case: a number for each column. */
export type Row = readonly number[];

export const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export function spread(values: readonly number[]): number {
  const middle = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - middle) ** 2)));
}
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b), half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

// #region payments
export const usual = [8, 9, 9, 10, 11, 11, 12, 13, 14];
// #endregion

// #region ruler
export function steps(value: number, values: number[]) {
  const middle = median(values);
  const typical = median(values.map((v) => Math.abs(v - middle)));
  return Math.abs(value - middle) / typical;
}
// #endregion

// #region cuts
export function* cuts(rows: Row[], who: Row, random: () => number) {
  let box = rows;
  while (box.length > 1) {
    const open = who.map((_, j) => j).filter((j) => box.some((row) => row[j] !== who[j]));
    if (!open.length) return; // identical cases
    const column = open[Math.floor(random() * open.length)];
    const values = box.map((row) => row[column]);
    const low = Math.min(...values);
    const cut = low + random() * (Math.max(...values) - low);
    box = box.filter((row) => (row[column] > cut) === (who[column] > cut));
    yield { column, cut, box };
  }
}
// #endregion

// #region score
export function score(meanCuts: number, rows: number) {
  let harmonic = 0;
  for (let i = 1; i < rows; i++) harmonic += 1 / i;
  const expected = 2 * harmonic - (2 * (rows - 1)) / rows;
  return 2 ** (-meanCuts / expected);
}
// #endregion

export const distance = (a: Row, b: Row) => Math.hypot(...a.map((value, j) => value - b[j]));

// #region neighbours
export function neighbours(rows: Row[], i: number, k: number) {
  const others = rows.map((row, j) => ({ j, far: distance(rows[i], row) }));
  others.splice(i, 1);
  return others.sort((a, b) => a.far - b.far).slice(0, k);
}
// #endregion

// #region local
export function local(rows: Row[], k: number) {
  const near = rows.map((_, i) => neighbours(rows, i, k));
  const reach = near.map((list) => list[k - 1].far);
  const room = near.map((list) => mean(list.map(({ j, far }) => Math.max(far, reach[j]))));
  return near.map((list, i) => room[i] * mean(list.map(({ j }) => 1 / room[j])));
}
// #endregion
