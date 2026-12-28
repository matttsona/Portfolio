// The three hundred digits of the lesson, the groups and the noise its demos draw, and what is counted on a map.
// Pure (tests/unit/lesson-mappe-di-dati.test.ts).
import { draws } from "../../../../scripts/learn/kit/genetic.ts";
import digits from "./data/digits.json" with { type: "json" };
import { squared } from "./model.ts";

/** By rows: each row a case, each column a measure. */
export type Rows = number[][];
/** Which digit each one is, and its 64 squares, from 0 (white) to 16. */
export const DIGIT = [...digits.digit].map(Number);
export const DIGITS: Rows = digits.pixels.map((line) => [...line].map((value) => parseInt(value, 17)));

/** Numbers on a bell 1 wide, drawn with a seed. */
export function bell(seed: number): () => number {
  const random = draws(seed);
  return () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}
const COLUMNS = 50;
/** So many points around a centre `far` along the first column, spread `wide` in every column. */
export const group = (n: number, far: number, wide: number, next: () => number): Rows => Array.from({ length: n }, () => Array.from({ length: COLUMNS }, (_, k) => (k ? 0 : far) + wide * next()));

/** The first two directions of the PCA (multiply by the table of the covariances until the arrow no longer turns, take it away, again), and the shadows on them. */
export function shadows(rows: Rows): [number, number][] {
  const n = rows.length, d = rows[0].length, middle = rows[0].map((_, k) => rows.reduce((sum, row) => sum + row[k], 0) / n), left = rows.map((row) => row.map((value, k) => value - middle[k]));
  const table = middle.map((_, a) => middle.map((_, b) => left.reduce((sum, row) => sum + row[a] * row[b], 0) / n));
  const arrows = [0, 1].map(() => {
    let arrow = middle.map((_, k) => 1 + k / d), turned = 1, long = 0;
    for (let round = 0; round < 20000 && turned > 1e-12; round++) {
      const moved = table.map((row) => row.reduce((sum, value, k) => sum + value * arrow[k], 0));
      long = Math.hypot(...moved);
      turned = moved.reduce((sum, value, k) => sum + (value / long - arrow[k]) ** 2, 0);
      arrow = moved.map((value) => value / long);
    }
    table.forEach((row, a) => row.forEach((_, b) => (row[b] -= long * arrow[a] * arrow[b])));
    return arrow;
  });
  return left.map((row) => arrows.map((arrow) => row.reduce((sum, value, k) => sum + value * arrow[k], 0)) as [number, number]);
}
/** The PCA as a start: its shadows, shrunk until the first direction is 0.0001 wide. */
export function fromPca(rows: Rows): Float64Array {
  const both = shadows(rows), wide = Math.sqrt(both.reduce((sum, [x]) => sum + x * x, 0) / both.length);
  return Float64Array.from(both.flat(), (value) => (value / wide) * 1e-4);
}

export const placesOf = (map: ArrayLike<number>): [number, number][] => Array.from({ length: map.length / 2 }, (_, i) => [map[2 * i], map[2 * i + 1]]);
/** The `k` nearest of each point, itself left out. */
export function nearest(rows: readonly number[][], k: number): number[][] {
  return rows.map((row, i) => rows.map((other, j) => ({ j, far: squared(row, other) })).filter(({ j }) => j !== i).sort((p, q) => p.far - q.far).slice(0, k).map(({ j }) => j));
}
/** The share of the `k` nearest up there that are among the `k` nearest on the map too. */
export function kept(above: number[][], map: readonly number[][]): number {
  const k = above[0].length, below = nearest(map as number[][], k);
  return above.reduce((sum, list, i) => sum + list.filter((j) => below[i].includes(j)).length, 0) / (above.length * k);
}
/** Mean distance of the points of a group from their centre. */
export function widthOf(points: readonly (readonly number[])[]): number {
  const middle = points[0].map((_, k) => points.reduce((sum, point) => sum + point[k], 0) / points.length);
  return points.reduce((sum, point) => sum + Math.hypot(...point.map((value, k) => value - middle[k])), 0) / points.length;
}
export function between(p: readonly (readonly number[])[], q: readonly (readonly number[])[]): number {
  const [a, b] = [p, q].map((points) => points[0].map((_, k) => points.reduce((sum, point) => sum + point[k], 0) / points.length));
  return Math.hypot(...a.map((value, k) => value - b[k]));
}
/** How well the distances on the map go along with those up there, over all the pairs: from −1 to 1. */
export function agreement(rows: readonly number[][], map: readonly number[][]): number {
  const up: number[] = [], down: number[] = [];
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    up.push(Math.sqrt(squared(rows[i], rows[j])));
    down.push(Math.sqrt(squared(map[i], map[j])));
  }
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length, mu = mean(up), md = mean(down);
  let both = 0, su = 0, sd = 0;
  up.forEach((u, k) => {
    both += (u - mu) * (down[k] - md);
    su += (u - mu) ** 2;
    sd += (down[k] - md) ** 2;
  });
  return both / Math.sqrt(su * sd);
}

/** Three groups of fifty points in fifty columns: the first at the centre, the second 40 away and `wide` times as wide, the third on the other side, `far` times as far. */
export const FIFTY = 50;
export function three(wide: number, far: number, seed = 1): Rows {
  const next = bell(seed);
  return [...group(FIFTY, 0, 1, next), ...group(FIFTY, 40, wide, next), ...group(FIFTY, -40 * far, 1, next)];
}
export const partsOf = <T>(all: readonly T[]) => [0, 1, 2].map((k) => all.slice(k * FIFTY, (k + 1) * FIFTY));
/** How many times wider the second group is than the first, and how many times farther the third. */
export function shapeOf(points: readonly (readonly number[])[]): { wide: number; far: number } {
  const [a, b, c] = partsOf(points);
  return { wide: widthOf(b) / widthOf(a), far: between(a, c) / between(a, b) };
}
/** Three hundred points of one bell in fifty columns: no groups at all. */
export const NOISE: Rows = group(300, 0, 1, bell(7));

/** Four points on a sheet, and the six distances between them. */
export const PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const;
export const sixOf = (points: readonly (readonly number[])[]) => PAIRS.map(([i, j]) => Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]));

/** Where the six points of the code start on the map: put down by hand, the two threes mixed. */
export const SCATTERED: [number, number][] = [[-1, 1], [1, -0.6], [0.4, 1.2], [0.9, 0.8], [-1.1, -0.2], [-0.2, -1.2]];
export const RATE = 1, STEPS = 40;
