// The lesson's algorithm: Bayes' theorem, on the counts of the words in real messages. The demos run it and the text
// shows it. Pure (tests/unit/lesson-bayes.test.ts).

// #region bayes
export const prior = 0.02;
export const ifSpam = 0.233;
export const ifGood = 0.0122;

export function bayes(prior: number, ifSpam: number, ifGood: number) {
  const spam = prior * ifSpam;
  const good = (1 - prior) * ifGood;
  return spam / (spam + good);
}
// #endregion

/** What the two groups weigh in 1000 messages, before and after the word is read. */
export function* thousand(prior: number, ifSpam: number, ifGood: number) {
  const spam = 1000 * prior, good = 1000 - spam;
  const all = { spam, good, withSpam: spam * ifSpam, withGood: good * ifGood, after: bayes(prior, ifSpam, ifGood) };
  for (const part of ["start", "spam", "good", "end"] as const) yield { part, ...all };
}

/** One clue after the other: what comes out of one is what the next starts from. */
export function* chain(prior: number, clues: readonly { word: string; ifSpam: number; ifGood: number }[]) {
  let p = prior;
  yield { word: "", before: p, p };
  for (const { word, ifSpam, ifGood } of clues) {
    const before = p;
    p = bayes(p, ifSpam, ifGood);
    yield { word, before, p };
  }
}

/** Random numbers from 0 to 1, always the same for the same seed (mulberry32). */
function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Messages drawn one after the other, none twice: 1 for a spam. */
export function draw(spam: number, good: number, seed: number): number[] {
  const random = generator(seed);
  return Array.from({ length: spam + good }, (_, i) => ({ y: i < spam ? 1 : 0, ticket: random() })).sort((a, b) => a.ticket - b.ticket).map(({ y }) => y);
}
/** The share of spam among the first n. */
export const shareOf = (drawn: readonly number[], n: number) => drawn.slice(0, n).reduce((sum, y) => sum + y, 0) / n;
