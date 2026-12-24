// The lesson's calculation: a mixture of bells on a line, and the two moves of EM. The demos run it and the text shows
// it. Pure (tests/unit/lesson-misture.test.ts).

// #region bell
export function bell(x: number, mean: number, spread: number) {
  const far = (x - mean) / spread;
  return Math.exp(-far * far / 2) / (spread * Math.sqrt(2 * Math.PI));
}
// #endregion

export interface Bell {
  weight: number;
  mean: number;
  spread: number;
}

// #region shares
export function shares(values: number[], bells: Bell[]) {
  return values.map((x) => {
    const parts = bells.map((b) => b.weight * bell(x, b.mean, b.spread));
    let total = 0;
    for (const part of parts) total += part;
    return parts.map((part) => part / total);
  });
}
// #endregion

// #region refit
export function refit(values: number[], own: number[][]) {
  return own[0].map((_, g) => {
    let size = 0, sum = 0, squares = 0;
    own.forEach((parts) => (size += parts[g]));
    values.forEach((x, i) => (sum += own[i][g] * x));
    const mean = sum / size;
    values.forEach((x, i) => (squares += own[i][g] * (x - mean) ** 2));
    const spread = Math.max(Math.sqrt(squares / size), 0.1);
    return { weight: size / values.length, mean, spread };
  });
}
// #endregion

// #region em
export function* em(values = [2, 3, 4, 6, 9, 10, 11], rounds = 12) {
  let bells = [
    { weight: 0.5, mean: Math.min(...values), spread: 2 },
    { weight: 0.5, mean: Math.max(...values), spread: 2 },
  ];
  for (let round = 1; round <= rounds; round++) {
    const own = shares(values, bells);
    yield { round, bells, own };
    bells = refit(values, own);
    yield { round, bells, own };
  }
}
// #endregion

/** The mean of the logarithms: how easily these bells would give these values. */
export const score = (values: readonly number[], bells: readonly Bell[]) =>
  values.reduce((sum, x) => sum + Math.log(bells.reduce((all, { weight, mean, spread }) => all + weight * bell(x, mean, spread), 0)), 0) / values.length;
