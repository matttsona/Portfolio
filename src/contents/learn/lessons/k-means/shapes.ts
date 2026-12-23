// Points made up on purpose, with a fixed seed: groups that k-means does not see as we do, and nine islands far apart.
// `made`: the group each point was made in. Pure.
import { draws } from "./starts.ts";
import { type Point } from "./model.ts";

export interface Made {
  points: Point[];
  made: number[];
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
export const SHAPES = { strips: strips(), ring: ring(), sizes: sizes() };
export type Shape = keyof typeof SHAPES;

/** Nine round groups of twelve points, on a square grid. */
export function islands(seed = 4): Made {
  const random = draws(seed);
  return join(...Array.from({ length: 9 }, (_, g) => disc(12, { x: 1.8 + (g % 3) * 3.2, y: 1.8 + Math.floor(g / 3) * 3.2 }, 0.75, random)));
}
export const ISLANDS = islands();

/** How many points k-means puts with the group they were made in, naming its groups the best way for it. */
export function agreement(groups: readonly number[], made: readonly number[]): number {
  const k = Math.max(...groups) + 1, m = Math.max(...made) + 1;
  const table = Array.from({ length: k }, (_, g) => Array.from({ length: m }, (_, s) => groups.filter((h, i) => h === g && made[i] === s).length));
  const best = (g: number, used: number): number => g === k ? 0 : Math.max(best(g + 1, used), ...table[g].map((n, s) => (used & (1 << s) ? 0 : n + best(g + 1, used | (1 << s)))));
  return best(0, 0);
}
