// The race of the lesson: who takes part, where each one starts and what the start costs. Pure.
import type { Point } from "./model.ts";
import { atRandom, batches, draws, fading, type Parts, plusPlus, sampleOf, type Stop } from "./runs.ts";

/** A handful for mini-batch k-means: of 16, 64, 256 and 1024, the one with the lowest totals on our data (tests/unit/counts-k-means-tanti-dati.ts). */
export const HANDFUL = 64;
/** Points of the sample for each centre, to start mini-batch k-means with k-means++ on a few points. (scikit-learn takes more: `richStart`.) */
export const SOME = 30;

/** Every rival has its own draw, and the same draw always gives the same numbers. */
export const seedOf = { random: 1000, plus: 2000, sample: 3000, sampled: 4000, handfuls: 5000, few: 6000, fewStart: 7000, better: 8000 };
export const randomStart = (points: readonly Point[], k: number, draw: number) => atRandom(points, k, draws(draw + seedOf.random));
export const plusStart = (points: readonly Point[], k: number, draw: number) => plusPlus(points, k, draws(draw + seedOf.plus));
/** k-means++ on a sample; what it costs is `cost` points read. */
export function sampledStart(points: readonly Point[], k: number, draw: number): { centres: Point[]; cost: number } {
  const some = sampleOf(points, SOME * k, draws(draw + seedOf.sample));
  return { centres: plusPlus(some, k, draws(draw + seedOf.sampled)), cost: some.length };
}
/** The start scikit-learn gives its own mini-batch k-means: k-means++ on 3072 points, with 2 + ln k tries for each centre. */
export function richStart(points: readonly Point[], k: number, draw: number): { centres: Point[]; cost: number } {
  const some = sampleOf(points, 3072, draws(draw + seedOf.sample)), tries = 2 + Math.floor(Math.log(k));
  return { centres: plusPlus(some, k, draws(draw + seedOf.sampled), tries), cost: tries * some.length };
}
export const miniBatches = (points: readonly Point[], start: readonly Point[], draw: number, size = HANDFUL) => batches(points, start, size, draws(draw + seedOf.handfuls));
export const eMeansFor = (points: readonly Point[], start: readonly Point[], draw: number, passes: number, parts: Parts = {}) => fading(points, start, passes, draws(draw + seedOf.handfuls), parts);

/** Where it is after so many points read, all its work counted; `cost`: what the start took. Undefined: it has not moved yet. */
export function upTo(run: Iterable<Stop>, most = Infinity, cost = 0): { centres: Point[]; read: number } | undefined {
  let last: { centres: Point[]; read: number } | undefined;
  for (const { centres, read } of run) {
    if (read + cost > most + 1e-6) break;
    last = { centres: centres.map((c) => [...c]), read: read + cost };
  }
  return last;
}
