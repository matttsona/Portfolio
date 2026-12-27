// The sixty cities and the penguins of the lesson, and the directions its demos and its texts speak of.
// Pure (tests/unit/lesson-pca.test.ts).
import cities from "./data/cities.json" with { type: "json" };
import penguins from "./data/penguins.json" with { type: "json" };
import { covariance, dot, mean } from "./model.ts";

/** By rows: each row a case, each column a measure. */
export type Rows = number[][];
export const column = (rows: Rows, j: number) => rows.map((row) => row[j]);
export const means = (rows: Rows) => rows[0].map((_, j) => mean(column(rows, j)));
/** What is left of each value once the mean of its column is taken away. */
export function centred(rows: Rows): Rows {
  const middle = means(rows);
  return rows.map((row) => row.map((value, j) => value - middle[j]));
}
export const tableOf = (rows: Rows) => rows[0].map((_, i) => rows[0].map((_, j) => covariance(column(rows, i), column(rows, j))));

export interface Direction {
  /** An arrow of length 1: a weight for each column. */
  weights: number[];
  /** The variance of the shadows along it. */
  held: number;
}
/** All the directions of a table of covariances, from the one that holds most: pairs of columns turned until nothing is left off the diagonal (Jacobi). */
export function directions(table: number[][]): Direction[] {
  const left = table.map((row) => [...row]), n = left.length, arrows = left.map((_, i) => left.map((_, j) => Number(i === j)));
  for (let round = 0; round < 60; round++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      off += left[p][q] ** 2;
      if (Math.abs(left[p][q]) < 1e-300) continue;
      const turn = Math.atan2(2 * left[p][q], left[p][p] - left[q][q]) / 2, c = Math.cos(turn), s = Math.sin(turn);
      const mix = (row: number[]) => ([row[p], row[q]] = [c * row[p] + s * row[q], c * row[q] - s * row[p]]);
      left.forEach(mix);
      for (let k = 0; k < n; k++) [left[p][k], left[q][k]] = [c * left[p][k] + s * left[q][k], c * left[q][k] - s * left[p][k]];
      arrows.forEach(mix);
    }
    if (off < 1e-24) break;
  }
  return left.map((row, j) => ({ held: row[j], weights: arrows.map((row) => row[j]) })).sort((a, b) => b.held - a.held);
}
/** The opposite arrow is the same direction: here the one with this weight above zero. */
export const facing = ({ weights, held }: Direction, j: number): Direction => ({ held, weights: weights.map((value) => value * Math.sign(weights[j])) });
export const total = (all: readonly Direction[]) => all.reduce((sum, { held }) => sum + held, 0);

/** The mean temperature of each month, in sixty cities. */
export const CITIES = cities.cities;
export const YEAR: Rows = CITIES.map(({ months }) => months);
export const MEAN = means(YEAR), FROM_MEAN = centred(YEAR);
const JULY = 6;
export const MONTHS = directions(tableOf(YEAR)).map((direction) => facing(direction, JULY));
/** Each city on each direction: its shadows, from the first direction on. */
export const SCORES = FROM_MEAN.map((row) => MONTHS.map(({ weights }) => dot(row, weights)));
/** The twelve months again, from the first shadows only. */
export const back = (scores: readonly number[], count = scores.length) => MEAN.map((middle, j) => middle + scores.slice(0, count).reduce((sum, score, k) => sum + score * MONTHS[k].weights[j], 0));
/** The share of the variance that the first directions hold. */
export const shareOf = (count: number) => total(MONTHS.slice(0, count)) / total(MONTHS);
/** How far, on average, the months of one city are from those rebuilt with so many directions. */
export const gapOf = (city: number, count: number) => mean(back(SCORES[city], count).map((value, j) => Math.abs(value - YEAR[city][j])));
export const GAPS = Array.from({ length: 13 }, (_, count) => mean(YEAR.map((_, city) => gapOf(city, count))));

/** January and April alone, from their means. */
export const JANUARY = 0, APRIL = 3;
export const TWO: Rows = FROM_MEAN.map((row) => [row[JANUARY], row[APRIL]]);
export const arrowAt = (degrees: number) => [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
/** On a line through the centre, turned by so much: the variance of the shadows, and the mean square of the threads. */
export function split(rows: Rows, degrees: number): { held: number; lost: number } {
  const [c, s] = arrowAt(degrees);
  return { held: mean(rows.map(([x, y]) => (x * c + y * s) ** 2)), lost: mean(rows.map(([x, y]) => (y * c - x * s) ** 2)) };
}

/** 333 penguins: length and depth of the bill, flipper (mm), mass (g). */
export const PENGUINS: Rows = penguins.bill.map((bill, i) => [bill, penguins.depth[i], penguins.flipper[i], penguins.mass[i]]);
export const MALE = [...penguins.sex].map((sex) => sex === "M");
export const spread = (values: number[]) => Math.sqrt(covariance(values, values));
/** Each column divided by its own standard deviation, from its mean: the common scale. */
export function rescaled(rows: Rows): Rows {
  const by = rows[0].map((_, j) => spread(column(rows, j)));
  return centred(rows).map((row) => row.map((value, j) => value / by[j]));
}
export const WRITTEN = { grams: PENGUINS, kilos: PENGUINS.map(([bill, depth, flipper, mass]) => [bill, depth, flipper, mass / 1000]), common: rescaled(PENGUINS) };
/** Depth of the bill and mass, on the common scale. */
export const PAIR: Rows = WRITTEN.common.map(([, depth, , mass]) => [depth, mass]);
/** With one cut on the shadows, the place with fewest penguins on the wrong side: males above it or males below. */
export function bestCut(shadows: readonly number[], male: readonly boolean[]): { at: number; wrong: number; above: boolean } {
  const order = shadows.map((_, i) => i).sort((i, j) => shadows[i] - shadows[j]), males = male.filter(Boolean).length;
  let under = 0, best = { at: -Infinity, wrong: male.length - males, above: true };
  const note = (wrong: number, at: number, above: boolean) => wrong < best.wrong && (best = { at, wrong, above });
  note(males, -Infinity, false);
  order.forEach((i, k) => {
    under += Number(male[i]);
    const here = shadows[i], next = k + 1 < order.length ? shadows[order[k + 1]] : Infinity;
    if (next === here) return;
    const wrong = under + (male.length - k - 1 - (males - under)), at = next === Infinity ? Infinity : (here + next) / 2;
    note(wrong, at, true);
    note(male.length - wrong, at, false);
  });
  return best;
}
export const shadowsAt = (rows: Rows, degrees: number) => rows.map((row) => dot(row, arrowAt(degrees)));
