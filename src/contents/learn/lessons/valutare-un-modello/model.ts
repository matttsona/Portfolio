// The lesson's algorithm: a model that cuts the weights into equal intervals and answers, in each, with the more
// common sex; the share of answers it gets wrong; and the rounds that measure it on penguins it has not learned
// from. The demos run these functions and the text shows them, region by region. Pure (tests/unit/lesson-valutare.test.ts).

/** x, the body mass in grams; y, the sex: 0 female, 1 male. */
export interface Penguin {
  x: number;
  y: number;
  species?: string;
}

// #region interval
export function intervalOf(x: number, m: number) {
  return Math.floor(((x - 2500) / 4000) * m);
}
// #endregion

// #region majority
export function majority(group: Penguin[], tie: number) {
  const males = group.filter((p) => p.y === 1).length;
  const females = group.length - males;
  if (males === females) return tie;
  return males > females ? 1 : 0;
}
// #endregion

// #region learn
export function learn(seen: Penguin[], m: number) {
  const usual = majority(seen, 0);
  const answers = [];
  for (let b = 0; b < m; b++) {
    const inside = seen.filter((p) => intervalOf(p.x, m) === b);
    answers.push(majority(inside, usual));
  }
  return answers;
}
// #endregion

// #region error
export function errorShare(judged: Penguin[], answers: number[]) {
  const m = answers.length;
  let errors = 0;
  for (const p of judged) {
    if (answers[intervalOf(p.x, m)] !== p.y) errors = errors + 1;
  }
  return errors / judged.length;
}
// #endregion

// #region rounds
export function* crossValidate(penguins: Penguin[], m = 16, k = 5, seed = 1) {
  const mixed = shuffle(penguins, seed);
  for (let j = 0; j < k; j++) {
    const judged = mixed.filter((p, i) => i % k === j);
    const seen = mixed.filter((p, i) => i % k !== j);
    const answers = learn(seen, m);
    yield { judged, answers, error: errorShare(judged, answers) };
  }
}
// #endregion

// The multiplier and the modulus are those of minstd_rand, in the C++ standard library.
// #region shuffle
export function shuffle(penguins: Penguin[], seed: number) {
  let ticket = seed;
  const drawn = [];
  for (const p of penguins) {
    ticket = (ticket * 48271) % 2147483647;
    drawn.push({ p, ticket });
  }
  drawn.sort((a, b) => a.ticket - b.ticket);
  return drawn.map((d) => d.p);
}
// #endregion

export const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
/** The mean of the rounds. */
export const crossError = (penguins: Penguin[], m: number, k: number, seed: number) => mean([...crossValidate(penguins, m, k, seed)].map(({ error }) => error));
/** Of the knob's values, the one with the smallest of these errors: the first, if two are equal. */
export const lowest = (values: readonly number[], errors: readonly number[]) => values[errors.indexOf(Math.min(...errors))];
