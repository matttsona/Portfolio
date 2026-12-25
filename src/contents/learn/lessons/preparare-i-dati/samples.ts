// What the demos show: six passengers, three ways of losing an age, four ways of filling it in, twelve tickets.
// Pure (tests/unit/lesson-preparare-i-dati.test.ts).
import { deviation, mean, median, quantile, SCALES, type ScaleName } from "./model.ts";
import { ALL, groupOf, known, type Passenger, random } from "./passengers.ts";

/** Six real passengers chosen by hand: all travelling alone. */
export type Six = Pick<Passenger, "class" | "woman" | "age" | "fare" | "port">;
export const SIX: Six[] = [
  { class: 1, woman: 0, age: 47, fare: 52, port: "S" },
  { class: 3, woman: 0, age: null, fare: 56.5, port: "S" },
  { class: 1, woman: 1, age: 38, fare: 80, port: null },
  { class: 3, woman: 1, age: 22, fare: 7.75, port: "Q" },
  { class: 3, woman: 1, age: null, fare: 7.75, port: "Q" },
  { class: 1, woman: 0, age: 45, fare: 26.55, port: "S" },
];
export const NAMES = "ABCDEF";
/** What goes into the distance: the full columns, the ages too, the words too, or everything once prepared. */
export type Which = "full" | "ages" | "words" | "ready";
/** The parts of a distance, squared, by column; "gap" or "word" where the calculation stops. */
export type Comparison = { parts: number[]; far: number } | { stop: "gap" | "word" };
export function compare(a: number, b: number, which: Which): Comparison {
  if (which === "words") return { stop: "word" };
  if (which === "ready") return { parts: READY[a].map((value, i) => (value - READY[b][i]) ** 2), far: Math.hypot(...READY[a].map((value, i) => value - READY[b][i])) };
  const [p, q] = [SIX[a], SIX[b]], parts = [(p.class - q.class) ** 2, (p.fare! - q.fare!) ** 2];
  if (which === "ages") {
    if (p.age === null || q.age === null) return { stop: "gap" };
    parts.push((p.age - q.age) ** 2);
  }
  return { parts, far: Math.sqrt(parts.reduce((sum, part) => sum + part, 0)) };
}
/** The nearest of the others; undefined if no distance can be worked out. */
export function nearest(a: number, which: Which): number | undefined {
  let best: number | undefined, least = Infinity;
  SIX.forEach((_, b) => {
    const now = compare(a, b, which);
    if (b !== a && "far" in now && now.far < least) [best, least] = [b, now.far];
  });
  return best;
}

/** The four ways of filling in an age: nobody (the row goes), the mean, the median, the median of the same class and sex. */
export const FILLS = ["drop", "mean", "median", "group"] as const;
export type Fill = (typeof FILLS)[number];
export const AGES = known(ALL);
export const WITHOUT = ALL.filter(({ age }) => age === null);
/** The median age of each class and sex, among those whose age is known. */
export function groupMedians(people: readonly Passenger[]): Map<string, number> {
  const groups = new Map<string, number[]>();
  for (const person of people) if (person.age !== null) groups.set(groupOf(person), [...(groups.get(groupOf(person)) ?? []), person.age]);
  return new Map([...groups].map(([group, ages]) => [group, median(ages)]));
}
const MEDIANS = groupMedians(ALL);
export function filled(fill: Fill): number[] {
  if (fill === "drop") return AGES;
  const one = fill === "mean" ? mean(AGES) : median(AGES);
  return [...AGES, ...WITHOUT.map((person) => (fill === "group" ? MEDIANS.get(groupOf(person))! : one))];
}
export interface Bin {
  from: number;
  to: number;
  count: number;
}
export function bins(values: readonly number[], wide: number, to = 82): Bin[] {
  const all = Array.from({ length: Math.ceil(to / wide) }, (_, i) => ({ from: i * wide, to: (i + 1) * wide, count: 0 }));
  for (const value of values) all[Math.floor(value / wide)].count++;
  return all;
}

/** How ages disappear: anybody's; more often in 3rd class; more often from 40 years up. */
export const WHYS = ["chance", "class", "age"] as const;
export type Why = (typeof WHYS)[number];
/** How many tickets they have in the draw, those it happens to more: the others have one. */
export const TIMES = 6;
const DATED = ALL.filter((person): person is Passenger & { age: number } => person.age !== null);
const LUCK = (() => {
  const next = random(1);
  return DATED.map(() => next());
})();
/**
 * The passengers with a known age, a share of whom loses it. Each has the same luck in the three cases; whoever has
 * `TIMES` tickets tends to come earlier in the queue. (Efraimidis and Spirakis: the key is u to the power 1/w.)
 */
export function vanish(why: Why, share: number): { left: number[]; mean: number; corrected: number } {
  const weight = (person: Passenger & { age: number }) => (why === "class" && person.class === 3) || (why === "age" && person.age >= 40) ? TIMES : 1;
  const queue = DATED.map((person, i) => ({ person, key: LUCK[i] ** (1 / weight(person)) })).sort((a, b) => b.key - a.key);
  const left = queue.slice(Math.round(share * queue.length)).map(({ person }) => person);
  // The mean of each class, weighed by how many the class has in the whole table: that is known, ages or no ages.
  const corrected = [1, 2, 3].reduce((sum, one) => {
    const ages = left.filter((person) => person.class === one).map(({ age }) => age);
    return sum + (DATED.filter((person) => person.class === one).length / DATED.length) * mean(ages);
  }, 0);
  const ages = left.map(({ age }) => age);
  return { left: ages, mean: mean(ages), corrected };
}

/** Twelve real tickets, at equal steps along the queue from the cheapest to the dearest. */
const PRICES = ALL.flatMap(({ fare }) => fare ?? []).sort((a, b) => a - b);
export const TICKETS = Array.from({ length: 12 }, (_, i) => Math.round(100 * PRICES[Math.round((i * (PRICES.length - 1)) / 11)]) / 100);
/** What the dearest of the twelve may become: 5123.3 is its own price with the point one place too far. */
export const DEAREST = [100, 200, 512.33, 1000, 2000, 5123.3];
export const withDearest = (price: number) => [...TICKETS.slice(0, -1), price];
/** The tickets on a scale, and how wide the middle half of them is there. */
export function scaled(values: readonly number[], scale: ScaleName): { values: number[]; low: number; high: number } {
  const { from, by } = SCALES[scale](values), put = (value: number) => (value - from) / by;
  return { values: values.map(put), low: put(quantile(values, 0.25)), high: put(quantile(values, 0.75)) };
}

/** The six, ready for a distance: class, age, price, sex on the scale learnt from the whole list; the port in three columns. */
const COLUMNS: ((person: Six) => number)[] = [
  (person) => person.class,
  (person) => person.age ?? MEDIANS.get(groupOf(person))!,
  (person) => person.fare ?? median(PRICES),
  (person) => person.woman,
  ...(["S", "C", "Q"] as const).map((port) => (person: Six) => Number((person.port ?? "S") === port)),
];
const LEARNT = COLUMNS.map((column) => SCALES.standard(ALL.map(column)));
export const READY = SIX.map((person) => COLUMNS.map((column, i) => (column(person) - LEARNT[i].from) / LEARNT[i].by));

export const facts = (values: readonly number[]) => ({ mean: mean(values), median: median(values), spread: deviation(values) });
