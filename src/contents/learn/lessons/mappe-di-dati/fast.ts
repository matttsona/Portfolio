// The same descent as in model.ts for hundreds of points, on flat lists of numbers and each pair once, with the two helps
// of the libraries: at the start the likenesses count twelve times, and every number of the map keeps a pace of its own.
// The settings are those of scikit-learn 1.10 (counts-mappe.py compares the two). Pure.
import { squared } from "./model.ts";
import { draws } from "../../../../scripts/learn/kit/genetic.ts";

/** Which pairs count as near on the map: a long tail (t-SNE), or a bell (the method before it). */
export type Tail = "long" | "bell";
export interface Frame {
  iteration: number;
  /** x and y of each point, one after the other. */
  map: Float64Array;
  /** The divergence, in bits. */
  bits: number;
}
export const ROUNDS = 500, EARLY = 250, LOUDER = 12;

/** The width of the bell that listens to so many others: as widthFor, with the entropy worked out along with the heights. */
export function widthFast(far: Float64Array, perplexity: number): number {
  const nearest = far.reduce((least, d) => Math.min(least, d), Infinity), wanted = Math.log(perplexity);
  // (1 / 2w²: the larger, the fewer it listens to.)
  let low = 0, high = Infinity, sharp = 1;
  for (let i = 0; i < 100; i++) {
    let total = 0, spent = 0;
    for (const d of far) {
      const height = Math.exp((nearest - d) * sharp);
      total += height;
      spent += height * (d - nearest);
    }
    const nats = Math.log(total) + (sharp * spent) / total;
    if (Math.abs(nats - wanted) < 1e-9) break;
    if (nats > wanted) low = sharp;
    else high = sharp;
    sharp = high === Infinity ? sharp * 2 : (low + high) / 2;
  }
  return Math.sqrt(1 / (2 * sharp));
}
/** The weight of each pair, i < j, in a single line: (0,1), (0,2) … (1,2) … Halved, as each stands for both ways: together they make 1/2. */
export function weights(rows: readonly (readonly number[])[], perplexity: number): Float64Array {
  const n = rows.length, shares = new Float64Array(n * n), pairs = new Float64Array((n * (n - 1)) / 2), far = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) far[i * n + j] = far[j * n + i] = squared(rows[i] as number[], rows[j] as number[]);
  for (let i = 0; i < n; i++) {
    const others = Float64Array.from({ length: n - 1 }, (_, k) => far[i * n + (k < i ? k : k + 1)]), sharp = 1 / (2 * widthFast(others, perplexity) ** 2), nearest = others.reduce((least, d) => Math.min(least, d), Infinity);
    let total = 0;
    for (let j = 0; j < n; j++) if (j !== i) total += shares[i * n + j] = Math.exp((nearest - far[i * n + j]) * sharp);
    for (let j = 0; j < n; j++) shares[i * n + j] /= total;
  }
  for (let i = 0, k = 0; i < n; i++) for (let j = i + 1; j < n; j++, k++) pairs[k] = (shares[i * n + j] + shares[j * n + i]) / (2 * n);
  return pairs;
}

/** A start drawn at random: every point near the centre, on a bell 0.0001 wide. */
export function scattered(n: number, seed: number): Float64Array {
  const random = draws(seed), map = new Float64Array(2 * n);
  for (let k = 0; k < 2 * n; k++) map[k] = 1e-4 * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  return map;
}

/** The slope of the divergence for every number of the map. `louder`: how many times the likenesses count. */
export function slope(pairs: Float64Array, map: Float64Array, tail: Tail, louder: number, into: Float64Array, near = new Float64Array(pairs.length)): void {
  const size = map.length, long = tail === "long";
  let half = 0;
  for (let a = 0, k = 0; a < size; a += 2) for (let b = a + 2; b < size; b += 2, k++) {
    const dx = map[a] - map[b], dy = map[a + 1] - map[b + 1], d = dx * dx + dy * dy;
    half += near[k] = long ? 1 / (1 + d) : Math.exp(-d);
  }
  const share = 0.5 / half;
  into.fill(0);
  for (let a = 0, k = 0; a < size; a += 2) {
    let x = 0, y = 0;
    for (let b = a + 2; b < size; b += 2, k++) {
      const strength = 4 * (louder * pairs[k] - near[k] * share) * (long ? near[k] : 1), sx = strength * (map[a] - map[b]), sy = strength * (map[a + 1] - map[b + 1]);
      x += sx;
      y += sy;
      into[b] -= sx;
      into[b + 1] -= sy;
    }
    into[a] += x;
    into[a + 1] += y;
  }
}
/** The divergence between the likenesses and the map, in bits. */
export function gap(pairs: Float64Array, map: Float64Array, tail: Tail): number {
  const size = map.length, far = new Float64Array(pairs.length);
  let half = 0, bits = 0;
  for (let a = 0, k = 0; a < size; a += 2) for (let b = a + 2; b < size; b += 2, k++) {
    const d = (map[a] - map[b]) ** 2 + (map[a + 1] - map[b + 1]) ** 2;
    // (The logarithm at once: a bell this far away would be a zero.)
    far[k] = tail === "long" ? -Math.log2(1 + d) : -d * Math.LOG2E;
    half += 2 ** far[k];
  }
  const all = Math.log2(2 * half);
  for (let k = 0; k < pairs.length; k++) if (pairs[k] > 0) bits += 2 * pairs[k] * (Math.log2(pairs[k]) - far[k] + all);
  return bits;
}

/** The descent, one frame every `every` rounds, the start included. */
export function* follow(pairs: Float64Array, start: Float64Array, { tail = "long", rounds = ROUNDS, every = 20, rate = 50 }: { tail?: Tail; rounds?: number; every?: number; rate?: number } = {}): Generator<Frame> {
  const map = Float64Array.from(start), size = map.length, move = new Float64Array(size), pace = new Float64Array(size).fill(1), up = new Float64Array(size), near = new Float64Array(pairs.length);
  for (let round = 0; ; round++) {
    if (round % every === 0) yield { iteration: round, map: Float64Array.from(map), bits: gap(pairs, map, tail) };
    if (round === rounds) return;
    slope(pairs, map, tail, round < EARLY ? LOUDER : 1, up, near);
    if (round === EARLY) {
      move.fill(0);
      pace.fill(1);
    }
    for (let k = 0; k < size; k++) {
      // Still going the same way: a longer pace. Turned back: a shorter one.
      pace[k] = Math.max(0.01, up[k] * move[k] < 0 ? pace[k] + 0.2 : pace[k] * 0.8);
      move[k] = (round < EARLY ? 0.5 : 0.8) * move[k] - rate * pace[k] * up[k];
      map[k] += move[k];
    }
  }
}
