// The rivals of the lesson, whole: k-means on all the points, mini-batch k-means, e-means, k-means on a sample. Each is a
// generator that stops after every move of the centres and says how many points it has read: a point read is a point
// measured against every centre. Pure.
import { eMeans, miniBatch, nearest, type Point, squared } from "./model.ts";

/** The course's draw: the same seed, the same numbers. From 0 to 1, 1 left out. */
export function draws(seed: number): () => number {
  let ticket = (seed * 48271) % 2147483647;
  return () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
}
export interface Stop {
  centres: Point[];
  read: number;
}
const copy = (centres: readonly Point[]) => centres.map((c) => [...c]);

/** The places 0…n − 1 in a new order. */
export function shuffled(n: number, random: () => number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
/** Some of the points, all different. */
export function sampleOf(points: readonly Point[], size: number, random: () => number): Point[] {
  const taken = new Map<number, number>(), out: Point[] = [];
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(random() * (points.length - i));
    out.push(points[taken.get(j) ?? j]);
    taken.set(j, taken.get(i) ?? i);
  }
  return out;
}
export const atRandom = (points: readonly Point[], k: number, random: () => number) => copy(sampleOf(points, k, random));
/** k-means++: each new centre measured against every point, so as much work as one round. With more tries for each centre (the
 *  greedy k-means++ of scikit-learn: 2 + ln k), it keeps the one that lowers the total most, and works as many rounds. */
export function plusPlus(points: readonly Point[], k: number, random: () => number, tries = 1): Point[] {
  const first = points[Math.floor(random() * points.length)], chosen = [[...first]];
  let far = points.map((p) => squared(p, first)), sum = far.reduce((a, b) => a + b, 0);
  while (chosen.length < k) {
    let best: { far: number[]; sum: number; at: number } | undefined;
    for (let a = 0; a < tries; a++) {
      let left = random() * sum, at = 0;
      while (at < points.length - 1 && left >= far[at]) left -= far[at++];
      const now = points.map((p, i) => Math.min(far[i], squared(p, points[at]))), total = now.reduce((a, b) => a + b, 0);
      if (!best || total < best.sum) best = { far: now, sum: total, at };
    }
    ({ far, sum } = best!);
    chosen.push([...points[best!.at]]);
  }
  return chosen;
}
/** The sum of the squares on all the points, and how many each centre has. */
export function judge(points: readonly Point[], centres: Point[]): { total: number; sizes: number[] } {
  const sizes = centres.map(() => 0);
  let total = 0;
  for (const p of points) {
    const g = nearest(p, centres);
    sizes[g]++;
    total += squared(p, centres[g]);
  }
  return { total, sizes };
}

export function* kMeans(points: readonly Point[], start: readonly Point[]): Generator<Stop> {
  let centres = copy(start), read = 0;
  const groups = points.map(() => -1);
  for (let changed = true; changed;) {
    changed = false;
    const sums = centres.map((c) => c.map(() => 0)), n = centres.map(() => 0);
    points.forEach((p, i) => {
      const g = nearest(p, centres);
      if (g !== groups[i]) changed = true;
      groups[i] = g;
      n[g]++;
      for (let j = 0; j < p.length; j++) sums[g][j] += p[j];
    });
    centres = centres.map((old, g) => (n[g] ? sums[g].map((sum) => sum / n[g]) : old));
    yield { centres, read: (read += points.length) };
  }
}
/** A handful at a time, in a new order at every pass (or in the order of the file). Never stops by itself. */
export function* handfuls(n: number, size: number, random: (() => number) | null): Generator<number[]> {
  for (;;) {
    const order = random ? shuffled(n, random) : Array.from({ length: n }, (_, i) => i);
    for (let from = 0; from < n; from += size) yield order.slice(from, from + size);
  }
}
export function* batches(points: readonly Point[], start: readonly Point[], size: number, random: (() => number) | null): Generator<Stop> {
  const centres = copy(start), seen = centres.map(() => 0);
  let read = 0;
  for (const handful of handfuls(points.length, size, random)) {
    miniBatch(handful.map((i) => points[i]), centres, seen);
    yield { centres, read: (read += handful.length) };
  }
}

/** The paper's formulas (Table 2; full digits from the code in Faiss 1.16.1): how large a handful, how long the first step. */
export function recipe(n: number, k: number, passes: number, small = true): { size: number; step: number } {
  const size = Math.max(1, Math.min(2 ** Math.round(Math.log2((small ? 0.00439175 : 0.035134) * k ** 0.134749 * n ** 0.876473 * passes ** 0.813344)), Math.floor(n / 2)));
  return { size, step: stepFor(n, k, passes, size) };
}
export const stepFor = (n: number, k: number, passes: number, size: number) => Math.max(1e-4, Math.min(1, 0.8244 * k ** -0.4617 * size ** 0.9003 * n ** -0.4498 * passes ** -0.1057));
/** The step goes down from the first to a tenth of it, along half a wave. */
export const slowing = (first: number, t: number, steps: number) => first * (0.1 + 0.9 * (1 + Math.cos((Math.PI * t) / steps)) / 2);

