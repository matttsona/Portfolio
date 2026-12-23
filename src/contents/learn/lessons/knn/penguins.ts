// The penguins: 68 set aside, drawn once and for all, and 274 the method keeps. Every draw starts from a seed.
import file from "./data/penguins.json" with { type: "json" };
import { bell, inOrder, random, rounds, type Point } from "./model.ts";

export type Species = "A" | "C" | "G";
export interface Penguin extends Point {
  species: Species;
}
const all: Penguin[] = file.flipper.map((x, i) => ({ x, y: file.bill[i], species: file.species[i] as Species }));
const draw = random(1), drawn = inOrder(all.map(draw)).map((i) => all[i]);
export const ASIDE = drawn.slice(0, 68), KNOWN = drawn.slice(68);
export const LABELS = KNOWN.map(({ species }) => species);

const spread = (values: number[]) => {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return { mean, deviation: Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length) };
};
/** Mean and typical distance from it, on the penguins kept only. */
export const FLIPPER = spread(KNOWN.map(({ x }) => x)), BILL = spread(KNOWN.map(({ y }) => y));
/** How the penguins are written: the method sees only the numbers. */
export const UNITS = {
  mm: ({ x, y }: Point): Point => ({ x, y }),
  cm: ({ x, y }: Point): Point => ({ x, y: y / 10 }),
  scale: ({ x, y }: Point): Point => ({ x: (x - FLIPPER.mean) / FLIPPER.deviation, y: (y - BILL.mean) / BILL.deviation }),
};
export type Unit = keyof typeof UNITS;
export const KS = [1, 3, 5, 7, 9, 11, 15, 21, 31, 51, 101, 151];
/** Errors of cross-validation with each k of KS. */
export const validate = (unit: Unit): number[] => rounds(KNOWN.map(UNITS[unit]).map(({ x, y }) => [x, y]), LABELS, KS);

/** Twelve to work by hand: six Adélies, four chinstraps, two gentoos. */
export const TWELVE = [13, 87, 41, 182, 76, 159, 145, 75, 203, 104, 5, 229].map((i) => KNOWN[i]);

/** What useless columns do: numbers drawn at random beside the two measures, on the common scale. With each count, the
 *  errors of cross-validation (five neighbours) and how far the nearest is, as a share of the mean distance. */
export function useless(counts: readonly number[], seed: number): { errors: number; near: number }[] {
  const draw = random(seed), most = Math.max(...counts), rows = KNOWN.map(UNITS.scale), noise = rows.map(() => Array.from({ length: most }, () => bell(draw)));
  return counts.map((count) => {
    const table = rows.map(({ x, y }, i) => [x, y, ...noise[i].slice(0, count)]);
    const near = table.slice(0, 40).reduce((sum, row, i) => {
      const far = table.filter((_, j) => j !== i).map((other) => Math.sqrt(other.reduce((total, value, c) => total + (value - row[c]) ** 2, 0)));
      return sum + Math.min(...far) / (far.reduce((a, b) => a + b, 0) / far.length) / 40;
    }, 0);
    return { errors: rounds(table, LABELS, [5])[0], near };
  });
}
