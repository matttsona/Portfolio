// The genetic algorithm of the lesson "Ricerca locale", which knows nothing of the problem, and the draws it is given.
// Used again by "Un orario in tre modi". The demos run these functions and the texts show them, region by region.
// Pure (tests/unit/lesson-ricerca-locale.test.ts).

/** Numbers from 0 to 1, 1 left out. */
export type Random = () => number;

/** The course's draw: the same seed, the same numbers. */
export function draws(seed: number): Random {
  let ticket = (seed * 48271) % 2147483647;
  return () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
}
/** A whole number from 0 to n − 1. */
export const upTo = (n: number, random: Random) => Math.floor(random() * n);
/** The numbers from 0 to n − 1 in an order drawn at random. */
export function shuffled(n: number, random: Random): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = upTo(i + 1, random);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** A solution written as a list of numbers, and its cost: the lower the better. */
export interface Rated {
  genes: number[];
  cost: number;
}
/** What the genetic algorithm must be told of a problem. */
export interface Problem {
  /** A solution drawn at random. */
  create(): number[];
  cost(genes: number[]): number;
  /** A child of two solutions. */
  cross(a: number[], b: number[]): number[];
  /** The same solution, or one a little different. */
  mutate(genes: number[]): number[];
}

// #region select
export function select(people: Rated[], random: Random) {
  const a = people[upTo(people.length, random)];
  const b = people[upTo(people.length, random)];
  return a.cost <= b.cost ? a : b;
}
// #endregion

// #region evolve
export function* evolve({ create, cost, cross, mutate }: Problem,
  size: number, random: Random) {
  const rate = (genes: number[]): Rated => ({ genes, cost: cost(genes) });
  let people = Array.from({ length: size }, () => rate(create()));
  while (true) {
    yield people;
    const next = [bestOf(people)];
    while (next.length < size) {
      const mother = select(people, random);
      const father = select(people, random);
      next.push(rate(mutate(cross(mother.genes, father.genes))));
    }
    people = next;
  }
}
// #endregion
/** The one with the lowest cost; among equals, the first. */
export const bestOf = (people: readonly Rated[]) => people.reduce((best, one) => (one.cost < best.cost ? one : best));

/** The start of one and the end of the other. */
export function cutCross(a: number[], b: number[], cut: number) {
  return [...a.slice(0, cut), ...b.slice(cut)];
}