export interface Parts {
  size?: number;
  step?: number;
  /** The step goes down. "mean": as 1 / the handfuls read, so nothing fades and the centres are the plain means of mini-batch k-means. */
  slow?: boolean | "mean";
  /** Centres of little use move to split a large group: by their cost, as in the second version of the paper, or by their size, as in the first. */
  revive?: "cost" | "size" | false;
  /** At the end, each centre goes to the mean of the points it took in the last pass. */
  close?: boolean;
  /** The handfuls in the order of the file. */
  inOrder?: boolean;
}
const middle = (values: number[]) => {
  const all = [...values].sort((a, b) => a - b), half = all.length >> 1;
  return all.length % 2 ? all[half] : (all[half - 1] + all[half]) / 2;
};
/** e-means, with every part of it to be left out one at a time. */
export function* fading(points: readonly Point[], start: readonly Point[], passes: number, random: () => number, { slow = true, revive = "cost", close = true, inOrder = false, ...given }: Parts = {}): Generator<Stop & { moved: number[] }> {
  const n = points.length, k = start.length, own = recipe(n, k, passes), size = given.size ?? own.size, first = given.step ?? stepFor(n, k, passes, size);
  const centres = copy(start), weight = centres.map(() => 1e-10), each = Math.ceil(n / size), steps = Math.max(1, Math.round(passes * each));
  // What it would cost to take each centre away; the long side of its group (Oja's rule), as a direction and a length.
  const cost = centres.map(() => 0), long = centres.map((c) => c.map(() => 0)), side = centres.map((c) => unit(c.map(() => random() - 0.5)));
  const sums = centres.map((c) => c.map(() => 0)), counts = centres.map(() => 0);
  let read = 0, t = 0;
  for (const places of handfuls(n, size, inOrder ? null : random)) {
    const handful = places.map((i) => points[i]), step = slow === "mean" ? 1 / (t + 1) : slow ? slowing(first, t, steps) : first, last = steps - t <= each;
    if (revive) follow(handful, centres, step, cost, long, side);
    if (last) for (const p of handful) {
      const g = nearest(p, centres);
      counts[g]++;
      for (let j = 0; j < p.length; j++) sums[g][j] += p[j];
    }
    eMeans(handful, centres, weight, step);
    t++;
    const moved = revive && t % 5 === 0 ? reviveIn(revive) : [];
    if (t === steps && close) for (let g = 0; g < k; g++) if (counts[g]) centres[g] = sums[g].map((sum) => sum / counts[g]);
    yield { centres, read: (read += handful.length), moved };
    if (t === steps) return;
  }
  function reviveIn(rule: "cost" | "size"): number[] {
    const length = long.map((u) => Math.hypot(...u)), mean = weight.reduce((a, b) => a + b, 0) / k, usual = middle(cost);
    const poor = centres.flatMap((_, g) => (rule === "size" ? weight[g] < 0.1 * mean : cost[g] <= 0 || cost[g] < 0.3 * usual) ? [g] : []).sort((a, b) => cost[a] - cost[b]);
    const rich = centres.flatMap((_, g) => (weight[g] > 0 && !poor.includes(g) ? [g] : [])).sort((a, b) => length[b] - length[a]), out: number[] = [];
    for (let i = 0; i < Math.min(poor.length, rich.length); i++) {
      const from = rich[i], to = poor[i];
      if (rule === "cost" && cost[to] > 0 && (2 / Math.PI) * length[from] <= cost[to]) break;
      const apart = Math.sqrt((2 * length[from]) / (Math.PI * weight[from]));
      centres[to] = centres[from].map((value, j) => value + apart * side[from][j]);
      centres[from] = centres[from].map((value, j) => value - apart * side[from][j]);
      weight[to] = weight[from] /= 2;
      cost[to] = cost[from] /= 2;
      long[from] = long[from].map((value) => value / 2);
      long[to] = [...long[from]];
      side[to] = [...side[from]];
      // (What they took before the split is not theirs any more.)
      for (const g of [to, from]) {
        counts[g] = 0;
        sums[g].fill(0);
      }
      out.push(to);
    }
    return out;
  }
}
function unit(v: number[]): number[] {
  const length = Math.hypot(...v);
  return length ? v.map((value) => value / length) : v.map((_, j) => (j ? 0 : 1));
}
/** For the revival: the handful measured against its nearest centre and the second nearest, before the centres move. */
function follow(handful: readonly Point[], centres: readonly Point[], step: number, cost: number[], long: Point[], side: Point[]): void {
  const more = centres.map(() => 0), along = centres.map((c) => c.map(() => 0));
  for (const p of handful) {
    let a = -1, one = Infinity, two = Infinity;
    centres.forEach((c, g) => {
      const far = squared(p, c);
      if (far < one) [two, one, a] = [one, far, g];
      else if (far < two) two = far;
    });
    more[a] += two - one;
    const y = p.map((value, j) => value - centres[a][j]), share = y.reduce((sum, value, j) => sum + value * side[a][j], 0);
    y.forEach((value, j) => (along[a][j] += share * value));
  }
  centres.forEach((_, g) => {
    cost[g] = (1 - step) * cost[g] + step * more[g];
    long[g] = long[g].map((value, j) => (1 - step) * value + step * along[g][j]);
    if (long[g].some(Boolean)) side[g] = unit(long[g]);
  });
}
