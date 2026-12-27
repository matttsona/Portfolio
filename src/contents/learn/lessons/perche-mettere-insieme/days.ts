// The days of Seoul as this lesson uses them, and the models it puts together: a line, the neighbours, a tree, each with
// its setting chosen in the same way. The demos do not wait for them: their answers are in data/prova.json, written by
// tests/unit/counts-perche-mettere-insieme.ts and checked by the unit test.
import { fitLine, onLine } from "../../../../scripts/learn/kit/least-squares.ts";
import { bestCut, type Row } from "../../../../scripts/learn/kit/trees/cut.ts";
import file from "./data/days.json" with { type: "json" };
import { generator, lowest, mean, meanSquare } from "./samples.ts";

/** Seven columns and the bikes in thousands, as in the lesson on gradient boosting: 352 days with 24 hours of service. */
export const ALL: Row[] = file.rows.map((row) => ({ x: row.slice(1, 8) as number[], y: (row[8] as number) / 1000 }));

/** The days to learn from, drawn by chance, and the others for the end. */
export const SEEN = 200;
export function draw(seed: number): { seen: Row[]; fresh: Row[] } {
  const order = [...ALL], random = generator(seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { seen: order.slice(0, SEEN), fresh: order.slice(SEEN) };
}
/** As many rows as there are, each put back after it comes out. */
export const again = <T>(rows: readonly T[], random: () => number): T[] => rows.map(() => rows[Math.floor(random() * rows.length)]);

/** The lesson's own draw. */
export const SEED = 1;

export type Model = (x: number[]) => number;
export interface Tree {
  value: number;
  k?: number;
  t?: number;
  no?: Tree;
  yes?: Tree;
}
/** The tree of the lessons before, which answers with a mean. */
export function growTree(rows: readonly Row[], values: readonly number[], depth: number): Tree {
  const value = mean(values), cut = depth > 0 ? bestCut(rows, values) : undefined;
  if (!cut) return { value };
  const { k, t } = cut, yes = rows.map(({ x }) => x[k] >= t);
  const side = (answer: boolean) => growTree(rows.filter((_, i) => yes[i] === answer), values.filter((_, i) => yes[i] === answer), depth - 1);
  return { value, k, t, no: side(false), yes: side(true) };
}
/** `depth`: no further down than this. */
export function answer(tree: Tree, x: readonly number[], depth = Infinity): number {
  while (depth-- > 0 && tree.k !== undefined) tree = x[tree.k] >= tree.t! ? tree.yes! : tree.no!;
  return tree.value;
}

export const line = (rows: readonly Row[]): Model => {
  const fit = fitLine(rows);
  return (x) => onLine(fit, x);
};
/** One model for each setting, from the smallest: the neighbours are found, and the tree is grown, only once. */
const neighbours = (rows: readonly Row[]): Model[] => {
  const scale = rows[0].x.map((_, k) => {
    const column = rows.map(({ x }) => x[k]), middle = mean(column);
    return Math.sqrt(meanSquare(column.map((value) => value - middle))) || 1;
  });
  const near = (x: number[]) => rows.map((row) => ({ y: row.y, far: row.x.reduce((sum, value, k) => sum + ((value - x[k]) / scale[k]) ** 2, 0) })).sort((a, b) => a.far - b.far);
  let last: number[] | undefined, found: { y: number }[] = [];
  return NEIGHBOURS.map((k) => (x) => {
    if (x !== last) [last, found] = [x, near(x)];
    return mean(found.slice(0, k).map(({ y }) => y));
  });
};
const trees = (rows: readonly Row[]): Model[] => {
  const tree = growTree(rows, rows.map(({ y }) => y), DEPTHS.at(-1)!);
  return DEPTHS.map((depth) => (x) => answer(tree, x, depth));
};
const upTo = (most: number) => Array.from({ length: most }, (_, i) => i + 1);
/** What the validation chooses among: how many neighbours, how many questions in a row. */
export const NEIGHBOURS = upTo(15), DEPTHS = upTo(10);
export type Name = "line" | "neighbours" | "tree";
export const NAMES: readonly Name[] = ["line", "neighbours", "tree"];
export const LEARN: Record<Name, (rows: readonly Row[]) => Model[]> = { line: (rows) => [line(rows)], neighbours, tree: trees };
export const FOLDS = 5;

export interface Learnt {
  /** The place of its setting in the list: the one with the lowest error on the days set aside in turn. */
  setting: number;
  answer: Model;
  /** Its answers on the days seen: those of the model that has learnt from them all… */
  own: number[];
  /** …and those given while each day was set aside. */
  aside: number[];
}
/** Five rounds: a fifth of the days set aside at a time, for every setting. Then the best one learns from them all. */
export function learn(seen: readonly Row[], models: (rows: readonly Row[]) => Model[]): Learnt {
  const aside: number[][] = [];
  for (let fold = 0; fold < FOLDS; fold++) {
    const all = models(seen.filter((_, i) => i % FOLDS !== fold));
    seen.forEach(({ x }, i) => i % FOLDS === fold && (aside[i] = all.map((model) => model(x))));
  }
  const setting = lowest(aside[0].map((_, s) => meanSquare(seen.map(({ y }, i) => aside[i][s] - y)))), answer = models(seen)[setting];
  return { setting, answer, own: seen.map(({ x }) => answer(x)), aside: aside.map((row) => row[setting]) };
}

export interface Trial {
  seen: Row[];
  fresh: Row[];
  models: Record<Name, Learnt>;
  /** Their answers on the new days. */
  given: Record<Name, number[]>;
}
export function trial(seed: number): Trial {
  const { seen, fresh } = draw(seed), models = Object.fromEntries(NAMES.map((name) => [name, learn(seen, LEARN[name])])) as Record<Name, Learnt>;
  return { seen, fresh, models, given: Object.fromEntries(NAMES.map((name) => [name, fresh.map(({ x }) => models[name].answer(x))])) as Record<Name, number[]> };
}
/** Every way of sharing 1 among some models, a twentieth at a time: 231 with three. */
export const sharings = (models: number, left = 20): number[][] => (models === 1 ? [[left / 20]] : Array.from({ length: left + 1 }, (_, a) => sharings(models - 1, left - a).map((rest) => [a / 20, ...rest])).flat());
/** The shares with the lowest error on these answers. */
export function sharesFor(lists: readonly (readonly number[])[], rows: readonly { y: number }[]): number[] {
  // (With the products worked out once: the error of each way is then a sum of a few numbers.)
  const misses = lists.map((list) => list.map((value, i) => value - rows[i].y)), products = misses.map((a) => misses.map((b) => mean(a.map((value, i) => value * b[i]))));
  const all = sharings(lists.length);
  return all[lowest(all.map((w) => w.reduce((sum, a, i) => sum + w.reduce((row, b, j) => row + a * b * products[i][j], 0), 0)))];
}
