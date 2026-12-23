// Where the centres start: drawn at random, or with k-means++; and several starts, keeping the best. How well a division
// holds together: the silhouette. Pure.
import { nearest, settle, squared, type Division, type Point } from "./model.ts";

/** The course's draw: the same seed, the same numbers. From 0 to 1, 1 left out. */
export function draws(seed: number): () => number {
  let ticket = (seed * 48271) % 2147483647;
  return () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
}
/** k of the points, all different. */
export function atRandom(points: Point[], k: number, random: () => number): Point[] {
  const chosen: Point[] = [], free = [...points];
  while (chosen.length < k) chosen.push(...free.splice(Math.floor(random() * free.length), 1));
  return chosen;
}
/** The first at random; each of the others with a chance that grows with its squared distance from the nearest centre. */
export function plusPlus(points: Point[], k: number, random: () => number): Point[] {
  const chosen = [points[Math.floor(random() * points.length)]];
  while (chosen.length < k) {
    const weights = points.map((p) => squared(p, chosen[nearest(p, chosen)]));
    let left = random() * weights.reduce((sum, w) => sum + w, 0), i = 0;
    while (i < points.length - 1 && left >= weights[i]) left -= weights[i++];
    chosen.push(points[i]);
  }
  return chosen;
}
export const METHODS = { random: atRandom, plus: plusPlus };
/** One run from the start of this seed. */
export const runFrom = (points: Point[], k: number, seed: number, method: keyof typeof METHODS = "plus") => settle(points, METHODS[method](points, k, draws(seed)));
/** The best of several starts: seeds 1, 2, 3… */
export function bestOf(points: Point[], k: number, starts: number, method: keyof typeof METHODS = "plus") {
  let best = runFrom(points, k, 1, method);
  for (let seed = 2; seed <= starts; seed++) {
    const next = runFrom(points, k, seed, method);
    if (next.total < best.total) best = next;
  }
  return best;
}

/** The silhouette of each point: (b − a) / the larger of the two. a: mean distance from its own; b: from the nearest other group. */
export function silhouettes(points: Point[], { groups }: Pick<Division, "groups">): number[] {
  const k = Math.max(...groups) + 1, sizes = Array.from({ length: k }, (_, g) => groups.filter((other) => other === g).length);
  return points.map((p, i) => {
    const sums = new Array<number>(k).fill(0);
    points.forEach((q, j) => (sums[groups[j]] += Math.sqrt(squared(p, q))));
    const own = groups[i];
    if (sizes[own] < 2) return 0;
    const a = sums[own] / (sizes[own] - 1), b = Math.min(...sums.map((sum, g) => (g === own || !sizes[g] ? Infinity : sum / sizes[g])));
    return b === Infinity ? 0 : (b - a) / Math.max(a, b);
  });
}
export function silhouette(points: Point[], division: Pick<Division, "groups">): number {
  return silhouettes(points, division).reduce((sum, s) => sum + s, 0) / points.length;
}

/** Points with no groups at all: spread evenly at random over a square, from a fixed seed. */
export function scattered(n: number, seed: number): Point[] {
  const random = draws(seed);
  return Array.from({ length: n }, () => ({ x: random() * 10, y: random() * 10 }));
}
