// The points and the penguins of the lesson, and the curved borders its demos and its texts compare.
// Pure (tests/unit/lesson-kernel.test.ts).
import { hold } from "../../../../scripts/learn/kit/street.ts";
import file from "./data/penguins.json" with { type: "json" };

/** By rows: x[i] are the measures of case i, y[i] its group, 1 or -1. */
export interface Cases {
  x: number[][];
  y: number[];
}
export type Kernel = (a: readonly number[], b: readonly number[]) => number;
export const dot: Kernel = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
/** The bell: 1 for two equal points, less and less further away. */
export const bellOf = (gamma: number): Kernel => (a, b) => Math.exp(-gamma * a.reduce((sum, value, i) => sum + (value - b[i]) ** 2, 0));
/** All the products up to a degree. */
export const powerOf = (degree: number): Kernel => (a, b) => (dot(a, b) + 1) ** degree;

/** A border learnt from the points: it keeps those that hold the street up. */
export interface Curve {
  kernel: Kernel;
  points: number[][];
  /** The force of each, with the sign of its group. */
  pull: number[];
  b: number;
}
export function learn({ x, y }: Cases, kernel: Kernel, price: number, tolerance = 1e-5): Curve {
  const { push, b } = hold(x.map((a) => x.map((c) => kernel(a, c))), y, price, tolerance), kept = x.map((_, i) => i).filter((i) => push[i] > 0);
  return { kernel, points: kept.map((i) => x[i]), pull: kept.map((i) => push[i] * y[i]), b };
}
export const scoreAt = ({ kernel, points, pull, b }: Curve, x: readonly number[]) => points.reduce((sum, point, i) => sum + pull[i] * kernel(point, x), b);
/** How many are on the wrong side. (On the border itself too: it does not say which.) */
export const mistakes = (curve: Curve, { x, y }: Cases) => x.filter((row, i) => y[i] * scoreAt(curve, row) <= 0).length;

