// The streets inside the walls of Lucca (data/lucca.json, from OpenStreetMap): 472 crossings and dead ends, lengths in metres.
import data from "./data/lucca.json" with { type: "json" };
import type { Exit } from "./model.ts";

export interface Street {
  a: number;
  b: number;
  /** Its length along the bends, in metres. */
  length: number;
  /** x, y of its ends and of the bends between them. */
  points: number[];
}
export const CROSSINGS = Array.from({ length: data.places.length / 2 }, (_, i) => ({ x: data.places[2 * i], y: data.places[2 * i + 1] }));
export const STREETS: Street[] = data.roads.map(([a, b, length, ...bends]) => ({ a, b, length, points: [CROSSINGS[a].x, CROSSINGS[a].y, ...bends, CROSSINGS[b].x, CROSSINGS[b].y] }));
export const MARKS = data.marks;
export type Mark = keyof typeof MARKS;

const EXITS: Exit[][] = CROSSINGS.map(() => []);
for (const { a, b, length } of STREETS) {
  EXITS[a].push({ to: b, length });
  EXITS[b].push({ to: a, length });
}
export const streetsFrom = (place: number) => EXITS[place];
/** As the crow flies, rounded down to whole metres. */
export const flight = (a: number, b: number) => Math.floor(Math.hypot(CROSSINGS[a].x - CROSSINGS[b].x, CROSSINGS[a].y - CROSSINGS[b].y));
