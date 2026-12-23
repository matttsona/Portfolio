// The lesson's algorithm: Naive Bayes, on words that are there or not. The demos run it and the text shows it.
// Pure (tests/unit/lesson-naive-bayes.test.ts).

// #region frequency
export const having = 0;
export const messages = 3594;
export const extra = 1;

export function frequency(having: number, messages: number, extra: number) {
  return (having + extra) / (messages + 2 * extra);
}
// #endregion

/** In how many spam messages and in how many good ones a word is. */
export interface Word {
  word: string;
  spam: number;
  good: number;
}
export interface Table {
  /** The messages learnt from. */
  spam: number;
  good: number;
  words: Word[];
}

// #region score
export function* score(message: Set<string>, table: Table, extra: number) {
  let total = Math.log2(table.spam / table.good);
  for (const { word, spam, good } of table.words) {
    const ifSpam = frequency(spam, table.spam, extra);
    const ifGood = frequency(good, table.good, extra);
    const there = message.has(word);
    const push = there ? Math.log2(ifSpam / ifGood) : Math.log2((1 - ifSpam) / (1 - ifGood));
    total += push;
    yield { word, there, push, total };
  }
}
// #endregion

// #region probability
export function probability(total: number) {
  const ratio = 2 ** total;
  return ratio / (1 + ratio);
}
// #endregion

export type Push = { word: string; there: boolean; push: number; total: number };
export const startOf = (table: Table) => Math.log2(table.spam / table.good);

/** The same total at once, for many messages; `absent` false leaves out the words that are not there. */
export function scorer(table: Table, extra: number, absent = true): (message: Iterable<string>) => number {
  const there = new Map<string, number>();
  let start = startOf(table);
  for (const { word, spam, good } of table.words) {
    const ifSpam = frequency(spam, table.spam, extra), ifGood = frequency(good, table.good, extra);
    const missing = absent ? Math.log2((1 - ifSpam) / (1 - ifGood)) : 0;
    start += missing;
    there.set(word, Math.log2(ifSpam / ifGood) - missing);
  }
  return (message) => [...new Set(message)].reduce((sum, word) => sum + (there.get(word) ?? 0), start);
}

/** The words of a message, as the counts know them: runs of the letters a-z, each once. */
export const wordsOf = (text: string) => [...new Set(text.toLowerCase().match(/[a-z]+/g) ?? [])];
