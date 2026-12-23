// The messages of the lesson "Naive Bayes", with the same draw: how many digits they have, and which words.
import digits from "./data/digits.json" with { type: "json" };
import file from "./data/words.json" with { type: "json" };
import type { Message } from "./model.ts";

export type Row = [digits: number, spam: number, good: number];
export const learnt = digits.learnt as Row[], aside = digits.aside as Row[];
/** One entry for each message. */
const spread = (rows: readonly Row[]) => ({
  x: rows.flatMap(([n, spam, good]) => Array<number>(spam + good).fill(n)),
  y: rows.flatMap(([, spam, good]) => [...Array<number>(spam).fill(1), ...Array<number>(good).fill(0)]),
});
export const all = spread(learnt);
/** Tens of digits: the common scale of the descent. */
export const TEN = 10;
export const tens = all.x.map((n) => n / TEN);

/** The messages by how many digits they have, a few together where they are rare: which share of them is spam. */
const EDGES = [0, 1, 2, 3, 5, 8, 12, 16, Infinity];
export const groups = EDGES.slice(0, -1).map((from, i) => {
  const rows = learnt.filter(([n]) => n >= from && n < EDGES[i + 1]), sum = (of: (row: Row) => number) => rows.reduce((total, row) => total + of(row), 0);
  const count = sum(([, spam, good]) => spam + good);
  return { from, count, spam: sum(([, spam]) => spam), digits: sum(([n, spam, good]) => n * (spam + good)) / count, share: sum(([, spam]) => spam) / count };
});
/** Errors when the answer is "spam" from so many digits on. */
export const errorsFrom = (rows: readonly Row[], least: number) => rows.reduce((sum, [n, spam, good]) => ({ fp: sum.fp + (n >= least ? good : 0), fn: sum.fn + (n >= least ? 0 : spam) }), { fp: 0, fn: 0 });

export const WORDS = file.words.split(" ");
const read = (lines: string): Message[] => lines.split(" ").map((line) => ({ y: Number(line[0]), words: [...line.slice(1)].map((letter) => letter.charCodeAt(0) - 256) }));
export const wordsLearnt = read(file.learnt), wordsAside = read(file.aside);
