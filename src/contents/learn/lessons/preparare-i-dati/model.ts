// The lesson's calculations: what a column teaches (median, mean, spread), how those numbers are then used on any row,
// and a word turned into yes-or-no columns. The demos run these functions and the text shows them, region by region.
// Pure (tests/unit/lesson-preparare-i-dati.test.ts).

/** A column with a gap where nobody wrote anything. */
export type Column = (number | null)[];

// #region values
export const ages = [22, 38, 4, 61, 30];
export const newAge = 70;
// #endregion

export function median(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b), half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}
export const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export function deviation(values: readonly number[]) {
  const center = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - center) ** 2)));
}

// #region learn
export function learn(column: Column) {
  const known = column.filter((value) => value !== null);
  const middle = median(known);
  const filled = column.map((value) => value ?? middle);
  const center = mean(filled);
  const spread = deviation(filled) || 1;
  return { middle, center, spread };
}
// #endregion
export type Learnt = ReturnType<typeof learn>;

// #region apply
export function apply(column: Column, { middle, center, spread }: Learnt) {
  const filled = column.map((value) => value ?? middle);
  return filled.map((value) => (value - center) / spread);
}
// #endregion

// #region oneHot
export function oneHot(words: string[], values: string[]) {
  return words.map((word) => values.map((value) => (value === word ? 1 : 0)));
}
// #endregion

/** The value a share of the way along the sorted list, in between two of them if it falls there (NumPy's way). */
export function quantile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b), at = (sorted.length - 1) * share, low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low);
}
/** What each scale takes away from a value, and what it divides by; 1 where the values are all the same. */
export const SCALES = {
  minmax: (values: readonly number[]) => ({ from: Math.min(...values), by: Math.max(...values) - Math.min(...values) || 1 }),
  standard: (values: readonly number[]) => ({ from: mean(values), by: deviation(values) || 1 }),
  quartiles: (values: readonly number[]) => ({ from: median(values), by: quantile(values, 0.75) - quantile(values, 0.25) || 1 }),
};
export type ScaleName = keyof typeof SCALES;
export const SCALE_NAMES = Object.keys(SCALES) as ScaleName[];
