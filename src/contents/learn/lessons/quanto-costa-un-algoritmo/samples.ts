// What the demos show around the algorithms: the covered cards, the laws and their times, the ceilings of the
// definition, the penguins to put in order, the bytes, the ticks of a computer's numbers, four programs timed. Pure
// (tests/unit/lesson-quanto-costa-un-algoritmo.test.ts).
import data from "./data/penguins.json" with { type: "json" };
import { insertionSort, mergeSort } from "./model.ts";

/** Draws that can be made again: the same seed gives the same numbers. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- The covered cards ----

export const CARDS = 100;
/**
 * The cards of a game, each higher than the one before, and the number to find. They crowd at one end, so that the
 * number does not tell the place.
 */
export function deal(game: number): { cards: number[]; wanted: number } {
  const next = random(game), low = next() < 0.5, gaps: number[] = [];
  for (let i = 0; i < CARDS; i++) gaps.push(next() * ((low ? i + 1 : CARDS - i) / CARDS) ** 3);
  const all = gaps.reduce((a, b) => a + b, 0);
  let sum = 0;
  const cards = gaps.map((gap, i) => i + 1 + Math.floor((899 * (sum += gap)) / all));
  // (Not one of the first or the last few: those would be found by trying the ends.)
  return { cards, wanted: cards[5 + Math.floor(next() * (CARDS - 10))] };
}
/** The first and the last card that may hide the number, once some have been turned. */
export function stillIn(cards: readonly number[], wanted: number, turned: readonly number[]): { first: number; last: number } {
  let first = 0, last = cards.length - 1;
  for (const i of turned) {
    if (cards[i] === wanted) return { first: i, last: i };
    if (cards[i] < wanted) first = Math.max(first, i + 1);
    else last = Math.min(last, i - 1);
  }
  return { first, last };
}
/** Looks that are always enough for n cards: every look leaves half of them at most. */
export const looks = (n: number) => Math.floor(Math.log2(n)) + 1;

// ---- How a cost grows ----

export type Law = "one" | "log" | "n" | "nlog" | "n2" | "2n";
/** How many operations, as a power of ten: 2ⁿ soon has more digits than a number of the computer can hold. */
export const POWERS: Record<Law, (n: number) => number> = {
  one: () => 0,
  log: (n) => Math.log10(Math.log2(n)),
  n: (n) => Math.log10(n),
  nlog: (n) => Math.log10(n * Math.log2(n)),
  n2: (n) => 2 * Math.log10(n),
  "2n": (n) => n * Math.log10(2),
};
/** The notches of the knob. */
export const SIZES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 1000, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9];
/** Operations a second, as a power of ten. */
export const SPEEDS = { now: 9, fast: 12 };

const YEAR = 365.25 * 86400;
const UNITS = { ns: 1e-9, us: 1e-6, ms: 1e-3, s: 1, min: 60, h: 3600, d: 86400, y: YEAR, ky: 1e3 * YEAR, my: 1e6 * YEAR, gy: 1e9 * YEAR };
export type Unit = keyof typeof UNITS;
/** A time (seconds, as a power of ten) in the unit one would say it in; past a thousand billion years, only how many digits the years have. */
export function inWords(power: number): { value: number; unit: Unit } | { digits: number } {
  const years = power - Math.log10(YEAR);
  if (years >= 12) return { digits: Math.floor(years) + 1 };
  const seconds = 10 ** power, unit = (Object.keys(UNITS) as Unit[]).findLast((name) => seconds >= UNITS[name] * (1 - 1e-9)) ?? "ns";
  return { value: seconds / UNITS[unit], unit };
}

// ---- The definition ----

/** The cost counted in the text. */
export const cost = (n: number) => 3 * n * n + 20 * n + 100;
export const CEILINGS = { n: (n: number) => n, n2: (n: number) => n * n, n3: (n: number) => n ** 3 };
export type Ceiling = keyof typeof CEILINGS;
/** (With the c of the demo every crossing falls well before.) */
const FAR = 2000;
/** From which n on c × law is never under the cost; null if it ends up under it. */
export function holdsFrom(law: Ceiling, c: number): number | null {
  let from = FAR + 1;
  while (from > 1 && c * CEILINGS[law](from - 1) >= cost(from - 1)) from--;
  return from > FAR ? null : from;
}
/** The last n at which c × law is not under the cost; 0 if it always is. */
export function holdsUntil(law: Ceiling, c: number): number {
  let until = FAR;
  while (until > 0 && c * CEILINGS[law](until) < cost(until)) until--;
  return until;
}

// ---- Putting in order ----

export const MASSES: readonly number[] = data.masses;
export type Order = "file" | "up" | "down";
export function arranged(list: readonly number[], order: Order): number[] {
  const up = [...list].sort((a, b) => a - b);
  return order === "file" ? [...list] : order === "up" ? up : up.reverse();
}
export const comparisons = (steps: Iterable<unknown>) => {
  let count = 0;
  for (const _ of steps) count++;
  return count;
};
/**
 * One of the two at work: its row, the two places it is comparing (none at the end), how many places from the left it
 * has already been through, where its groups end, the comparisons so far.
 */
