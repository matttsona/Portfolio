// The lesson's algorithm: many trees grown from the same data, each on its own draw, and their vote. The demos run
// these functions and the text shows them, region by region. Pure (tests/unit/lesson-foresta.test.ts).
// (A single tree, its questions and their gains are those of the lesson before: kit/trees/tree.ts.)
import { gini, predict, split, TINY, type Passenger, type TreeNode, type Trial } from "../../../../scripts/learn/kit/trees/tree.ts";

/** A whole number from 0 to n − 1, by chance. */
export type Random = (n: number) => number;
/** The same numbers for the same seed (mulberry32, by Tommy Ettinger): seeds next to each other give draws with nothing in common. */
export function generator(seed: number): Random {
  let state = seed;
  return (n) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * n);
  };
}

// #region settings
export const trees = 100;
export const tried = 2;
export const maxDepth = 30;
export const seed = 1;
// #endregion

/** A node, with the features its question was chosen among. */
export interface Node extends TreeNode {
  picked?: number[];
  no?: Node;
  yes?: Node;
}
/** A tree of the forest, and the places in the list of the people it learned from: some twice or more, some never. */
export interface Grown {
  drawn: number[];
  root: Node;
}

// #region draw
export function draw(n: number, random: Random) {
  const drawn: number[] = [];
  for (let i = 0; i < n; i++) {
    drawn.push(random(n));
  }
  return drawn;
}
// #endregion

/**
 * The question with the highest gain, among these features only. The same answer as bestQuestion on all of them, in a
 * fraction of the time: the people are counted once for each value, not once for each question.
 */
export function bestAmong(people: Passenger[], features: readonly number[]): Trial {
  const mixed = (survived: number, n: number) => 1 - (survived / n) ** 2 - ((n - survived) / n) ** 2;
  const n = people.length, survived = people.reduce((sum, { y }) => sum + y, 0), before = mixed(survived, n);
  let best = { k: 0, t: 0, gain: 0 };
  for (const k of features) {
    const counts = new Map<number, [died: number, survived: number]>();
    for (const { x, y } of people) {
      let count = counts.get(x[k]);
      if (!count) counts.set(x[k], (count = [0, 0]));
      count[y]++;
    }
    const values = [...counts.keys()].sort((a, b) => a - b);
    // How many answer no, and how many of them survived.
    let no = 0, saved = 0;
    for (let i = 1; i < values.length; i++) {
      const [d, s] = counts.get(values[i - 1])!;
      no += d + s;
      saved += s;
      const gain = before - (no * mixed(saved, no) + (n - no) * mixed(survived - saved, n - no)) / n;
      if (gain > best.gain + TINY) best = { k, t: (values[i - 1] + values[i]) / 2, gain };
    }
  }
  return best;
}
/** The features in an order drawn by chance. */
export function shuffled(count: number, random: Random): number[] {
  const order = Array.from({ length: count }, (_, k) => k);
  for (let i = 0; i < count - 1; i++) {
    const j = i + random(count - i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// #region some
export function bestOfSome(people: Passenger[], tried: number, random: Random) {
  const features = shuffled(people[0].x.length, random);
  let picked = features.slice(0, tried).sort();
  let best = bestAmong(people, picked);
  while (best.gain === 0 && picked.length < features.length) {
    picked = features.slice(0, picked.length + 1).sort();
    best = bestAmong(people, picked);
  }
  return { picked, best };
}
// #endregion

/** The growth of the lesson before, with fewer questions to choose from at each node. */
export function growRandom(people: Passenger[], tried: number, maxDepth: number, random: Random): Node {
  const root: Node = { people, depth: 0 };
  const waiting = [root];
  while (waiting.length > 0) {
    const node = waiting.shift()!;
    if (node.depth >= maxDepth || gini(node.people) === 0) continue;
    const { picked, best } = bestOfSome(node.people, tried, random);
    node.picked = picked;
    if (best.gain === 0) continue;
    const { no, yes } = split(node.people, best.k, best.t);
    node.question = best;
    node.no = { people: no, depth: node.depth + 1 };
    node.yes = { people: yes, depth: node.depth + 1 };
    waiting.push(node.no, node.yes);
  }
  return root;
}

// #region one
export function growOne(people: Passenger[], i: number, tried: number, maxDepth: number, seed: number) {
  const random = generator(1000 * seed + i);
  const drawn = draw(people.length, random);
  const mine = drawn.map((place) => people[place]);
  return { drawn, root: growRandom(mine, tried, maxDepth, random) };
}
// #endregion

// #region forest
export function grow(people: Passenger[], trees: number, tried: number, maxDepth: number, seed: number) {
  const forest: Grown[] = [];
  for (let i = 1; i <= trees; i++) {
    forest.push(growOne(people, i, tried, maxDepth, seed));
  }
  return forest;
}
// #endregion

// #region vote
export function vote(forest: Grown[], x: number[]) {
  let S = 0;
  for (const tree of forest) {
    S += predict(tree.root, x) === 1 ? 1 : -1;
  }
  return S > 0 ? 1 : 0;
}
// #endregion

/** The trees that have never seen the passenger in this place of the list. */
export const strangers = (forest: readonly Grown[], place: number): Grown[] => forest.filter(({ drawn }) => !drawn.includes(place));
