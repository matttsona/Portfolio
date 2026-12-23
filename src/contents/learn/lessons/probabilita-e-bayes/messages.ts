// The counts of the real messages, and the shares that come out of them.
import file from "./data/sms.json" with { type: "json" };

export const [SPAM, GOOD] = file.all;
export const ALL = SPAM + GOOD;
export const WORDS = ["free", "call", "txt", "you", "love", "prize"] as const;
export type Word = (typeof WORDS)[number];

/** Of a word: in how many spam messages it is, in how many good ones, and which share of each group that is. */
export function countsOf(word: string) {
  const [spam, good] = file.words[word as Word];
  return { word, spam, good, ifSpam: spam / SPAM, ifGood: good / GOOD, share: spam / (spam + good) };
}
export const together = { spam: file.together["free call"][0], good: file.together["free call"][1] };
