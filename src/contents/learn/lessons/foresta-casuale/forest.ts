// The forests of the demos. A tree takes about a millisecond on a computer and a few on a phone, and is grown when
// something asks for it: one at a time, in the slices of the demo's stepper. Grown once, it is there for every demo.
import { grown, majority, path, predict, pruned, type Passenger } from "../../../../scripts/learn/kit/trees/tree.ts";
import { draw as divide, SEED } from "../../../../scripts/learn/kit/trees/passengers.ts";
import { generator, grow, growOne, vote, type Grown } from "./model.ts";

export const parts = divide(SEED);
/** The first passengers of the training part: those the out-of-bag demo follows. */
export const FEW = 12;
/** The out-of-bag errors of the lesson's forest of 100 trees, known beforehand: that demo grows only the trees it shows. */
export const OUT = 141;

export interface Forest {
  /** The tree in this place, from 0: grown now, with those before it, if it is not there yet. */
  at(i: number): Grown;
  first(n: number): Grown[];
}
const known = new Map<string, Forest>();
/** Whole trees: a limit to the questions in a row is a cut (`predict(…, maxDepth)`), and leaves the same trees as growing them with it. */
export function forestOf(people: Passenger[], tried: number, seed: number, name = `${SEED}`): Forest {
  const key = `${name} ${tried} ${seed}`;
  let forest = known.get(key);
  if (!forest) {
    const list: Grown[] = [];
    const at = (i: number) => {
      while (list.length <= i) list.push(growOne(people, list.length + 1, tried, Infinity, seed));
      return list[i];
    };
    forest = { at, first: (n) => (n && at(n - 1), list.slice(0, n)) };
    // The last few: each holds its trees.
    if (known.size >= 4) known.delete(known.keys().next().value!);
    known.set(key, forest);
  }
  return forest;
}

export interface Count {
  /** The validation errors of the tree that has just been added, by itself. */
  alone: number;
  /** Those of the vote of all the trees so far. */
  errors: number;
  /** The training people somebody can judge (left out of a draw at least once), and the errors on them. */
  judged: number;
  out: number;
}
/** The errors as the trees come, one at a time: only the sums of the votes are kept (+1, −1). */
export function* counting(training: Passenger[], fresh: Passenger[], forest: Forest, { trees, maxDepth }: { trees: number; maxDepth: number }): Generator<Count> {
  const sums = fresh.map(() => 0), outSums = training.map(() => 0), heard = training.map(() => false);
  const wrong = (people: readonly Passenger[], sums: readonly number[], counted?: readonly boolean[]) => people.filter(({ y }, i) => (counted?.[i] ?? true) && (sums[i] > 0 ? 1 : 0) !== y).length;
  for (let i = 0; i < trees; i++) {
    const { root, drawn } = forest.at(i), seen = new Set(drawn);
    let alone = 0;
    fresh.forEach(({ x, y }, place) => {
      const answer = predict(root, x, maxDepth);
      if (answer !== y) alone++;
      sums[place] += answer ? 1 : -1;
    });
    training.forEach(({ x }, place) => {
      if (seen.has(place)) return;
      heard[place] = true;
      outSums[place] += predict(root, x, maxDepth) ? 1 : -1;
    });
    yield { alone, errors: wrong(fresh, sums), judged: heard.filter(Boolean).length, out: wrong(training, outSums, heard) };
  }
}

/** For each limit from 1 to `deepest` questions in a row, the sums of the votes: on these people, by these trees. */
export function sumsByDepth(forest: readonly Grown[], people: readonly Passenger[], deepest: number, out = false): number[][] {
  const sums = Array.from({ length: deepest }, () => people.map(() => 0));
  for (const { root, drawn } of forest) {
    const seen = out ? new Set(drawn) : undefined;
    people.forEach(({ x }, place) => {
      if (seen?.has(place)) return;
      const way = path(root, x, deepest).slice(1).map((node) => (majority(node.people) ? 1 : -1));
      for (let d = 0; d < deepest; d++) sums[d][place] += way[Math.min(d, way.length - 1)] ?? (majority(root.people) ? 1 : -1);
    });
  }
  return sums;
}
export const errorsOf = (sums: readonly number[], people: readonly Passenger[]): number => people.filter(({ y }, i) => (sums[i] > 0 ? 1 : 0) !== y).length;

/** How much each feature counts, by the gains of its questions, each weighed by the people who get there: the parts add up to 1. */
export function byGain(forest: readonly Grown[], features: number): number[] {
  const total = new Array<number>(features).fill(0);
  for (const { root } of forest) {
    const own = new Array<number>(features).fill(0), waiting = [root];
    for (const { question, people, no, yes } of waiting) if (question) {
      own[question.k] += question.gain * people.length;
      waiting.push(no!, yes!);
    }
    const sum = own.reduce((a, b) => a + b, 0);
    own.forEach((part, k) => (total[k] += part / sum / forest.length));
  }
  return total;
}
/** The errors more, on average, when the values of a feature are dealt out again by chance among these people. */
export function byShuffling(forest: readonly Grown[], people: readonly Passenger[], feature: number, rounds: number): number {
  const errors = (list: readonly Passenger[]) => errorsOf(list.map(({ x }) => forest.reduce((sum, { root }) => sum + (predict(root, x) ? 1 : -1), 0)), list);
  const before = errors(people);
  let more = 0;
  for (let round = 0; round < rounds; round++) {
    const random = generator(1000 * (feature + 1) + round), values = people.map(({ x }) => x[feature]);
    for (let i = values.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [values[i], values[j]] = [values[j], values[i]];
    }
    more += errors(people.map(({ x, y }, i) => ({ x: x.map((value, k) => (k === feature ? values[i] : value)), y }))) - before;
  }
  return more / rounds;
}
/** The same people with a fifth feature that means nothing: a number from 1 to 75, by chance. */
export function withNoise(people: readonly Passenger[], seed: number): Passenger[] {
  const random = generator(seed);
  return people.map(({ x, y }) => ({ x: [...x, 1 + random(75)], y }));
}

/** The limit to the questions in a row that the out-of-bag errors choose, for the forest of the lesson. */
export const LIMIT = 5;
/**
 * The answers to the test people of a pruned tree and of a forest with the limit: learned from the whole training part,
 * then ten times without a tenth of it. A string for each time, a digit for each person. The ones on screen are worked
 * out beforehand (data/stabilita.json, checked by the unit test): eleven forests are too many to wait for on a phone.
 */
export function stability(seed: number): Record<"pruned" | "forest", string[]> {
  const { training, validation, test } = divide(seed), answers = { pruned: [] as string[], forest: [] as string[] };
  for (let tenth = 0; tenth <= 10; tenth++) {
    const people = tenth ? training.filter((_, i) => i % 10 !== tenth - 1) : training;
    const tree = pruned(grown(people), validation), forest = grow(people, 100, 2, LIMIT, seed);
    answers.pruned.push(test.map(({ x }) => predict(tree, x)).join(""));
    answers.forest.push(test.map(({ x }) => vote(forest, [...x])).join(""));
  }
  return answers;
}
/** The places where two strings of answers differ. */
export const changes = (answers: string, others: string): boolean[] => [...answers].map((answer, i) => answer !== others[i]);
