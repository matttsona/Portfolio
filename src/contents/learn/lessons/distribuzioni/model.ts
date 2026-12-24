// The lesson's calculations: mean, median, variance and standard deviation. The demos run these functions and the text
// shows them, region by region. Pure (tests/unit/lesson-distribuzioni.test.ts).

// #region values
export const values = [2, 4, 4, 6, 9];
// #endregion

// #region mean
export function mean(values: number[]) {
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}
// #endregion

// #region median
export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}
// #endregion

// #region deviation
export function deviation(values: number[]) {
  const center = mean(values);
  const squares = values.map((value) => (value - center) ** 2);
  return Math.sqrt(mean(squares));
}
// #endregion

/** The share of the bell curve within `k` standard deviations of the mean, on both sides (by Simpson's rule). */
export function bellShare(k: number): number {
  const steps = 200, wide = (2 * k) / steps, bell = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
  let sum = 0;
  for (let i = 0; i <= steps; i++) sum += bell(-k + i * wide) * (i === 0 || i === steps ? 1 : i % 2 ? 4 : 2);
  return (sum * wide) / 3;
}
export const bellAt = (x: number, center: number, spread: number) => Math.exp((-0.5 * (x - center) ** 2) / spread ** 2) / (spread * Math.sqrt(2 * Math.PI));
