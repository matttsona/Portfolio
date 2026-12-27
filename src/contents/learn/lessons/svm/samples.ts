// The points and the penguins of the lesson, and the borders its demos and its texts compare: the widest street, worked
// out exactly, the logistic regression, a knob chosen by validation. Pure (tests/unit/lesson-svm.test.ts).
import file from "./data/penguins.json" with { type: "json" };

/** By rows: x[i] are the measures of case i, y[i] its group, 1 or -1. */
export interface Cases {
  x: number[][];
  y: number[];
}
export interface Border {
  w: number[];
  b: number;
}
export const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
export const scoreOf = ({ w, b }: Border, x: readonly number[]) => dot(w, x) + b;
export const lengthOf = (w: readonly number[]) => Math.sqrt(dot(w, w));
/** From edge to edge. */
export const widthOf = ({ w }: Border) => 2 / lengthOf(w);
/** How many are on the wrong side. (On the border itself too: it does not say which.) */
export const mistakes = (border: Border, { x, y }: Cases) => x.filter((row, i) => y[i] * scoreOf(border, row) <= 0).length;
/** What each case pays: nothing beyond the edge of its own side. */
export const hinge = (margin: number) => Math.max(0, 1 - margin);
/** The price of being inside the street: one for all, or one for each case. */
export type Price = number | readonly number[];
export const costOf = (border: Border, { x, y }: Cases, price: Price) => dot(border.w, border.w) / 2 + x.reduce((sum, row, i) => sum + (typeof price === "number" ? price : price[i]) * hinge(y[i] * scoreOf(border, row)), 0);

export interface Street extends Border {
  /** How much each case holds the street up: 0 for whoever is beyond the edge, its price at most. w is the sum of push × y × x. */
  push: number[];
  /** Pairs of cases moved. */
  moves: number;
}
/**
 * The border with the lowest cost, exactly: two pushes at a time, up or down together so that the two groups keep pushing
 * alike (the way of SMO; the pair is chosen as in LIBSVM). With an infinite price nobody may be inside the street: only for
 * groups that a straight line can separate.
 */
export function widest({ x, y }: Cases, price: Price = Infinity, tolerance = 1e-8): Street {
  const n = y.length, C = typeof price === "number" ? Array<number>(n).fill(price) : price, alike = x.map((a) => x.map((b) => dot(a, b))), push = Array<number>(n).fill(0), slope = Array<number>(n).fill(-1);
  const up = (i: number) => (y[i] > 0 ? push[i] < C[i] : push[i] > 0), down = (i: number) => (y[i] > 0 ? push[i] > 0 : push[i] < C[i]);
  let high = 0, low = 0, moves = 0;
  for (; moves < 1_000_000; moves++) {
    let i = -1, j = -1, best = 0;
    high = -Infinity;
    low = Infinity;
    for (let k = 0; k < n; k++) if (up(k) && -y[k] * slope[k] > high) [high, i] = [-y[k] * slope[k], k];
    for (let k = 0; k < n; k++) {
      if (!down(k)) continue;
      const here = -y[k] * slope[k], gap = high - here;
      low = Math.min(low, here);
      const gain = gap > 0 ? gap ** 2 / Math.max(1e-12, alike[i][i] + alike[k][k] - 2 * alike[i][k]) : 0;
      if (gain > best) [best, j] = [gain, k];
    }
    if (high - low < tolerance || j < 0) break;
    const room = (k: number, way: number) => (way > 0 ? C[k] - push[k] : push[k]);
    const move = Math.min((high + y[j] * slope[j]) / Math.max(1e-12, alike[i][i] + alike[j][j] - 2 * alike[i][j]), room(i, y[i]), room(j, -y[j]));
    // (Exactly 0 or C at the ends: these are what tells who holds the street.)
    const set = (k: number, way: number) => (push[k] = move === room(k, way) ? (way > 0 ? C[k] : 0) : push[k] + way * move);
    set(i, y[i]);
    set(j, -y[j]);
    for (let k = 0; k < n; k++) slope[k] += y[k] * move * (alike[i][k] - alike[j][k]);
  }
  const w = x[0].map((_, c) => x.reduce((sum, row, i) => sum + push[i] * y[i] * row[c], 0));
  return { w, b: (high + low) / 2, push, moves };
}

