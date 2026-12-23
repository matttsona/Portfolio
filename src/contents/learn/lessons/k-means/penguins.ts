// The penguins of the lesson. Twelve to work by hand, with the two measures rounded to the millimetre; then all the 342
// with both measures. The species is kept apart: the algorithm never sees it.
import file from "./data/penguins.json" with { type: "json" };
import { type Point } from "./model.ts";

export const ALL: Point[] = file.flipper.map((x, i) => ({ x, y: file.bill[i] }));
export type Species = "A" | "C" | "G";
export const SPECIES = [...file.species] as Species[];

/** Where the twelve are in the file: five short flippers, then seven long ones. */
export const PICKED = [119, 145, 147, 144, 82, 265, 241, 240, 231, 252, 223, 236];

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
/** The mean, and the typical distance from it: the root of the mean of the squares. */
export function spread(values: number[]) {
  const m = mean(values);
  return { mean: m, deviation: Math.sqrt(mean(values.map((v) => (v - m) ** 2))) };
}
export const FLIPPER = spread(file.flipper), BILL = spread(file.bill);
/** The two measures on a common scale: how many typical distances from the mean. */
export const toScale = ({ x, y }: Point): Point => ({ x: (x - FLIPPER.mean) / FLIPPER.deviation, y: (y - BILL.mean) / BILL.deviation });
export const fromScale = ({ x, y }: Point): Point => ({ x: x * FLIPPER.deviation + FLIPPER.mean, y: y * BILL.deviation + BILL.mean });
export const SCALED = ALL.map(toScale);

/** How the penguins are written: the algorithm sees only the numbers. */
export const UNITS = {
  mm: { to: (p: Point): Point => p, from: (p: Point): Point => p },
  cm: { to: ({ x, y }: Point): Point => ({ x, y: y / 10 }), from: ({ x, y }: Point): Point => ({ x, y: y * 10 }) },
  scale: { to: toScale, from: fromScale },
};
export type Unit = keyof typeof UNITS;