/** Random numbers from 0 to 1, always the same for the same seed (mulberry32). */
export function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export const pick = ({ x, y }: Cases, rows: readonly number[]): Cases => ({ x: rows.map((i) => x[i]), y: rows.map((i) => y[i]) });
/** `n` cases drawn to learn from, and all the others: the same draws as in the lesson of the SVM. */
export function draw(cases: Cases, n: number, seed: number): { seen: Cases; rest: Cases } {
  const order = cases.y.map((_, i) => i), random = generator(seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { seen: pick(cases, order.slice(0, n)), rest: pick(cases, order.slice(n)) };
}
/** Both the cases seen and the others on the scale learnt from those seen: mean 0 and standard deviation 1. */
export function rescale(seen: Cases, rest: Cases): { seen: Cases; rest: Cases } {
  const scales = seen.x[0].map((_, j) => {
    const middle = mean(seen.x.map((row) => row[j]));
    return { middle, spread: Math.sqrt(mean(seen.x.map((row) => (row[j] - middle) ** 2))) };
  });
  const on = ({ x, y }: Cases): Cases => ({ x: x.map((row) => row.map((value, j) => (value - scales[j].middle) / scales[j].spread)), y });
  return { seen: on(seen), rest: on(rest) };
}

/** Male (1) or female (-1), from the length of the bill and the mass. */
export const SEX: Cases = { x: file.bill.map((bill, i) => [bill, file.mass[i]]), y: [...file.sex].map((sex) => (sex === "M" ? 1 : -1)) };
/** The two knobs. */
export const GAMMAS = [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100], PRICES = [0.1, 1, 10, 100];
export const FOLDS = 5;
/** Cross-validation: for each pair of knobs, by rows of gamma, the mistakes on cases kept aside in turn, a fifth at a time. */
export function validate(cases: Cases, gammas: readonly number[] = GAMMAS, prices: readonly number[] = PRICES): number[][] {
  const rows = cases.y.map((_, i) => i), sums = gammas.map(() => prices.map(() => 0));
  for (let fold = 0; fold < FOLDS; fold++) {
    const { seen, rest } = rescale(pick(cases, rows.filter((i) => i % FOLDS !== fold)), pick(cases, rows.filter((i) => i % FOLDS === fold)));
    gammas.forEach((gamma, g) => prices.forEach((price, p) => (sums[g][p] += mistakes(learn(seen, bellOf(gamma), price), rest))));
  }
  return sums;
}
export const SEED = 1;
export const HUNDRED = draw(SEX, 100, SEED);

/** Made up: litres of water a week, and whether the plant grew (1) or withered (-1). */
export const WATER = [0.5, 1, 1.5, 2.5, 3, 3.5, 4, 4.5, 5, 6, 6.5, 7], GREW = [-1, -1, -1, 1, 1, 1, 1, 1, 1, -1, -1, -1];
/** With a thirteenth, eaten by caterpillars: it withered with the right water. */
export const PLANTS: Cases = { x: [...WATER, 4.2].map((water) => [water]), y: [...GREW, -1] };
/** Where the line `slope` × water + `height` meets the square of the water, among the waters of the drawing. */
export const MOST_WATER = 7.5;
export function cuts(slope: number, height: number): number[] {
  const under = slope ** 2 / 4 + height;
  if (under < 0) return [];
  return [slope / 2 - Math.sqrt(under), slope / 2 + Math.sqrt(under)].filter((at) => at > 0 && at < MOST_WATER);
}
/** Under the line up there: the answer is "it grows". */
export const wrongPlants = (slope: number, height: number) => WATER.filter((water, i) => water ** 2 < slope * water + height !== GREW[i] > 0).length;

/** Made up, drawn with a seed: fourteen points near the centre and twenty-six in a ring around them. */
export const RING: Cases = (() => {
  const random = generator(7), at = (from: number, to: number) => {
    const turn = 2 * Math.PI * random(), far = from + (to - from) * random();
    return [far * Math.cos(turn), far * Math.sin(turn)];
  };
  return { x: Array.from({ length: 40 }, (_, i) => (i < 14 ? at(0.1, 1.15) : at(1.9, 2.6))), y: Array.from({ length: 40 }, (_, i) => (i < 14 ? 1 : -1)) };
})();
/** The border of the ring: straight on the squares, a circle on the measures. */
export const LIMIT = 2.25;
/** How many columns hold all the products up to a degree, of so many measures; the 1 too. */
export function columnsUpTo(degree: number, measures: number): number {
  let count = 1;
  for (let i = 1; i <= degree; i++) count = (count * (measures + i)) / i;
  return count;
}

/** The bell around this point, with this gamma, as a sum of columns: the first `n` of them. */
export const CENTRE = 2, HALF = 0.5;
export function firstColumns(x: number, n: number): number {
  let term = Math.exp(-HALF * (x ** 2 + CENTRE ** 2)), sum = 0;
  for (let k = 0; k < n; k++) {
    sum += term;
    term *= (2 * HALF * x * CENTRE) / (k + 1);
  }
  return sum;
}
export const SPAN = Array.from({ length: 121 }, (_, i) => -1 + i / 20);
/** The largest gap between the bell and the first `n` columns, in the drawing. */
export const gapOf = (n: number) => Math.max(...SPAN.map((x) => Math.abs(Math.exp(-HALF * (x - CENTRE) ** 2) - firstColumns(x, n))));

/** Three points on a line, and three ways of saying how alike two of them are. */
export const THREE = [0, 0.8, 1.6];
export const LIKENESS = {
  near: (a: number, b: number) => (Math.abs(a - b) < 1 ? 1 : 0),
  bell: (a: number, b: number) => Math.exp(-((a - b) ** 2)),
  square: (a: number, b: number) => (a * b + 1) ** 2,
};
/** The square of the length of a mixture of the three points up there, if a place up there exists. */
export const lengthSquared = (alike: (a: number, b: number) => number, parts: readonly number[]) => THREE.reduce((sum, a, i) => sum + THREE.reduce((part, b, j) => part + parts[i] * parts[j] * alike(a, b), 0), 0);
