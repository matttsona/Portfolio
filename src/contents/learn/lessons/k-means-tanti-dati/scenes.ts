// What the demos go through, step by step or choice by choice, on the lesson's own functions. Pure.
import { miniBatch, move, nearest, type Point, squared } from "./model.ts";
import { eMeansFor, HANDFUL, miniBatches, plusStart, randomStart, sampledStart, seedOf, upTo } from "./rivals.ts";
import { batches, draws, handfuls, judge, kMeans, type Stop } from "./runs.ts";
import { type City, city, COLOURS, DELIVERIES, QUARTERS, sorted } from "./samples.ts";

/** By hand: five deliveries on a road, km. */
export const ROAD = [4, 8, 3, 9, 1];
/** Where the depot is after so many deliveries, moved by 1 / how many every time. */
export function depotAfter(seen: number): number {
  const depot = [0];
  for (let i = 0; i < seen; i++) move(depot, [ROAD[i]], 1 / (i + 1));
  return depot[0];
}
export const meanOf = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
/** The depot as delivery `seen` finds it, after going one `share`-th of the way to it. */
export const movedBy = (seen: number, share: number) => depotAfter(seen - 1) + (ROAD[seen - 1] - depotAfter(seen - 1)) / share;

/** The city of the drawings. */
const known = new Map<number, City>();
export function cityOf(seed: number): City {
  const own = known.get(seed) ?? city(seed);
  known.clear();
  known.set(seed, own);
  return own;
}
export const TOWN = 1;

export interface Scene {
  centres: Point[];
  read: number;
  /** The points just read, by their place in the data. */
  handful: number[];
  total: number;
}
/** Where the walk stops to look, in handfuls: the first ones one at a time, then in leaps, up to one pass. */
export const LOOKS = [1, 2, 3, 4, 5, 10, 20, 40, 80, 160, 313];
/** Mini-batch k-means on the city, from depots drawn at random. */
export function* byHandfuls(draw: number): Generator<Scene> {
  const { points } = cityOf(TOWN), centres = randomStart(points, QUARTERS, draw), seen = centres.map(() => 0), look = (read: number, handful: number[]) => ({ centres: centres.map((c) => [...c]), read, handful, total: judge(points, centres).total });
  yield look(0, []);
  let read = 0, t = 0;
  for (const places of handfuls(points.length, HANDFUL, draws(draw + seedOf.handfuls))) {
    miniBatch(places.map((i) => points[i]), centres, seen);
    read += places.length;
    if (LOOKS.includes(++t)) yield look(read, places);
    if (t === LOOKS.at(-1)) return;
  }
}

// ---- One depot more here, one less there ----

/** Four small groups; two depots share the first, the last has two groups to itself. */
export const FEW: Point[] = [[1, 7], [1.6, 7.8], [2.2, 6.8], [1.2, 6], [2.8, 7.6], [2.4, 6.2], [7, 8], [7.8, 7.4], [6.6, 7.2], [7.4, 8.6], [1.4, 1.6], [2, 2.4], [2.6, 1.4], [1.8, 0.8], [8, 1.6], [7.2, 2.2], [8.6, 2.4], [7.8, 0.8]];
const BEGIN: Point[] = [[1.2, 7], [2.6, 7], [7.2, 7.8], [5, 1.6]];
const endOf = (start: readonly Point[]) => upTo(kMeans(FEW, start))!.centres;
export const STUCK = endOf(BEGIN);
export const groupsOf = (points: readonly Point[], centres: Point[]) => points.map((p) => nearest(p, centres));
/** What the total grows by if this depot goes and its points move to their second nearest. */
export function costOf(gone: number, centres: Point[] = STUCK, points: readonly Point[] = FEW): number {
  return judge(points, centres.filter((_, g) => g !== gone)).total - judge(points, centres).total;
}
/** Depot `from` goes beside depot `to`, one on each side along the longest way of its group; then k-means does one round. */
export function moved(from: number, to: number): { centres: Point[]; total: number } {
  if (from < 0 || to < 0 || from === to) return { centres: STUCK, total: judge(FEW, STUCK).total };
  const own = FEW.filter((p) => nearest(p, STUCK) === to), centre = STUCK[to];
  const far = own.reduce((a, b) => (squared(b, centre) > squared(a, centre) ? b : a)), half = far.map((value, j) => (value - centre[j]) / 2);
  const start = STUCK.map((c, g) => (g === from ? centre.map((value, j) => value + half[j]) : g === to ? centre.map((value, j) => value - half[j]) : c)), centres = upTo(kMeans(FEW, start), FEW.length)!.centres;
  return { centres, total: judge(FEW, centres).total };
}

// ---- The painting ----

