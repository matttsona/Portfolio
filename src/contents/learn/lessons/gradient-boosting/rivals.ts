// The models of the earlier lessons on the same days, for the comparison: the mean, the straight line, a tree, a forest.
import { TEMPERATURE, type Parts } from "./days.ts";
import { answer, bestCut, boost, growTree, judge, learn, mean, predict, type Day, type Tree } from "./model.ts";

/** Least squares with any number of columns: an intercept, then a slope for each (the normal equations, by elimination). */
export function fitLine(days: readonly Day[]): number[] {
  const rows = days.map(({ x }) => [1, ...x]), size = rows[0].length;
  const table = Array.from({ length: size }, (_, i) => [
    ...Array.from({ length: size }, (_, j) => rows.reduce((sum, row) => sum + row[i] * row[j], 0)),
    rows.reduce((sum, row, n) => sum + row[i] * days[n].y, 0),
  ]);
  for (let i = 0; i < size; i++) {
    const pivot = table.slice(i).reduce((best, row, j) => (Math.abs(row[i]) > Math.abs(table[best][i]) ? i + j : best), i);
    [table[i], table[pivot]] = [table[pivot], table[i]];
    for (let j = 0; j < size; j++) {
      if (j === i) continue;
      const factor = table[j][i] / table[i][i];
      for (let k = i; k <= size; k++) table[j][k] -= factor * table[i][k];
    }
  }
  return table.map((row, i) => row[size] / row[i]);
}
export const onLine = ([start, ...slopes]: readonly number[], x: readonly number[]): number => slopes.reduce((sum, slope, k) => sum + slope * x[k], start);

export const alone = (days: Day[], depth: number): Tree => growTree(days, days.map(({ y }) => y), depth);

/** A whole number from 0 to n − 1, the same for the same seed (mulberry32, by Tommy Ettinger). */
export function generator(seed: number): (n: number) => number {
  let state = seed;
  return (n) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * n);
  };
}
/** The columns in an order drawn by chance: the first `tried` of them may ask, one more at a time if none is any use. */
function growRandom(days: Day[], tried: number, random: (n: number) => number): Tree {
  const value = mean(days.map(({ y }) => y)), values = days.map(({ y }) => y);
  const order = days[0].x.map((_, k) => k);
  for (let i = 0; i < order.length - 1; i++) {
    const j = i + random(order.length - i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  let picked = tried, cut = bestCut(days, values, order.slice(0, picked).sort());
  while (!cut && picked < order.length) cut = bestCut(days, values, [order[picked++]]);
  if (!cut) return { value };
  const { k, t } = cut;
  return { value, k, t, no: growRandom(days.filter(({ x }) => x[k] < t), tried, random), yes: growRandom(days.filter(({ x }) => x[k] >= t), tried, random) };
}
/** Tree number i, from 1, of a forest for numbers: whole, grown on its own draw of the days. The forest answers the mean of its trees. */
export function forestTree(days: readonly Day[], i: number, tried = days[0].x.length, seed = 1): Tree {
  const random = generator(1000 * seed + i), drawn = days.map(() => days[random(days.length)]);
  return growRandom(drawn, tried, random);
}
export const forestOf = (days: readonly Day[], trees: number, tried?: number, seed?: number): Tree[] => Array.from({ length: trees }, (_, i) => forestTree(days, i + 1, tried, seed));
export const ofForest = (forest: readonly Tree[], x: number[]): number => mean(forest.map((tree) => answer(tree, x)));

/** What each method may choose from, looking only at the validation days. Written down before the test days were looked at. */
export const DEPTHS = [1, 2, 3, 4, 5], SHARES = [0.3, 0.1, 0.05], MOST = 500, PATIENCE = 50, FOREST = 100;
const lowest = <T>(options: readonly T[], error: (option: T) => number): T => {
  const errors = options.map(error);
  return options[errors.indexOf(Math.min(...errors))];
};
export type Name = "mean" | "degrees" | "line" | "tree" | "forest" | "boosting";
export interface Rival {
  answer(x: number[]): number;
  /** What the validation days chose. */
  chosen: Record<string, number>;
}
/** The six methods, each learned from the training days with the settings the validation days prefer. */
export function rivals({ training, validation }: Pick<Parts, "training" | "validation">, seed = 1): Record<Name, Rival> {
  const average = mean(training.map(({ y }) => y)), errorOf = (answer: (x: number[]) => number) => judge(validation, validation.map(({ x }) => answer(x))).rmse;
  const degrees = fitLine(training.map(({ x, y }) => ({ x: [x[TEMPERATURE]], y }))), line = fitLine(training);
  const trees = Array.from({ length: 10 }, (_, i) => ({ depth: i + 1, tree: alone(training, i + 1) })), tree = lowest(trees, ({ tree }) => errorOf((x) => answer(tree, x)));
  const forests = training[0].x.map((_, k) => ({ tried: k + 1, forest: forestOf(training, FOREST, k + 1, seed) })), forest = lowest(forests, ({ forest }) => errorOf((x) => ofForest(forest, x)));
  const runs = DEPTHS.flatMap((depth) => SHARES.map((share) => ({ depth, share, ...[...learn(training, validation, MOST, share, depth, PATIENCE)].at(-1)! }))), { depth, share, kept } = lowest(runs, ({ best }) => best);
  const { start, row } = [...boost(training, kept, share, depth)].at(-1)!;
  return {
    mean: { answer: () => average, chosen: {} },
    degrees: { answer: (x) => onLine(degrees, [x[TEMPERATURE]]), chosen: {} },
    line: { answer: (x) => onLine(line, x), chosen: {} },
    tree: { answer: (x) => answer(tree.tree, x), chosen: { depth: tree.depth } },
    forest: { answer: (x) => ofForest(forest.forest, x), chosen: { tried: forest.tried } },
    boosting: { answer: (x) => predict(x, start, row, share), chosen: { depth, share, trees: kept } },
  };
}
/** The same division by chance: as many days in each part. */
export function drawParts(days: readonly Day[], seed: number): Parts {
  const random = generator(seed), order = [...days];
  for (let i = 0; i < order.length - 1; i++) {
    const j = i + random(order.length - i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { training: order.slice(0, 212), validation: order.slice(212, 282), test: order.slice(282) };
}
