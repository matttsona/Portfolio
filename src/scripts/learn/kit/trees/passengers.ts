// The Titanic passengers of the lessons on trees, as the algorithm wants them: four features, in this order, and the label.
import file from "./titanic.json" with { type: "json" };
import type { Passenger } from "./tree.ts";

/** The places of the features in x. */
export const WOMAN = 0, CLASS = 1, AGE = 2, RELATIVES = 3;

const { woman, class: classes, age, relatives, survived } = file.columns;
export const all: Passenger[] = survived.map((y, i) => ({ x: [woman[i], classes[i], age[i], relatives[i]], y }));

/** The same draw for the same seed (Lehmer's generator, with the numbers of Park and Miller). */
export function shuffled<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  let state = seed;
  for (let i = out.length - 1; i > 0; i--) {
    state = (state * 48271) % 2147483647;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export interface Draw {
  training: Passenger[];
  validation: Passenger[];
  test: Passenger[];
}
/** Half to learn from, a quarter to choose the size of the tree, a quarter for the end. */
export function draw(seed: number): Draw {
  const people = shuffled(all, seed);
  return { training: people.slice(0, 523), validation: people.slice(523, 784), test: people.slice(784) };
}
/** The draw of the lesson: the first one. */
export const SEED = 1;
