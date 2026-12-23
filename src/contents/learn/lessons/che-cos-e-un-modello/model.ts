// The lesson's algorithm: a rule with one open number, and the search that chooses it. The demos run these
// functions and the text shows them, region by region. Pure (tests/unit/lesson-modello.test.ts).

// #region predict
export function predict(x: number, t: number) {
  return x >= t ? 1 : 0;
}
// #endregion

// #region errors
export function countErrors(x: number[], y: number[], t: number) {
  let errors = 0;
  for (let i = 0; i < x.length; i++) {
    if (predict(x[i], t) !== y[i]) errors = errors + 1;
  }
  return errors;
}
// #endregion

// #region learn
export const x = [184, 190, 193, 197, 202, 208, 207, 208, 210, 215, 218, 222];
export const y = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1];

export function* learn(x: number[], y: number[]) {
  const best = { t: 0, errors: x.length + 1 };
  for (const t of midpoints(x)) {
    const errors = countErrors(x, y, t);
    if (errors < best.errors) {
      best.t = t;
      best.errors = errors;
    }
    yield { t, errors, best };
  }
}
// #endregion

// The candidates leave a penguin on each side at least, as in CART and scikit-learn. One that leaves all of them on
// the same side may make fewer errors on some data, and is not tried: the text and saySearch (search.ts) say so.
// #region midpoints
export function midpoints(x: number[]) {
  const sorted = [...new Set(x)].sort((a, b) => a - b);
  const middles = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    middles.push((sorted[i] + sorted[i + 1]) / 2);
  }
  return middles;
}
// #endregion

/** countErrors one penguin at a time: at each step, the errors among those looked at so far. */
export function* walk(x: readonly number[], y: readonly number[], t: number) {
  for (let i = 0; i < x.length; i++) {
    const answer = predict(x[i], t);
    yield { i, answer, wrong: answer !== y[i], errors: countErrors(x.slice(0, i + 1), y.slice(0, i + 1), t) };
  }
}

/** The threshold learned, with its errors. */
export function learned(x: number[], y: number[]): { t: number; errors: number } {
  let best = { t: 0, errors: 0 };
  for (const step of learn(x, y)) best = step.best;
  return best;
}
