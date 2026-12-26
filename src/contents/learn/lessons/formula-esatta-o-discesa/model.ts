// The lesson's algorithms: the sums of the exact formula and the equations they make, a step of the descent, the columns
// put at right angles, and the descent that remembers. The demos run these very functions and the text shows them, region
// by region. Pure (tests/unit/lesson-formula-esatta-o-discesa.test.ts).

/** One sum for each pair of columns (`pairs[j][k]`, k from j on: the others are the same), one for each column with the answers. */
export interface Sums {
  pairs: number[][];
  answers: number[];
}
export const emptySums = (columns: number): Sums => ({ pairs: Array.from({ length: columns }, () => new Array<number>(columns).fill(0)), answers: new Array<number>(columns).fill(0) });

// #region add
export function addRow({ pairs, answers }: Sums, row: number[], y: number) {
  for (let j = 0; j < row.length; j++) {
    answers[j] += row[j] * y;
    const sums = pairs[j];
    for (let k = j; k < row.length; k++) sums[k] += row[j] * row[k];
  }
}
// #endregion

// #region eliminate
export function eliminate({ pairs, answers }: Sums, p: number) {
  const first = pairs[p];
  for (let i = p + 1; i < answers.length; i++) {
    const share = first[i] / first[p];
    for (let k = i; k < answers.length; k++) pairs[i][k] -= share * first[k];
    answers[i] -= share * answers[p];
  }
}
// #endregion

// #region back
export function goBack({ pairs, answers }: Sums) {
  const weights = [...answers];
  for (let i = weights.length - 1; i >= 0; i--) {
    for (let k = i + 1; k < weights.length; k++) weights[i] -= pairs[i][k] * weights[k];
    weights[i] /= pairs[i][i];
  }
  return weights;
}
// #endregion

/** The exact formula, whole. It changes the sums it is given. */
export function solve(sums: Sums): number[] {
  for (let p = 0; p < sums.answers.length - 1; p++) eliminate(sums, p);
  return goBack(sums);
}
export function byFormula(rows: readonly number[][], y: readonly number[]): number[] {
  const sums = emptySums(rows[0].length);
  rows.forEach((row, i) => addRow(sums, row, y[i]));
  return solve(sums);
}

// #region step
export function step(rows: number[][], y: number[], weights: number[], rate: number, from = 0, to = rows.length) {
  const slopes = weights.map(() => 0);
  for (let i = from; i < to; i++) {
    const row = rows[i];
    let residual = y[i];
    for (let j = 0; j < row.length; j++) residual -= row[j] * weights[j];
    for (let j = 0; j < row.length; j++) slopes[j] -= residual * row[j];
  }
  const move = (2 * rate) / (to - from);
  for (let j = 0; j < weights.length; j++) weights[j] -= move * slopes[j];
}
// #endregion

// #region angles
export function atRightAngles(columns: number[][], y: number[]) {
  const sums = emptySums(columns.length);
  for (let j = 0; j < columns.length; j++) {
    const length = Math.sqrt(dot(columns[j], columns[j]));
    const direction = columns[j].map((value) => value / length);
    sums.pairs[j][j] = length;
    for (let k = j + 1; k < columns.length; k++) {
      sums.pairs[j][k] = dot(direction, columns[k]);
      columns[k] = without(columns[k], sums.pairs[j][k], direction);
    }
    sums.answers[j] = dot(direction, y);
    y = without(y, sums.answers[j], direction);
  }
  return goBack(sums);
}
// #endregion
function dot(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}
const without = (values: readonly number[], much: number, direction: readonly number[]) => values.map((value, i) => value - much * direction[i]);
/** The same rows, column by column. */
export const turned = (rows: readonly number[][]) => rows[0].map((_, j) => rows.map((row) => row[j]));

/** The descent that remembers its way (conjugate gradients): the counts of the lesson run it, no demo does. */
export function* remember(rows: number[][], y: number[]) {
  const weights = rows[0].map(() => 0);
  let left = [...y];
  let slopes = weights.map((_, j) => rows.reduce((sum, row, i) => sum + row[j] * left[i], 0));
  let way = slopes;
  while (true) {
    const change = rows.map((row) => dot(row, way));
    const steep = dot(slopes, slopes);
    const move = steep / dot(change, change);
    weights.forEach((_, j) => (weights[j] += move * way[j]));
    left = left.map((value, i) => value - move * change[i]);
    slopes = weights.map((_, j) => rows.reduce((sum, row, i) => sum + row[j] * left[i], 0));
    const keep = dot(slopes, slopes) / steep;
    way = slopes.map((slope, j) => slope + keep * way[j]);
    yield weights;
  }
}