export interface Runner {
  row: number[];
  now: number[];
  done: number;
  ends: number[];
  count: number;
}
type Merge = ReturnType<typeof mergeSort> extends Generator<infer S> ? S : never;
/** The row as it stands in the middle of a join: what is done, what is joined so far, what is left of the two, the rest. */
function lineUp({ groups, longer, joined, g, i, j }: Merge): Omit<Runner, "count"> {
  const a = groups[g].slice(i), b = groups[g + 1].slice(j), after = groups.slice(g + 2);
  const start = longer.flat().length + joined.length, ends: number[] = [];
  let end = 0;
  for (const { length } of [...longer, { length: joined.length + a.length + b.length }, ...after]) ends.push((end += length));
  return { row: [...longer.flat(), ...joined, ...a, ...b, ...after.flat()], now: [start, start + a.length], done: start, ends };
}
/** Both on the same list, a comparison each at every step; who has finished waits. */
export function* race(list: number[]): Generator<{ insertion: Runner; merging: Runner }> {
  const one = insertionSort(list), two = mergeSort(list), done = arranged(list, "up");
  let a = one.next(), b = two.next(), insertion: Runner, merging: Runner, count = 0;
  const over = (count: number): Runner => ({ row: done, now: [], done: done.length, ends: [], count });
  insertion = merging = over(0);
  while (!a.done || !b.done) {
    count++;
    insertion = a.done ? over(insertion.count) : { row: [...a.value.row], now: [a.value.j - 1, a.value.j], done: a.value.i + 1, ends: [], count };
    merging = b.done ? over(merging.count) : { ...lineUp(b.value), count };
    yield { insertion, merging };
    if (!a.done) a = one.next();
    if (!b.done) b = two.next();
  }
  yield { insertion: over(insertion.count), merging: over(merging.count) };
}

// ---- Memory ----

export const LAPTOP = 16e9;
export const COLUMNS = 10;
/** The distances between n points: every one with every one, or each pair once. */
export const distances = (n: number, pairs: string) => (pairs === "all" ? n * n : (n * (n - 1)) / 2);

// ---- The numbers of a computer ----

/** Binary digits kept by each format, by how many bits it takes. */
export const DIGITS = { "16": 11, "32": 24, "64": 53 };
export type Format = keyof typeof DIGITS;
/** A number as the computer has it: whole × 2^scale. */
export interface Kept {
  whole: bigint;
  scale: number;
}
/** The nearest to top/bottom (under 2) with so many binary digits; halfway between two, the even one. */
export function keep(top: bigint, bottom: bigint, digits: number): Kept {
  let scale = 1 - digits;
  while (top << BigInt(-scale) < bottom << BigInt(digits - 1)) scale--;
  const all = top << BigInt(-scale), whole = all / bottom, rest = 2n * (all % bottom);
  return { whole: rest > bottom || (rest === bottom && whole % 2n === 1n) ? whole + 1n : whole, scale };
}
export const plain = ({ whole, scale }: Kept) => Number(whole) * 2 ** scale;
/** The sum of two tenths as the format does it, and where it falls on the ruler: in ticks from the number that stands for the right result. */
export function addTenths(a: number, b: number, format: Format): { parts: [Kept, Kept]; sum: Kept; right: Kept; exact: number; off: number } {
  const digits = DIGITS[format], tenths = (n: number) => keep(BigInt(n), 10n, digits);
  const [x, y] = [tenths(a), tenths(b)], fine = Math.min(x.scale, y.scale);
  const sum = keep((x.whole << BigInt(x.scale - fine)) + (y.whole << BigInt(y.scale - fine)), 1n << BigInt(-fine), digits);
  const right = tenths(a + b), finest = Math.min(sum.scale, right.scale), at = ({ whole, scale }: Kept) => whole << BigInt(scale - finest);
  return {
    parts: [x, y], sum, right,
    exact: Number((BigInt(a + b) << BigInt(-right.scale)) - 10n * right.whole) / 10,
    off: Number(at(sum) - at(right)) * 2 ** (finest - right.scale),
  };
}

// ---- Four programs timed ----

/**
 * The best time of hundreds of tries for each size, taken in turn: 24 December 2026, Intel i7-13620H, Python 3.13.8,
 * SciPy 1.18.1, random numbers. A is max(list), B is pdist (all the distances between points in ten dimensions), C is
 * bisect_left in a list in order, D is sorted(list).
 */
export const PROGRAMS = {
  A: { law: "n", from: 10_000, unit: "ms", times: [0.0529, 0.106, 0.221, 0.429, 0.859] },
  B: { law: "n2", from: 1000, unit: "ms", times: [2.38, 9.33, 38, 166, 689] },
  C: { law: "log", from: 1000, unit: "ns", times: [104, 117, 140, 157, 202] },
  D: { law: "nlog", from: 10_000, unit: "ms", times: [0.82, 1.76, 3.8, 8.35, 17.9] },
} as const satisfies Record<string, { law: Law; from: number; unit: string; times: readonly number[] }>;
/**
 * The search of C again, among a thousand numbers and among 2²⁰: read from a list, or worked out one by one when
 * needed (a range), with nothing to read. Nanoseconds, same day and same computer.
 */
export const READING = { from: 1000, to: 2 ** 20, list: [120, 1058], none: [513, 1035] };
export type Program = keyof typeof PROGRAMS;
/** How much longer a law says it takes, going from one n to another. */
export const growth = (law: Law, from: number, to: number) => 10 ** (POWERS[law](to) - POWERS[law](from));
