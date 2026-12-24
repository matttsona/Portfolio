// The penguins of the lesson, the same as in the one on k-means: twelve to work by hand, with the two measures rounded
// to the millimetre, then all the 342. The species is kept apart: the algorithm never sees it. Pure.
import file from "./data/penguins.json" with { type: "json" };
import { type Point } from "./tree.ts";

export const ALL: Point[] = file.flipper.map((x, i) => ({ x, y: file.bill[i] }));
export type Species = "A" | "C" | "G";
export const SPECIES = [...file.species] as Species[];
/** Five short flippers, then seven long ones. */
export const TWELVE: Point[] = [119, 145, 147, 144, 82, 265, 241, 240, 231, 252, 223, 236].map((i) => ({ x: ALL[i].x, y: Math.round(ALL[i].y) }));

/** How many typical distances from the mean: both measures on a common scale. */
function onScale(values: number[]): number[] {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const deviation = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length);
  return values.map((v) => (v - mean) / deviation);
}
const flipper = onScale(file.flipper), bill = onScale(file.bill);
export const SCALED: Point[] = flipper.map((x, i) => ({ x, y: bill[i] }));
