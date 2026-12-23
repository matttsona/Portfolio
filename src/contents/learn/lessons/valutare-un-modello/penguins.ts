// The penguins, and who gets them: some for the test, put away once and for all; the others for learning and for
// choosing the knob. Every draw starts from a seed, so it can be done again.
import file from "./data/penguins.json" with { type: "json" };
import { shuffle, type Penguin } from "./model.ts";

export const ALL: Penguin[] = file.mass.map((x, i) => ({ x, y: file.sex[i] === "M" ? 1 : 0, species: file.species[i] }));
/** The knob: each value cuts every interval of the one before in two. */
export const KNOB = [1, 2, 4, 8, 16, 32, 64, 128];
export const RANGE = { min: 2500, max: 6500 };
export const SEED = 1;
/** One in five for the test, and as many for the validation. */
export const HELD = { test: 67, validation: 66 };

export function deal(seed: number) {
  const mixed = shuffle(ALL, seed);
  return { test: mixed.slice(0, HELD.test), rest: mixed.slice(HELD.test) };
}
export const { test, rest } = deal(SEED);
/** One split of the penguins that are not of the test. */
export function split(seed: number, from = rest) {
  const mixed = shuffle(from, seed);
  return { validation: mixed.slice(0, HELD.validation), training: mixed.slice(HELD.validation) };
}

/** By hand: twelve Adélies of different weights, six females and six males, and the next forty. All from the training data. */
export const { few, next } = (() => {
  const few: Penguin[] = [], next: Penguin[] = [], left = [6, 6];
  for (const { x, y, species } of split(SEED).training) {
    if (species !== "A") continue;
    if (left[y] && !few.some((p) => p.x === x)) few.push({ x, y }), left[y]--;
    else if (next.length < 40) next.push({ x, y });
  }
  return { few: few.sort((a, b) => a.x - b.x), next };
})();
