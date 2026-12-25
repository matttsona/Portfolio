// The same mixture with two measures: each bell is a hill with its own centre, width and slant. And k-means, to compare.
// Pure.
export interface Point {
  x: number;
  y: number;
}
/** `xx`, `yy`: the squared spreads; `xy`: how the two measures go together. */
export interface Hill {
  weight: number;
  x: number;
  y: number;
  xx: number;
  yy: number;
  xy: number;
}
export interface Mixture {
  hills: Hill[];
  /** For each point, how much it belongs to each hill. */
  own: number[][];
  /** The sum of the logarithms over the points. */
  total: number;
  /** How many rounds it took. */
  rounds: number;
}
/** The course's draw: the same seed, the same numbers. */
function draws(seed: number): () => number {
  let ticket = (seed * 48271) % 2147483647;
  return () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
}
const squared = (p: Point, q: Point) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

/** K-means from k points drawn as k-means++ does, until nothing changes (or for so many `rounds`). */
export function kmeans(points: readonly Point[], k: number, random: () => number, rounds = 200): { groups: number[]; total: number } {
  const centres: Point[] = [points[Math.floor(random() * points.length)]];
  while (centres.length < k) {
    const far = points.map((p) => Math.min(...centres.map((c) => squared(p, c))));
    let ticket = random() * far.reduce((a, b) => a + b, 0), i = 0;
    while (i < points.length - 1 && (ticket -= far[i]) > 0) i++;
    centres.push(points[i]);
  }
  let groups: number[] = [];
  for (let round = 0; round < rounds; round++) {
    const next = points.map((p) => centres.reduce((best, c, g) => (squared(p, c) < squared(p, centres[best]) ? g : best), 0));
    if (next.every((g, i) => g === groups[i])) break;
    groups = next;
    centres.forEach((_, g) => {
      const mine = points.filter((_, i) => groups[i] === g);
      if (mine.length) centres[g] = { x: mine.reduce((s, p) => s + p.x, 0) / mine.length, y: mine.reduce((s, p) => s + p.y, 0) / mine.length };
    });
  }
  return { groups, total: points.reduce((sum, p, i) => sum + squared(p, centres[groups[i]]), 0) };
}
/** The best of `starts` runs. */
export function kmeansBest(points: readonly Point[], k: number, starts = 20): number[] {
  const random = draws(1), runs = Array.from({ length: starts }, () => kmeans(points, k, random));
  return runs.reduce((best, run) => (run.total < best.total ? run : best)).groups;
}

/** How high a hill is at a point: 0 far away. */
export function heightAt({ x, y }: Point, hill: Hill): number {
  const dx = x - hill.x, dy = y - hill.y, size = hill.xx * hill.yy - hill.xy ** 2;
  return Math.exp(-(hill.yy * dx * dx - 2 * hill.xy * dx * dy + hill.xx * dy * dy) / (2 * size)) / (2 * Math.PI * Math.sqrt(size));
}
/** How much each point belongs to each hill, and the sum of the logarithms. */
export function shares(points: readonly Point[], hills: readonly Hill[]): { own: number[][]; total: number } {
  let total = 0;
  const own = points.map((p) => {
    const parts = hills.map((hill) => hill.weight * heightAt(p, hill)), sum = parts.reduce((a, b) => a + b, 0) || 1e-300;
    total += Math.log(sum);
    return parts.map((part) => part / sum);
  });
  return { own, total };
}
/** No hill narrower than a tenth: without a floor one closes on two or three points, and climbs without end. */
const FLOOR = 0.01;
function refit(points: readonly Point[], own: readonly (readonly number[])[]): Hill[] {
  return own[0].map((_, g) => {
    const sum = (of: (p: Point) => number) => points.reduce((all, p, i) => all + own[i][g] * of(p), 0);
    const size = sum(() => 1) + 1e-12, x = sum((p) => p.x) / size, y = sum((p) => p.y) / size;
    return { weight: size / points.length, x, y, xx: sum((p) => (p.x - x) ** 2) / size + FLOOR, yy: sum((p) => (p.y - y) ** 2) / size + FLOOR, xy: sum((p) => (p.x - x) * (p.y - y)) / size };
  });
}
/** The points cut into k slices as large as each other, across a direction drawn by chance. */
function slices(points: readonly Point[], k: number, random: () => number): number[] {
  const turn = Math.PI * random(), along = points.map(({ x, y }) => x * Math.cos(turn) + y * Math.sin(turn)), groups: number[] = [];
  along.map((_, i) => i).sort((i, j) => along[i] - along[j]).forEach((i, place) => (groups[i] = Math.floor((place * k) / points.length)));
  return groups;
}
/** EM from these groups, until it hardly climbs any more. */
export function climb(points: readonly Point[], k: number, groups: readonly number[]): Mixture {
  let hills = refit(points, groups.map((g) => Array.from({ length: k }, (_, h) => Number(h === g)))), now = shares(points, hills), rounds = 0;
  while (rounds++ < 1000) {
    hills = refit(points, now.own);
    const next = shares(points, hills), gain = next.total - now.total;
    now = next;
    if (gain < 1e-6 * points.length) break;
  }
  return { hills, rounds, ...now };
}
/** The best of many starts, of three kinds in turn: the groups of k-means, slices, whoever is nearest to k points drawn. */
export function mixture(points: readonly Point[], k: number, starts = 18): Mixture {
  const random = draws(1), start = [() => kmeans(points, k, random).groups, () => slices(points, k, random), () => kmeans(points, k, random, 1).groups];
  return Array.from({ length: starts }, (_, i) => climb(points, k, start[i % 3]())).reduce((best, run) => (run.total > best.total ? run : best));
}
/** The hill each point belongs to most. */
export const groupsOf = (own: readonly (readonly number[])[]) => own.map((parts) => parts.indexOf(Math.max(...parts)));
/** Numbers to choose: a centre (2), widths and slant (3) and a weight for each hill, but the weights add up to 1. */
export const numbersOf = (k: number) => 6 * k - 1;
/** Lower is better: every number to choose has to earn its place (Schwarz, 1978). */
export const bic = (total: number, k: number, n: number) => numbersOf(k) * Math.log(n) - 2 * total;

/** The points where a hill is `widths` spreads from its centre: an ellipse. */
export function outline({ x, y, xx, yy, xy }: Hill, widths: number): Point[] {
  // (The square root of the table of spreads, one triangle of it: Cholesky.)
  const a = Math.sqrt(xx), b = xy / a, c = Math.sqrt(yy - b * b);
  return Array.from({ length: 61 }, (_, i) => {
    const u = widths * Math.cos((i * Math.PI) / 30), v = widths * Math.sin((i * Math.PI) / 30);
    return { x: x + a * u, y: y + b * u + c * v };
  });
}