/** The logistic regression with the brake `alpha` on the squares of the weights, as its lesson writes the cost: by Newton's steps. */
export function logistic({ x, y }: Cases, alpha: number): Border {
  const size = x[0].length + 1, rows = x.map((row) => [...row, 1]), at = Array<number>(size).fill(0);
  const cost = (v: number[]) => rows.reduce((sum, row, i) => sum + softly(y[i] * dot(row, v)), 0) + (alpha / 2) * dot(v.slice(0, -1), v.slice(0, -1));
  for (let round = 0, now = cost(at); round < 100; round++) {
    const slope = at.map((v, j) => (j < size - 1 ? alpha * v : 0)), bend = at.map((_, j) => at.map((_, k) => (j === k && j < size - 1 ? alpha : 0)));
    rows.forEach((row, i) => {
      const p = 1 / (1 + Math.exp(-dot(row, at)));
      for (let j = 0; j < size; j++) {
        slope[j] += (p - (y[i] > 0 ? 1 : 0)) * row[j];
        for (let k = 0; k < size; k++) bend[j][k] += p * (1 - p) * row[j] * row[k];
      }
    });
    const step = solve(bend, slope);
    let share = 1, next = at;
    for (; share > 1e-9; share /= 2) if (cost((next = at.map((v, j) => v - share * step[j]))) <= now) break;
    next.forEach((v, j) => (at[j] = v));
    now = cost(at);
    if (Math.max(...step.map(Math.abs)) < 1e-9) break;
  }
  return { w: at.slice(0, -1), b: at[size - 1] };
}
/** The cost of the logistic regression for one case: ln(1 + e^-margin), also for a margin far below zero. */
export const softly = (margin: number) => (margin > 0 ? Math.log1p(Math.exp(-margin)) : -margin + Math.log1p(Math.exp(margin)));
function solve(table: number[][], values: number[]): number[] {
  const rows = table.map((row, i) => [...row, values[i]]), size = rows.length;
  for (let i = 0; i < size; i++) {
    const pivot = rows.reduce((best, row, k) => (k > i && Math.abs(row[i]) > Math.abs(rows[best][i]) ? k : best), i);
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    for (let k = 0; k < size; k++) if (k !== i) {
      const times = rows[k][i] / rows[i][i];
      for (let j = i; j <= size; j++) rows[k][j] -= times * rows[i][j];
    }
  }
  return rows.map((row, i) => row[size] / row[i]);
}