export const PASSES = [0.1, 1, 3, 10];
export type Painter = "k-means" | "batch" | "e";
/** So many passes of work on the pixels, start and all; a pause after every piece of work. */
export function* painting(pixels: readonly Point[], who: Painter, passes: number, draw: number): Generator<undefined, Point[]> {
  const most = passes * pixels.length;
  let run: Iterable<Stop>, cost = 0, centres: Point[];
  if (who === "k-means") {
    centres = randomStart(pixels, COLOURS, draw);
    yield;
    // (Its start alone takes one pass; with less than that, the colours are the ones drawn at random.)
    if (passes < 1) return centres;
    centres = plusStart(pixels, COLOURS, draw);
    cost = pixels.length;
    run = kMeans(pixels, centres);
  } else if (who === "batch") {
    const some = sampledStart(pixels, COLOURS, draw);
    ({ centres, cost } = some);
    run = miniBatches(pixels, centres, draw);
  } else {
    centres = randomStart(pixels, COLOURS, draw);
    run = eMeansFor(pixels, centres, draw, passes);
  }
  for (const stop of run) {
    if (stop.read + cost > most + 1e-6) break;
    centres = stop.centres.map((c) => [...c]);
    yield;
  }
  return centres;
}

// ---- The race ----

export const RIVALS = ["k-means", "batch", "e"] as const;
export type Rival = (typeof RIVALS)[number];
export interface Look {
  rival: Rival;
  /** Passes over the data, the start counted. */
  passes: number;
  total: number;
}
/** e-means has to know its passes from the start. */
export const PLANNED = 3;
/** Where the race is looked at, in passes. */
export const MARKS = [0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 1, 1.5, 2, 3, 5, 7, 10, 15, 20, 30, 50, 100];
const LONGEST = 10;
/** One new city, the three on it; what is yielded says who is running. */
export function* racing(seed: number, add: (look: Look) => void): Generator<Rival, void> {
  yield "k-means";
  const { points } = city(seed), n = points.length, look = (rival: Rival, read: number, centres: Point[]) => add({ rival, passes: read / n, total: judge(points, centres).total });
  yield "k-means";
  const follow = function* (rival: Rival, run: Iterable<Stop>, cost: number, most: number) {
    let mark = 0, last: Stop | undefined, seen = -1;
    for (const stop of run) {
      const read = stop.read + cost;
      if (read > most * n + 1e-6) break;
      last = stop;
      if (read >= MARKS[mark] * n - 1e-6) {
        look(rival, read, stop.centres);
        seen = read;
        while (read >= MARKS[mark] * n - 1e-6) mark++;
      }
      yield rival;
    }
    if (last && last.read + cost !== seen) look(rival, last.read + cost, last.centres);
  };
  const plus = plusStart(points, QUARTERS, seed);
  look("k-means", n, plus);
  yield* follow("k-means", kMeans(points, plus), n, Infinity);
  const some = sampledStart(points, QUARTERS, seed);
  look("batch", some.cost, some.centres);
  yield* follow("batch", miniBatches(points, some.centres, seed), some.cost, LONGEST);
  yield* follow("e", eMeansFor(points, randomStart(points, QUARTERS, seed), seed, PLANNED), 0, PLANNED);
}
export const middle = (values: readonly number[]) => {
  const all = [...values].sort((a, b) => a - b), half = all.length >> 1;
  return all.length % 2 ? all[half] : (all[half - 1] + all[half]) / 2;
};

// ---- In the order of the file ----

/** The city written quarter by quarter, or mixed; one pass, seen sixteen times on the way. */
const VIEWS = 16;
let rows: { points: Point[]; order: string } | null = null;
export function rowsOf(order: string): Point[] {
  if (rows?.order !== order) rows = { order, points: order === "file" ? sorted(cityOf(TOWN)) : cityOf(TOWN).points };
  return rows.points;
}
export function* inOrder(order: string, who: string, draw = 1): Generator<Scene> {
  const points = rowsOf(order), start = randomStart(cityOf(TOWN).points, QUARTERS, draw), n = points.length;
  const run: Iterable<Stop> = who === "e" ? eMeansFor(points, start, draw, 1, { inOrder: true }) : batches(points, start, HANDFUL, null);
  yield { centres: start, read: 0, handful: [], total: judge(points, start).total };
  let view = 1, from = 0;
  for (const { centres, read } of run) {
    if (read < (view * n) / VIEWS - 1e-6) continue;
    // (The points since the last look, one in ten.)
    yield { centres: centres.map((c) => [...c]), read, handful: Array.from({ length: Math.floor((read - from) / 10) }, (_, i) => from + 10 * i), total: judge(points, centres).total };
    from = read;
    if (++view > VIEWS) return;
  }
}
export const ROUND = DELIVERIES * QUARTERS;
