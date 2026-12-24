// The lesson's algorithm: the mean of the measures in each equal interval, learned again and again on other days, and
// how far its answers are from the truth: always on the same side (bias), or here and there (variance). The demos run
// these functions and the text shows them, region by region. Pure (tests/unit/lesson-bias.test.ts).

// #region mean
export function mean(values: number[]) {
  let sum = 0;
  for (const value of values) sum = sum + value;
  return sum / values.length;
}
// #endregion

// #region split
export const answers = [16, 18, 20, 18];
export const truth = 20;

export function split(answers: number[], truth: number) {
  const center = mean(answers);
  const bias = center - truth;
  const variance = mean(answers.map((a) => (a - center) * (a - center)));
  const error = mean(answers.map((a) => (a - truth) * (a - truth)));
  return { center, bias, variance, error };
}
// #endregion

/** The measures are in order, as many in each interval: the answer of an interval is their mean. */
export function learn(measures: readonly number[], m: number): number[] {
  const inside = measures.length / m;
  return Array.from({ length: m }, (_, j) => mean(measures.slice(j * inside, (j + 1) * inside)));
}

/** The exact values, averaged over the day: no draw is needed when the truth and the noise are known. */
export function pieces(truth: readonly number[], m: number, noise: number): { bias2: number; variance: number; noise: number; error: number; training: number } {
  const inside = truth.length / m, center = learn(truth, m);
  const bias2 = mean(truth.map((t, i) => (center[Math.floor(i / inside)] - t) ** 2)), variance = (noise * noise) / inside;
  // (On the measures it has learned from, the mean of an interval has already taken its share of the noise.)
  return { bias2, variance, noise: noise * noise, error: bias2 + variance + noise * noise, training: bias2 + noise * noise - variance };
}
