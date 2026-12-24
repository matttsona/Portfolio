// What the demos show: the four boxes and two ways of asking, a sentence and its Huffman code, the price of a wrong
// belief, six words of the messages. Pure (tests/unit/lesson-entropia-e-informazione.test.ts).
import data from "./data/words.json" with { type: "json" };
import { entropy, surprise } from "./model.ts";

/** How likely each box is, out of 8; how many questions it takes to reach each. */
export const BOXES = { equal: [2, 2, 2, 2], unequal: [4, 2, 1, 1] };
export const WAYS = { halves: [2, 2, 2, 2], single: [1, 2, 3, 3] };
export type BoxName = keyof typeof BOXES;
export type WayName = keyof typeof WAYS;
export const questions = (boxes: BoxName, way: WayName) => BOXES[boxes].reduce((sum, share, i) => sum + (share / 8) * WAYS[way][i], 0);

export const SENTENCE = "sopra la panca la capra campa sotto la panca la capra crepa";
export interface Node {
  count: number;
  symbol?: string;
  /** The two joined in it. */
  parts?: [Node, Node];
  /** The step at which it was made; 0 for a symbol. */
  made: number;
  /** Where the drawing has it: across, by the order of the leaves; down, by how many joins are over it. */
  x: number;
  depth: number;
}
/** Huffman's tree: again and again the two rarest are joined; at the same count, the one that was there first. */
export function huffman(sentence: string): { leaves: Node[]; joins: Node[] } {
  const found = new Map<string, Node>();
  for (const symbol of sentence) {
    const node = found.get(symbol) ?? { count: 0, symbol, made: 0, x: 0, depth: 0 };
    node.count++;
    found.set(symbol, node);
  }
  const left = [...found.values()], joins: Node[] = [];
  while (left.length > 1) {
    // (The sort keeps the order of equals.)
    left.sort((a, b) => a.count - b.count);
    const [a, b] = left.splice(0, 2), node: Node = { count: a.count + b.count, parts: [a, b], made: joins.length + 1, x: 0, depth: 0 };
    joins.push(node);
    left.push(node);
  }
  const leaves: Node[] = [];
  const place = (node: Node, depth: number): number => {
    node.depth = depth;
    if (node.parts) node.x = (place(node.parts[0], depth + 1) + place(node.parts[1], depth + 1)) / 2;
    else node.x = leaves.push(node) - 1;
    return node.x;
  };
  place(left[0], 0);
  return { leaves, joins };
}
export const TREE = huffman(SENTENCE);
export const LENGTH = TREE.leaves.reduce((sum, { count, depth }) => sum + count * depth, 0);
/** The digits each symbol needs when they all have as many. */
export const PLAIN = Math.ceil(Math.log2(TREE.leaves.length));

/** The mean surprise of whoever believes `q`, when it happens with probability `p`. */
export const cross = (p: number, q: number) => p * surprise(q) + (1 - p) * surprise(1 - q);
export const extra = (p: number, q: number) => cross(p, q) - entropy([p, 1 - p]);

const [SPAM, GOOD] = data.learnt;
export const ALL = SPAM + GOOD;
export const BEFORE = entropy([SPAM, GOOD]);
export type Word = keyof typeof data.words;
export const WORDS = Object.keys(data.words) as Word[];
/** The uncertainty left with and without a word, how many messages have it, and what it takes away on average. */
export function clue(word: Word): { spam: number; good: number; share: number; withIt: number; without: number; told: number } {
  const [spam, good] = data.words[word], share = (spam + good) / ALL;
  const withIt = entropy([spam, good]), without = entropy([SPAM - spam, GOOD - good]);
  return { spam, good, share, withIt, without, told: BEFORE - share * withIt - (1 - share) * without };
}
