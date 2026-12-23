// The small map of the lesson, invented: ten places on a grid of one kilometre a side, and the roads between them. The
// reader closes roads, changes their length, and moves the start and the goal.
import type { Exit } from "./model.ts";

export interface Place {
  name: { it: string; en: string };
  /** Where it is, in km. */
  x: number;
  y: number;
}
export const PLACES: Place[] = [
  { name: { it: "Borgo", en: "Village" }, x: 0, y: 3 },
  { name: { it: "Rifugio", en: "Hut" }, x: 12, y: 4 },
  { name: { it: "Mulino", en: "Mill" }, x: 5, y: 6 },
  { name: { it: "Ponte", en: "Bridge" }, x: 7, y: 4 },
  { name: { it: "Fonte", en: "Spring" }, x: 2, y: 0 },
  { name: { it: "Passo", en: "Pass" }, x: 10, y: 1 },
  { name: { it: "Torre", en: "Tower" }, x: 6, y: 1 },
  { name: { it: "Pozzo", en: "Well" }, x: 4, y: 3 },
  { name: { it: "Cava", en: "Pit" }, x: 1, y: 6 },
  { name: { it: "Lago", en: "Lake" }, x: 10, y: 6 },
];
export const START = 0, GOAL = 1;
/** The two ends of each road. Their order is the one the methods read them in. */
export const ROADS: [number, number][] = [[1, 5], [5, 6], [7, 8], [2, 8], [2, 9], [3, 9], [6, 7], [4, 6], [0, 8], [3, 7], [0, 4], [1, 3], [1, 9], [3, 5], [4, 7]];
/** Their lengths, in km. */
export const LENGTHS = [4, 8, 6, 4, 5, 4, 3, 9, 8, 4, 4, 5, 7, 6, 4];
/** No road is shorter than the straight line, nor longer than this. */
export const LONGEST = 15;

/** Distance as the crow flies, rounded down to whole km. */
export const straight = (a: number, b: number) => Math.floor(Math.hypot(PLACES[a].x - PLACES[b].x, PLACES[a].y - PLACES[b].y));
export const shortest = ROADS.map(([a, b]) => Math.ceil(Math.hypot(PLACES[a].x - PLACES[b].x, PLACES[a].y - PLACES[b].y)));

/** The roads out of a place; a length of 0 is a closed road. */
export function exitsOf(lengths: readonly number[]): (place: number) => Exit[] {
  return (place) => ROADS.flatMap(([a, b], i): Exit[] => (!lengths[i] || (place !== a && place !== b) ? [] : [{ to: place === a ? b : a, length: lengths[i] }]));
}
