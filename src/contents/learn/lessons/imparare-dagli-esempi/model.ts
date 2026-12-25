// The lesson's calculations: what the errors seen on some examples can promise about all the other cases. The demos run
// these functions and the text shows them, region by region. Pure (tests/unit/lesson-imparare-dagli-esempi.test.ts).

// #region values
export const n = 20;
export const wrong = 2;
export const rules = 1;
export const risk = 0.05;
// #endregion

// #region margin
export function margin(n: number, rules: number, risk: number) {
  return Math.sqrt(Math.log((2 * rules) / risk) / (2 * n));
}
// #endregion

// #region between
export function between(wrong: number, n: number, rules: number, risk: number) {
  const seen = wrong / n;
  const gap = margin(n, rules, risk);
  return { from: Math.max(0, seen - gap), to: Math.min(1, seen + gap) };
}
// #endregion

// #region needed
export function needed(gap: number, rules: number, risk: number) {
  return Math.ceil(Math.log((2 * rules) / risk) / (2 * gap * gap));
}
// #endregion

// #region promise
export function promise(n: number, gap: number, rules: number) {
  return Math.min(1, 2 * rules * Math.exp(-2 * n * gap * gap));
}
// #endregion

// #region chances
export function chances(n: number, share: number) {
  let now = [1];
  for (let ball = 1; ball <= n; ball++) {
    const next = Array(ball + 1).fill(0);
    for (let full = 0; full < ball; full++) {
      next[full] += now[full] * (1 - share);
      next[full + 1] += now[full] * share;
    }
    now = next;
  }
  return now;
}
// #endregion

/** Is the share seen more than `gap` away from the true one? (The last bits of a double do not count.) */
export const misleads = (seen: number, share: number, gap: number): boolean => Math.abs(seen - share) > gap + 1e-9;

/** How often n cases mislead, counted exactly: what `promise` is a ceiling for. */
export const misled = (n: number, share: number, gap: number): number =>
  chances(n, share).reduce((sum, chance, full) => sum + (misleads(full / n, share, gap) ? chance : 0), 0);
