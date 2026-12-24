// The shallow earthquakes in and around Italy from 1990 to 2025, magnitude 4 or more, in kilometres on a flat map; what
// a group of them has in it. Pure.
import file from "./data/quakes.json" with { type: "json" };
import { type Point } from "./space.ts";

export const QUAKES: Point[] = file.x.map((x, i) => ({ x, y: file.y[i] }));
export const YEARS: number[] = file.year;
export const SHORE: Point[][] = file.shore.map((line) => line.map(([x, y]) => ({ x, y })));

/** Each group from the largest: how many quakes, where its middle is, and the year that has most of them. */
export function portraits(groups: readonly number[]) {
  return Array.from({ length: Math.max(-1, ...groups) + 1 }, (_, g) => {
    const own = groups.flatMap((group, i) => (group === g ? [i] : [])), years = new Map<number, number>();
    for (const i of own) years.set(YEARS[i], (years.get(YEARS[i]) ?? 0) + 1);
    const [year, most] = [...years].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0], middle = (axis: "x" | "y") => own.reduce((sum, i) => sum + QUAKES[i][axis], 0) / own.length;
    return { g, size: own.length, year, most, x: middle("x"), y: middle("y"), top: Math.max(...own.map((i) => QUAKES[i].y)) };
  }).sort((a, b) => b.size - a.size);
}
