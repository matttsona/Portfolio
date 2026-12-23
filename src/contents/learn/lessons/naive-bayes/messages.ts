// What was learnt from 4070 real messages, and the 1017 set aside.
import file from "./data/sms.json" with { type: "json" };
import { scorer, type Table } from "./model.ts";

export const table: Table = {
  spam: file.learnt[0],
  good: file.learnt[1],
  words: (file.words as [string, number, number][]).map(([word, spam, good]) => ({ word, spam, good })),
};
export const countsOf = (word: string) => table.words.find((entry) => entry.word === word)!;
/** y: 1 for a spam. The words are those of the 300 that are there. */
export const aside = file.aside.map(([y, ...words]) => ({ y, words: words.map((i) => table.words[i].word) }));

export interface Cells {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}
/** The four outcomes on the messages set aside: "spam" from 50% up. */
export function judge(extra: number, absent: boolean): Cells {
  const cells = { tp: 0, fp: 0, fn: 0, tn: 0 }, total = scorer(table, extra, absent);
  for (const { y, words } of aside) cells[total(words) >= 0 ? (y ? "tp" : "fp") : y ? "fn" : "tn"]++;
  return cells;
}

/** How many times more often a word is in spam than in good messages, as counted. */
export const ratioOf = ({ spam, good }: { spam: number; good: number }) => spam / table.spam / (good / table.good);
/** Made up for the lesson: they are not in the data. */
export const MESSAGES = ["win a free phone now", "are you home", "call me when you can", "free tonight"] as const;
