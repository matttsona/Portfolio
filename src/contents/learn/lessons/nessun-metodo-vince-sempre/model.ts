// The lesson's calculation: every world that fits what was seen, and how many answers are right in each. The demos run
// these functions and the text shows them, region by region. Pure (tests/unit/lesson-nessun-metodo-vince-sempre.test.ts).

// #region values
export const answers = [0, 1, 1];
// #endregion

// #region worlds
export function rightInEachWorld(answers: number[]) {
  const right = [];
  for (let world = 0; world < 2 ** answers.length; world++) {
    let rest = world;
    let count = 0;
    for (const answer of answers) {
      const truth = rest % 2;
      if (answer === truth) count++;
      rest = (rest - truth) / 2;
    }
    right.push(count);
  }
  return right;
}
// #endregion

// #region mean
export function mean(values: number[]) {
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}
// #endregion
