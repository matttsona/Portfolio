// Points made up on purpose, with a fixed seed: groups that anybody can see, and that not every way of measuring the
// distance between groups finds. The first two are the same as in the lesson on k-means. Pure.
import { type Point } from "./tree.ts";

export interface Made {
  points: Point[];
  made: number[];
}
/** The course's draw: the same seed, the same numbers. From 0 to 1, 1 left out. */
export function draws(seed: number): () => number {
  let ticket = (seed * 48271) % 2147483647;
  return () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
}
/** Anywhere in a disc, evenly. */
function disc(n: number, centre: Point, radius: number, random: () => number): Point[] {
  return Array.from({ length: n }, () => {
    const turn = random() * 2 * Math.PI, far = Math.sqrt(random()) * radius;
    return { x: centre.x + far * Math.cos(turn), y: centre.y + far * Math.sin(turn) };
  });
}
const join = (...groups: Point[][]): Made => ({ points: groups.flat(), made: groups.flatMap((group, g) => group.map(() => g)) });

/** Two long strips, side by side, on the slant. */
export function strips(seed = 5): Made {
  const random = draws(seed);
  const strip = (off: number) => Array.from({ length: 80 }, () => {
    const along = random() * 8, across = (random() - 0.5) * 0.9 + off;
    return { x: 2 + along * 0.8 - across * 0.6, y: 1.5 + along * 0.6 + across * 0.8 };
  });
  return join(strip(0), strip(2.2));
}
/** A disc, and a ring around it. */
export function ring(seed = 2): Made {
  const random = draws(seed), centre = { x: 5, y: 5 };
  const around = Array.from({ length: 110 }, () => {
    const turn = random() * 2 * Math.PI, far = 3.6 + random() * 0.8;
    return { x: centre.x + far * Math.cos(turn), y: centre.y + far * Math.sin(turn) };
  });
  return join(disc(50, centre, 1.2, random), around);
}
/** Two round groups of 70, and a few points in a row from one to the other: they belong half and half. */
export function bridge(seed = 7): Made {
  const random = draws(seed), left = { x: 2.6, y: 5 }, right = { x: 7.4, y: 5 };
  const between = (from: number) => Array.from({ length: 4 }, (_, i) => ({ x: from + i * 0.36, y: 5 + (random() - 0.5) * 0.3 }));
  return join([...disc(70, left, 1.7, random), ...between(4.4)], [...disc(70, right, 1.7, random), ...between(5.84 - 0.36)].slice(0, 73));
}
export const SHAPES = { strips: strips(), ring: ring(), bridge: bridge() };
export type Shape = keyof typeof SHAPES;

/** How many points end up with the group they were made in, naming the two groups the best way for them. */
export function agreement(groups: readonly number[], made: readonly number[]): number {
  const same = groups.filter((g, i) => g === made[i]).length;
  return Math.max(same, groups.length - same);
}
