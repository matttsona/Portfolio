// The 134 days of the previous lesson, on the common scale, and the draws that put them in a new order at each round:
// the same for every reader, since the seed is fixed.
import file from "./data/days.json" with { type: "json" };
import { toScale } from "./model.ts";

export const many = { x: file.temperature.map(toScale), y: file.bikes.map((n) => n / 1000) };
export const SEED = 1;

/** Random numbers from 0 to 1, always the same for the same seed (mulberry32). */
function generator(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
/** All the days, in an order drawn for this round. */
export function shuffled(round: number): number[] {
  const list = many.x.map((_, i) => i), random = generator(SEED * 1000 + round);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
