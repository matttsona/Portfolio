// The lesson's calculations: the log-likelihood of some tosses, and the probability that makes it largest. The demos
// run these functions and the text shows them, region by region. Pure (tests/unit/lesson-massima-verosimiglianza.test.ts).

// #region values
export const tosses = [1, 1, 0, 1, 1, 1, 0, 1, 1, 0];
// #endregion

// #region sum
export function logLikelihood(tosses: number[], p: number) {
  let sum = 0;
  for (const toss of tosses) sum += Math.log(toss === 1 ? p : 1 - p);
  return sum;
}
// #endregion

// #region best
export function best(tosses: number[]) {
  let top = 0.01;
  for (let percent = 2; percent < 100; percent++) {
    const p = percent / 100;
    if (logLikelihood(tosses, p) > logLikelihood(tosses, top)) top = p;
  }
  return top;
}
// #endregion

/** The same sum from the counts alone: `up` tosses out of `all`. */
export const logOf = (up: number, all: number, p: number) => (up ? up * Math.log(p) : 0) + (all - up ? (all - up) * Math.log(1 - p) : 0);
