// The maps of the circle, made beforehand by counts-mappe.py: one point out of five, in the order they have on the circle.
import ring from "./data/ring.json" with { type: "json" };
import { agreement, placesOf } from "./samples.ts";

const MAPS: Record<string, number[]> = ring.maps;
export const ringMap = (method: string, start: string) => MAPS[`${method} ${start}`];
/** The true distances are those on a circle of radius 1: the noise of the columns is so small that it moves no digit shown (the test says so). */
export function ringAgreement(method: string, start: string): number {
  const map = placesOf(ringMap(method, start)), n = map.length;
  return agreement(map.map((_, i) => [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n)]), map);
}
