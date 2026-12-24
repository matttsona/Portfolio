// Points made up on purpose, with a fixed seed: groups that anybody can see, points that belong to none, and
// groups more crowded than others. The strips and the ring are the same as in the lesson on k-means. Pure.
import { type Point } from "./space.ts";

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
/** The two strips again, with 25 points thrown anywhere: they belong to nobody (-1). */
export function noisy(seed = 5): Made {
  const { points, made } = strips(seed), random = draws(seed + 5);
  const alone = Array.from({ length: 25 }, () => ({ x: 0.5 + random() * 9, y: 0.5 + random() * 9 }));
  return { points: [...points, ...alone], made: [...made, ...alone.map(() => -1)] };
}
/** Two small crowded groups, side by side, and a large one where the points are far apart. */
export function crowds(seed = 8): Made {
  const random = draws(seed);
  return join(disc(60, { x: 1.9, y: 7.6 }, 0.8, random), disc(60, { x: 4.9, y: 7.6 }, 0.8, random), disc(40, { x: 6.6, y: 3.1 }, 2.9, random));
}
/** A few points to work by hand: a crowd, a row and some on their own. */
export const FEW: Point[] = [
  [1.6, 6.4], [2.3, 7.1], [2.6, 6.2], [3.1, 6.9], [2.0, 5.5], [3.0, 5.4], [3.6, 6.1], [2.4, 8.0], [4.4, 6.9], [1.2, 7.4],
  [5.6, 2.2], [6.2, 2.6], [6.8, 2.3], [7.3, 2.8], [7.9, 2.5], [8.4, 3.1], [6.5, 3.3], [7.7, 3.5], [9.2, 3.8],
  [8.3, 7.8], [8.9, 7.2], [5.2, 9.1], [1.0, 1.4], [3.9, 3.4],
].map(([x, y]) => ({ x, y }));

export const SHAPES = { strips: strips(), ring: ring(), noisy: noisy(), crowds: crowds() };
export type Shape = keyof typeof SHAPES;
