// Six sets of points made up on purpose, with a fixed seed: four of them are those of the lessons on the four methods.
// Pure.
export interface Point {
  x: number;
  y: number;
}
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
/** The two strips again, with 25 points thrown anywhere: they belong to nobody, and are kept as a group of their own. */
export function noisy(seed = 5): Made {
  const { points, made } = strips(seed), random = draws(seed + 5);
  const alone = Array.from({ length: 25 }, () => ({ x: 0.5 + random() * 9, y: 0.5 + random() * 9 }));
  return { points: [...points, ...alone], made: [...made, ...alone.map(() => 2)] };
}
/** A large group and a small one, both round. */
export function sizes(seed = 3): Made {
  const random = draws(seed);
  return join(disc(150, { x: 3.8, y: 5 }, 3.4, random), disc(25, { x: 8.7, y: 5 }, 0.6, random));
}
/** Three round groups, as large and as crowded as each other. */
export function round(seed = 4): Made {
  const random = draws(seed);
  return join(...[{ x: 2.6, y: 3 }, { x: 7.2, y: 2.6 }, { x: 5, y: 7.2 }].map((centre) => disc(60, centre, 1.6, random)));
}
/** Points thrown anywhere: no group at all. */
export function empty(seed = 6): Made {
  const random = draws(seed);
  return { points: Array.from({ length: 160 }, () => ({ x: 0.5 + random() * 9, y: 0.5 + random() * 9 })), made: Array.from({ length: 160 }, () => 0) };
}
export const SHAPES = { round: round(), sizes: sizes(), strips: strips(), ring: ring(), noisy: noisy(), empty: empty() };
export type Shape = keyof typeof SHAPES;
/** How many groups are asked of those that want to know. */
export const ASKED: Record<Shape, number> = { round: 3, sizes: 2, strips: 2, ring: 2, noisy: 2, empty: 3 };