/** Random numbers from 0 to 1, always the same for the same seed (mulberry32). */
export function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
export const pick = ({ x, y }: Cases, rows: readonly number[]): Cases => ({ x: rows.map((i) => x[i]), y: rows.map((i) => y[i]) });
/** `n` cases drawn to learn from, and all the others. */
export function draw(cases: Cases, n: number, seed: number): { seen: Cases; rest: Cases } {
  const order = cases.y.map((_, i) => i), random = generator(seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { seen: pick(cases, order.slice(0, n)), rest: pick(cases, order.slice(n)) };
}

export interface Scale {
  middle: number;
  spread: number;
}
/** The mean and the standard deviation of each measure, learnt on the cases seen. */
export const scalesOf = (x: number[][]): Scale[] => x[0].map((_, j) => {
  const middle = mean(x.map((row) => row[j]));
  return { middle, spread: Math.sqrt(mean(x.map((row) => (row[j] - middle) ** 2))) };
});
export const scaled = (x: number[][], scales: Scale[]): number[][] => x.map((row) => row.map((value, j) => (value - scales[j].middle) / scales[j].spread));
/** A border learnt on the common scale, written for the measures as they are. */
export const unscaled = ({ w, b }: Border, scales: Scale[]): Border => ({ w: w.map((v, j) => v / scales[j].spread), b: b - w.reduce((sum, v, j) => sum + (v * scales[j].middle) / scales[j].spread, 0) });

const MEASURES = { bill: file.bill, depth: file.depth, flipper: file.flipper, mass: file.mass };
export type Measure = keyof typeof MEASURES;
export const penguins = (measures: readonly Measure[], sideOf: (i: number) => number, among: (i: number) => boolean = () => true): Cases => {
  const rows = [...file.sex].map((_, i) => i).filter(among);
  return { x: rows.map((i) => measures.map((name) => MEASURES[name][i])), y: rows.map(sideOf) };
};
const isMale = (i: number) => (file.sex[i] === "M" ? 1 : -1), isOf = (letter: string) => (i: number) => (file.species[i] === letter ? 1 : -1);
/** Chinstrap (1) or Adelie (-1), from flipper and bill. */
export const SPECIES = penguins(["flipper", "bill"], isOf("C"), (i) => file.species[i] !== "G");
/** Male (1) or female (-1), from the mass and the depth of the bill; and from all four measures. */
export const SEX = penguins(["mass", "depth"], isMale), SEX4 = penguins(["bill", "depth", "flipper", "mass"], isMale);

/** The knob: the price of being inside the street, from the weakest to the strongest. */
export const PRICES = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
export const FOLDS = 5;
/** Both the cases seen and the others on the scale learnt from those seen. */
export function rescale(seen: Cases, rest: Cases): { seen: Cases; rest: Cases } {
  const scales = scalesOf(seen.x);
  return { seen: { x: scaled(seen.x, scales), y: seen.y }, rest: { x: scaled(rest.x, scales), y: rest.y } };
}
/** Cross-validation: for each price, the mistakes on cases kept aside in turn, a fifth at a time. */
export function validate(cases: Cases, learn: (cases: Cases, price: number) => Border, prices: readonly number[] = PRICES, scale = rescale): number[] {
  const rows = cases.y.map((_, i) => i), sums = prices.map(() => 0);
  for (let fold = 0; fold < FOLDS; fold++) {
    const { seen, rest } = scale(pick(cases, rows.filter((i) => i % FOLDS !== fold)), pick(cases, rows.filter((i) => i % FOLDS === fold)));
    prices.forEach((price, k) => (sums[k] += mistakes(learn(seen, price), rest)));
  }
  return sums;
}
/** The first of the lowest: with equal mistakes, the lower price, that is the wider street. */
export const lowest = (values: readonly number[]) => values.indexOf(Math.min(...values));

/** The lesson's own draw: 20 penguins of two species, 100 of both sexes. */
export const SEED = 1;
export const TWENTY = draw(SPECIES, 20, SEED), HUNDRED = draw(SEX, 100, SEED);
/** 90 females and 10 males drawn to learn from, and all the others. */
export function unequal(seed: number): { seen: Cases; rest: Cases } {
  const { seen: all } = draw(SEX, SEX.y.length, seed), few = { [1]: 10, [-1]: 90 } as Record<number, number>, seen: number[] = [], rest: number[] = [];
  all.y.forEach((side, i) => (few[side]-- > 0 ? seen : rest).push(i));
  return { seen: pick(all, seen), rest: pick(all, rest) };
}

/** Eight points made up for the calculations by hand: the first four on one side, the others on the other. */
export const EIGHT: Cases = { x: [[1, 1], [4, 4], [2, 5], [5, 1], [-3, -1], [1, -4], [-5, -3], [-5, 0]], y: [1, 1, 1, 1, -1, -1, -1, -1] };

/**
 * A border drawn among those that make no mistake: first which way it faces, then where it stands between the two groups.
 * Null when there is none. (Two measures. Every pair of cases from the two groups allows half a turn: the ways left are
 * those that all the pairs allow.)
 */
export function anyBorder({ x, y }: Cases, random: () => number): Border | null {
  const turns: number[] = [];
  for (let i = 0; i < y.length; i++) for (let j = 0; j < y.length; j++) if (y[i] > 0 && y[j] < 0) turns.push(Math.atan2(x[i][1] - x[j][1], x[i][0] - x[j][0]));
  if (!turns.length) return null;
  const apart = turns.map((turn) => Math.atan2(Math.sin(turn - turns[0]), Math.cos(turn - turns[0])));
  const from = Math.max(...apart) - Math.PI / 2, to = Math.min(...apart) + Math.PI / 2;
  if (from >= to) return null;
  const turn = turns[0] + from + random() * (to - from), w = [Math.cos(turn), Math.sin(turn)], along = x.map((row) => dot(w, row));
  const low = Math.max(...along.filter((_, i) => y[i] < 0)), high = Math.min(...along.filter((_, i) => y[i] > 0));
  return { w, b: -(low + random() * (high - low)) };
}
/** A ninth point, of the first group: `far` from the border of the eight, beyond it when negative. */
export const ninth = (far: number) => [-0.36 + 0.6 * far, -0.48 + 0.8 * far];
/** How many steps the code's demo takes. */
export const STEPS = 200;
/** The draw of the lesson for the groups of very different size. */
export const FEW = unequal(SEED);
