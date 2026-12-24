// The lesson's real values (ticket prices on the Titanic, flippers of the Adelie penguins), a die, and the means of
// samples drawn from the prices. Pure (tests/unit/lesson-distribuzioni.test.ts).
import fares from "./data/fares.json" with { type: "json" };
import flippers from "./data/flippers.json" with { type: "json" };
import { deviation, mean, median } from "./model.ts";

const spell = (counts: number[][]) => counts.flatMap(([value, count]) => Array<number>(count).fill(value));
export const FARES = spell(fares.counts);
export const FLIPPERS = spell(flippers.counts);
export const FACTS = {
  fares: { center: mean(FARES), middle: median(FARES), spread: deviation(FARES) },
  flippers: { center: mean(FLIPPERS), middle: median(FLIPPERS), spread: deviation(FLIPPERS) },
};

/** Random numbers from 0 to 1, always the same for a seed (mulberry32). */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 600 throws of a die. */
export const THROWS = (() => {
  const next = random(6);
  return Array.from({ length: 600 }, () => 1 + Math.floor(6 * next()));
})();

export interface Bin {
  from: number;
  to: number;
  count: number;
}
/** How many values fall in each column, `wide` wide, from `from` on (the left edge belongs to it). */
export function bins(values: readonly number[], from: number, to: number, wide: number): Bin[] {
  const all = Array.from({ length: Math.ceil((to - from) / wide - 1e-9) }, (_, i) => ({ from: from + i * wide, to: from + (i + 1) * wide, count: 0 }));
  for (const value of values) {
    const at = Math.floor((value - from) / wide + 1e-9);
    if (all[at]) all[at].count++;
  }
  return all;
}

/** What is on each side of a price: how many passengers, and their distances from it added up. */
export function sides(at: number): { below: number; above: number; pullBelow: number; pullAbove: number } {
  const all = { below: 0, above: 0, pullBelow: 0, pullAbove: 0 };
  for (const fare of FARES) {
    if (fare < at) {
      all.below++;
      all.pullBelow += at - fare;
    } else if (fare > at) {
      all.above++;
      all.pullAbove += fare - at;
    }
  }
  return all;
}

/** How many values are within `k` standard deviations of their mean. */
export function within(name: keyof typeof FACTS, k: number): number {
  const all = name === "fares" ? FARES : FLIPPERS, { center, spread } = FACTS[name];
  return all.filter((value) => Math.abs(value - center) <= k * spread).length / all.length;
}

export const SIZES = [1, 4, 16, 64, 256];
export const MANY = 2000;
/** The means of 2000 samples of `size` passengers, drawn one by one: the same one can come again. */
export function means(size: number): number[] {
  const next = random(1912 + size);
  return Array.from({ length: MANY }, () => {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += FARES[Math.floor(next() * FARES.length)];
    return sum / size;
  });
}
