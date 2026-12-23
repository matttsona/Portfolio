// The messages of the lesson "Naive Bayes", with the same draw: the 4070 the method keeps, each as the numbers of its words.
import file from "./data/words.json" with { type: "json" };
import { difference, inOrder, unshared } from "./model.ts";

export const WORDS = file.words.split(" ");
export const KEPT = file.learnt.split(" ").map((line) => ({ spam: line[0] === "1", words: [...line.slice(1)].map((letter) => letter.charCodeAt(0) - 256) }));

/** What is written, as words of the vocabulary. */
export const read = (text: string): number[] => [...new Set(text.toLowerCase().match(/[a-z]+/g))].map((word) => WORDS.indexOf(word)).filter((i) => i >= 0).sort((a, b) => a - b);
/** Two ways to say how far a message is from another. Two empty ones share nothing. */
export const FAR = { count: unshared, share: (a: number[], b: number[]) => (a.length + b.length ? difference(a, b) : 1) };
export type Far = keyof typeof FAR;
export function around(text: string, far: Far, k: number) {
  const words = read(text), distances = KEPT.map((message) => FAR[far](words, message.words));
  return inOrder(distances).slice(0, k).map((i) => ({ ...KEPT[i], far: distances[i] }));
}
