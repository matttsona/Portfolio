// Points made up on purpose, with a fixed seed: two groups that anybody can see. The same as in the lesson on
// k-means. Pure.
import { type Point } from "./plane.ts";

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
/** A large group and a small one, both round. */
export function sizes(seed = 3): Made {
  const random = draws(seed);
  return join(disc(150, { x: 3.8, y: 5 }, 3.4, random), disc(25, { x: 8.7, y: 5 }, 0.6, random));
}
export const SHAPES = { strips: strips(), sizes: sizes(), ring: ring() };
export type Shape = keyof typeof SHAPES;

/** How many points end up with the group they were made in, naming the two groups the best way for them. */
export function agreement(groups: readonly number[], made: readonly number[]): number {
  const same = groups.filter((g, i) => g === made[i]).length;
  return Math.max(same, groups.length - same);
}
