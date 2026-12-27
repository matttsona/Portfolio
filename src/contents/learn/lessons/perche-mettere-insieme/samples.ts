// What the demos of this lesson draw: the answers of the models on the lesson's days, and the invented day on which bias
// and variance can be told apart. Pure (tests/unit/lesson-perche-mettere-insieme.test.ts).
import { TINY } from "../../../../scripts/learn/kit/trees/cut.ts";
import coppie from "./data/coppie.json" with { type: "json" };
import prova from "./data/prova.json" with { type: "json" };

export const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export const meanSquare = (values: readonly number[]) => mean(values.map((value) => value * value));
/** How alike two lists move: 1 always together, 0 no link, −1 always opposite. */
export function correlation(a: readonly number[], b: readonly number[]): number {
  const [one, two] = [a, b].map((list) => {
    const middle = mean(list);
    return list.map((value) => value - middle);
  });
  return one.reduce((sum, value, i) => sum + value * two[i], 0) / a.length / Math.sqrt(meanSquare(one) * meanSquare(two));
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
/** The place of the lowest value; the first, if two are the same. */
export const lowest = (values: readonly number[]) => values.reduce((best, value, i) => (value < values[best] - 1e-9 ? i : best), 0);
/** The typical distance from the truth (RMSE), thousands of bikes. */
export const rmse = (given: readonly number[], truth: readonly number[]) => Math.sqrt(meanSquare(given.map((value, i) => value - truth[i])));
/** The answers put together, day by day. */
export const mix = (lists: readonly (readonly number[])[], weights: readonly number[] = lists.map(() => 1 / lists.length)): number[] => lists[0].map((_, i) => lists.reduce((sum, list, m) => sum + weights[m] * list[i], 0));

// The invented day of "Bias e varianza": 48 measures, half an hour apart. The truth is known, so the two parts of the
// error can be told apart.
export const HOURS = Array.from({ length: 48 }, (_, i) => (i + 0.5) / 2);
export const NOISE = 2;
export const TRUTH = HOURS.map((hour) => 14 + 6 * Math.sin((2 * Math.PI * (hour - 9)) / 24));
/** Each measure is off by chance, along a bell curve (Box and Muller). */
export const measure = (random: () => number): number[] => TRUTH.map((truth) => truth + NOISE * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()));
/** How many times each measure comes out, when 48 are drawn and each is put back. */
export function timesDrawn(random: () => number): number[] {
  const times = HOURS.map(() => 0);
  for (let i = 0; i < times.length; i++) times[Math.floor(random() * times.length)]++;
  return times;
}

export type Base = "line" | "stump" | "whole";
/** What a line learnt from these values answers at each hour. (The hours are counted from the middle of the day.) */
function straight(values: readonly number[], times: readonly number[]): number[] {
  const at = HOURS.map((hour) => hour - 12), sum = (part: (i: number) => number) => times.reduce((all, n, i) => all + n * part(i), 0);
  const n = sum(() => 1), x = sum((i) => at[i]) / n, y = sum((i) => values[i]) / n;
  const slope = sum((i) => (at[i] - x) * (values[i] - y)) / sum((i) => (at[i] - x) ** 2);
  return at.map((hour) => y + slope * (hour - x));
}
/**
 * What a tree answers at each hour: the same as the trees of the other lessons (kit/trees/cut.ts), many times faster
 * because the hours are already in order. On a phone it makes ten thousand of them.
 */
function stairs(values: readonly number[], times: readonly number[], depth: number): number[] {
  const out = [...values], seen = times.flatMap((n, i) => (n ? [i] : [])), count = [0], sum = [0];
  seen.forEach((i, p) => {
    count.push(count[p] + times[i]);
    sum.push(sum[p] + times[i] * values[i]);
  });
  // The measures seen from place `a` to `b`, which answer for the hours from `from` to `to`.
  const grow = (a: number, b: number, from: number, to: number, depth: number): void => {
    const n = count[b] - count[a], total = sum[b] - sum[a], whole = (total * total) / n;
    let cut = 0, most = TINY;
    for (let p = a + 1; p < b && depth > 0; p++) {
      const left = sum[p] - sum[a], gain = left ** 2 / (count[p] - count[a]) + (total - left) ** 2 / (count[b] - count[p]) - whole;
      if (gain > most) [cut, most] = [p, gain + TINY];
    }
    if (!cut) return void out.fill(total / n, from, to);
    const middle = Math.ceil((seen[cut - 1] + seen[cut]) / 2);
    grow(a, cut, from, middle, depth - 1);
    grow(cut, b, middle, to, depth - 1);
  };
  grow(0, seen.length, 0, HOURS.length, depth);
  return out;
}
export const answersOf = (base: Base, values: readonly number[], times: readonly number[]): number[] => (base === "line" ? straight(values, times) : stairs(values, times, base === "stump" ? 1 : Infinity));

