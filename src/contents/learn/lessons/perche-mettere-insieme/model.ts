// The lesson's algorithm: several answers put together, what their average gets wrong, and how to learn how much each
// should count. The demos run these functions and the text shows them, region by region.
// Pure (tests/unit/lesson-perche-mettere-insieme.test.ts).

// #region numbers
export const answers = [22, 26, 21];
export const weights = [1, 1, 1];
export const truth = 24;
// #endregion

// #region together
export function together(answers: number[], weights: number[]) {
  let sum = 0;
  let total = 0;
  for (let i = 0; i < answers.length; i++) {
    sum += weights[i] * answers[i];
    total += weights[i];
  }
  return sum / total;
}
// #endregion

// #region parts
export function parts(answers: number[], weights: number[], truth: number) {
  const average = together(answers, weights);
  const alone = together(answers.map((a) => (a - truth) ** 2), weights);
  const apart = together(answers.map((a) => (a - average) ** 2), weights);
  return { average, alone, apart, error: (average - truth) ** 2 };
}
// #endregion

// #region share
export function bestShare(first: number[], second: number[], truth: number[]) {
  let best = { share: 0, error: Infinity };
  for (let step = 0; step <= 20; step++) {
    const share = step / 20;
    let error = 0;
    for (let i = 0; i < truth.length; i++) {
      const answer = (1 - share) * first[i] + share * second[i];
      error += (answer - truth[i]) ** 2 / truth.length;
    }
    if (error < best.error) best = { share, error };
  }
  return best;
}
// #endregion
