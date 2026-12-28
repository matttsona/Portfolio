// The maps of the circle, made beforehand by counts-mappe.py: one point out of five, in the order they have on the circle.
import ring from "./data/ring.json" with { type: "json" };
import { agreement, placesOf } from "./samples.ts";

const MAPS: Record<string, number[]> = ring.maps;
export const ringMap = (method: string, start: string) => MAPS[`${method} ${start}`];
/** Every column is off by a bell so wide: over the fifty of them it adds as much to the square of every distance. */
const OFF = 0.02, COLUMNS = 50;
export function ringAgreement(method: string, start: string): number {
  const map = placesOf(ringMap(method, start)), n = map.length, own = OFF * Math.sqrt(COLUMNS);
  // (A column for each point, for the part that is its own.)
  return agreement(map.map((_, i) => [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n), ...map.map((_, j) => (i === j ? own : 0))]), map);
}
