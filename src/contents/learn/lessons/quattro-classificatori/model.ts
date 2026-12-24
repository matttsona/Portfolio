// The lesson's calculation: two methods compared draw by draw. The demos run it and the text shows it.
// Pure (tests/unit/lesson-classificatori.test.ts).

// #region differences
export function differences(a: number[], b: number[]) {
  return b.map((errors, i) => errors - a[i]);
}
// #endregion

// #region mean
export function mean(values: number[]) {
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}
// #endregion

// #region spread
export const draws = 20;

export function spread(values: number[]) {
  const middle = mean(values);
  let sum = 0;
  for (const value of values) sum += (value - middle) ** 2;
  return Math.sqrt(sum / (values.length - 1));
}
// #endregion

/** From here up it pays to block, when a good message blocked costs as much as `price` spam let through. */
export const threshold = (price: number) => price / (1 + price);

/** The mean difference over its own uncertainty, for draws that share most of their messages (Nadeau, Bengio, 2003). */
export const corrected = (values: number[], aside: number, learnt: number) => mean(values) / (spread(values) * Math.sqrt(1 / values.length + aside / learnt));
