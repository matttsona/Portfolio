// The three methods with the same number of tries: how short a trip each finds, for every draw. Pure.
import { anneal, bestOf, descend, draws, evolve, lengthOf, movesOf, orderCross, type Problem, type Random, shuffled, turn, upTo } from "./model.ts";

/** The settings that did best on other draws (1001 and on), on both maps together. */
export const HOT = 100, COLD = 5, SIZE = 50, CHANCE = 0.3;

/** Down from a trip drawn at random, and again from another, keeping the shortest. */
export function restarts(km: number[][], tries: number, random: Random): number {
  let used = 0, best = Infinity;
  while (used < tries) {
    const start = shuffled(km.length, random);
    let length = lengthOf(start, km);
    for (const { change } of descend(start, km)) {
      if (change < 0) length += change;
      if (++used === tries) break;
    }
    best = Math.min(best, length);
  }
  return best;
}
/** The shortest trip met while it cools. */
export function annealing(km: number[][], tries: number, random: Random, hot = HOT, cold = COLD): number {
  let best = Infinity;
  for (const { length } of anneal(shuffled(km.length, random), km, random, hot, cold, tries)) best = Math.min(best, length);
  return best;
}
/** Round trips as the genetic algorithm wants them: with chance `chance` a child has a stretch turned round. */
export function trips(km: number[][], random: Random, chance = CHANCE): Problem {
  const n = km.length, moves = movesOf(n);
  return {
    create: () => shuffled(n, random),
    cost: (trip) => lengthOf(trip, km),
    cross: (a, b) => orderCross(a, b, 1 + upTo(n - 1, random)),
    mutate: (trip) => (random() < chance ? turn(trip, ...moves[upTo(moves.length, random)]) : trip),
  };
}
/** The shortest trip of the last whole generation: the first costs `size` tries, the others one less, the best passes as it is. */
export function genetic(km: number[][], tries: number, random: Random, size = SIZE, chance = CHANCE): number {
  let used = size, best = Infinity;
  for (const people of evolve(trips(km, random, chance), size, random)) {
    best = bestOf(people).cost;
    used += size - 1;
    if (used > tries) break;
  }
  return best;
}
export const METHODS = { restarts, annealing, genetic };
export type Method = keyof typeof METHODS;
export const run = (method: Method, km: number[][], tries: number, seed: number) => METHODS[method](km, tries, draws(seed));
