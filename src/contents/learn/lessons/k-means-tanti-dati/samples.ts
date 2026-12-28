// The lesson's data: a city made up by us, twenty thousand deliveries in twenty quarters, and the colours of a painting. Pure.
import type { Point } from "./model.ts";
import { draws } from "./runs.ts";

export const DELIVERIES = 20_000, QUARTERS = 20;
/** km: the side of the city, how far from the middle of its quarter a delivery falls (one standard deviation each way). */
const SIDE = 10, SPREAD = 0.3;
/** km: three villages well out of the city, for "Dove falliscono". */
export const VILLAGES: Point[] = [[-6, 16], [16, 16], [16, -6]];

export interface City {
  points: Point[];
  /** The quarter each delivery was drawn from; the villages come after the quarters. */
  quarters: number[];
  middles: Point[];
}
const bell = (random: () => number) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
/** A city for every draw; `far`: how many deliveries each village has; `side`: km. In the order they come: any quarter after any other. */
export function city(seed: number, far = 0, side = SIDE): City {
  const random = draws(seed);
  // (The first numbers of near seeds are near each other.)
  for (let i = 0; i < 10; i++) random();
  const middles = Array.from({ length: QUARTERS }, () => [random() * side, random() * side]), quarters: number[] = [];
  const around = (quarter: number, middle: Point) => (quarters.push(quarter), middle.map((value) => value + SPREAD * bell(random)));
  const points = Array.from({ length: DELIVERIES }, () => {
    const quarter = Math.floor(random() * QUARTERS);
    return around(quarter, middles[quarter]);
  });
  if (far) VILLAGES.forEach((middle, i) => points.push(...Array.from({ length: far }, () => around(QUARTERS + i, middle))));
  return { points, quarters, middles };
}
/** The same deliveries written in the file one quarter after the other. */
export function sorted({ points, quarters }: City): Point[] {
  return points.map((point, i) => ({ point, quarter: quarters[i] })).sort((a, b) => a.quarter - b.quarter).map(({ point }) => point);
}

export const COLOURS = 16;
/** The pixels of the painting, from left to right and from the top: red, green and blue from 0 to 255. */
export function pixelsOf(packed: string): Point[] {
  const bytes = Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0));
  return Array.from({ length: bytes.length / 3 }, (_, i) => [...bytes.subarray(3 * i, 3 * i + 3)]);
}
/** The lowest total of the painting with sixteen colours in all our counts (tests/unit/counts-k-means-tanti-dati.json). */
export const LOWEST = 1_683_393.07;
/** The middle colour of the painting's sun, twenty pixels (tests/unit/lesson-k-means-tanti-dati.test.ts). */
export const SUN: Point = [186, 80, 62];