/** One model alone, many in parallel (each on its own draw, then the mean), many in a row (each on what is left). */
export type Way = "alone" | "parallel" | "row";
/** In a row, the part of each correction that is added. */
export const SHARE = 0.3;
export const DAYS = 100;
export interface Pieces {
  models: number;
  /** The square of the bias and the variance, averaged over the 48 hours. */
  bias2: number;
  variance: number;
}
/** One model more at each step, on many days at once, each with its own measures. */
export function* gather(base: Base, way: Way, models: number, { days = DAYS, from = 0, share = SHARE } = {}): Generator<Pieces> {
  const all = Array.from({ length: days }, (_, day) => {
    const random = generator(1000 * (from + day + 1)), values = measure(random), start = way === "row" ? mean(values) : 0;
    return { random, values, sum: values.map(() => start) };
  }), once = HOURS.map(() => 1);
  for (let m = 1; m <= models; m++) {
    for (const { random, values, sum } of all) {
      const answers = way === "row" ? answersOf(base, values.map((value, i) => value - sum[i]), once) : answersOf(base, values, way === "parallel" ? timesDrawn(random) : once);
      answers.forEach((answer, i) => (sum[i] += way === "row" ? share * answer : answer));
    }
    const given = all.map(({ sum }) => (way === "row" ? sum : sum.map((value) => value / m)));
    yield { models: m, ...pieces(given) };
  }
}
/** For each hour, how far the mean of the answers is from the truth and how scattered they are; then the mean over the hours. */
export function pieces(given: readonly (readonly number[])[]): { bias2: number; variance: number } {
  let bias2 = 0, variance = 0;
  TRUTH.forEach((truth, i) => {
    const answers = given.map((row) => row[i]), middle = mean(answers);
    bias2 += (middle - truth) ** 2 / HOURS.length;
    variance += meanSquare(answers.map((value) => value - middle)) / HOURS.length;
  });
  return { bias2, variance };
}

/** The squared error left to the average of many models, when each has `one` and any two are `alike` (0 to 1). */
export const leftOf = (one: number, alike: number, models: number) => alike * one + ((1 - alike) * one) / models;
/** The part of the error that the average of two takes away, when both are as good as each other. */
export const gainAt = (alike: number) => 1 - Math.sqrt((1 + alike) / 2);

/** The models by their place in the two files of answers: the lesson's three, then the forest and the boosting. */
export const MODELS = ["line", "neighbours", "tree", "forest", "boosting"] as const;
export type ModelName = (typeof MODELS)[number];
/** The answers on the 152 new days of the lesson's draw, and the truth. */
export const GIVEN: number[][] = prova.given, NEW: number[] = prova.truth;
/** Two models side by side on those days: their errors with the sign, and what comes of their average. */
export function compare(a: number, b: number) {
  const [first, second] = [a, b].map((m) => GIVEN[m].map((value, i) => value - NEW[i]));
  return { first, second, alike: correlation(first, second), same: first.filter((miss, i) => miss > 0 === second[i] > 0).length, errors: [rmse(GIVEN[a], NEW), rmse(GIVEN[b], NEW)], average: rmse(mix([GIVEN[a], GIVEN[b]]), NEW) };
}
export interface Pair {
  a: number;
  b: number;
  /** One draw in ten below the first number, half below the second, one in ten above the third. */
  alike: number[];
  onMean: number[];
  onBest: number[];
  wins: number;
  draws: number;
}
/** From the least alike to the most. */
export const PAIRS: Pair[] = [...coppie.pairs].sort((one, two) => one.alike[1] - two.alike[1]);

/** The line and the tree on the 200 days seen: the tree answering on its own days, and each day while it was set aside. */
const LINE = 0, TREE = 2;
export const OWN = [prova.own[LINE], prova.own[TREE]], ASIDE = [prova.aside[LINE], prova.aside[TREE]], FRESH = [GIVEN[LINE], GIVEN[TREE]], SEEN_TRUTH: number[] = prova.seen;
/** The error with this much of the answer from the tree and the rest from the line. */
export const errorWith = (lists: readonly (readonly number[])[], truth: readonly number[], share: number) => rmse(mix(lists, [1 - share, share]), truth);

/** Five questions to three voters: 1 where the voter is right. */
export const VOTES = "11100" + "10011" + "01110";
export const rightsOf = (votes: string): number[] => [0, 5, 10].map((from) => [...votes.slice(from, from + 5)].filter((right) => right === "1").length);
export const majorityOf = (votes: string): boolean[] => Array.from({ length: 5 }, (_, q) => +votes[q] + +votes[q + 5] + +votes[q + 10] >= 2);
