// The lesson's algorithms: going down from a round trip, annealing it, and a genetic algorithm that knows nothing of
// the problem. The demos run these functions and the text shows them, region by region. Pure
// (tests/unit/lesson-ricerca-locale.test.ts).

/** A round trip: the cities in the order they are visited. From the last one it goes back to the first. */
export type Trip = readonly number[];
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

// #region length
export function lengthOf(trip: Trip, km: number[][]) {
  let total = 0;
  for (let i = 0; i < trip.length; i++) {
    const next = (i + 1) % trip.length;
    total = total + km[trip[i]][trip[next]];
  }
  return total;
}
// #endregion

// #region turn
export function turn(trip: Trip, i: number, j: number) {
  return [
    ...trip.slice(0, i),
    ...trip.slice(i, j + 1).reverse(),
    ...trip.slice(j + 1),
  ];
}
// #endregion

// #region change
export function changeOf(trip: Trip, i: number, j: number, km: number[][]) {
  const a = trip[i - 1];
  const b = trip[i];
  const c = trip[j];
  const d = trip[(j + 1) % trip.length];
  return km[a][c] + km[b][d] - km[a][b] - km[c][d];
}
// #endregion

export type Move = readonly [i: number, j: number];
const known = new Map<number, Move[]>();
/** Every stretch that can be turned round, the first city left where it is. (All the others together: the same trip.) */
export function movesOf(n: number): Move[] {
  let moves = known.get(n);
  if (!moves) {
    moves = [];
    for (let i = 1; i < n; i++) for (let j = i + 1; j < n; j++) if (i > 1 || j < n - 1) moves.push([i, j]);
    known.set(n, moves);
  }
  return moves;
}

// #region descend
export function* descend(trip: Trip, km: number[][]) {
  const moves = movesOf(trip.length);
  let failed = 0;
  for (let k = 0; failed < moves.length; k++) {
    const [i, j] = moves[k % moves.length];
    const change = changeOf(trip, i, j, km);
    failed = failed + 1;
    if (change < 0) {
      trip = turn(trip, i, j);
      failed = 0;
    }
    yield { trip, change, i, j };
  }
}
// #endregion

// #region accept
export function accept(change: number, temperature: number, random: Random) {
  if (change <= 0) return true;
  return random() < Math.exp(-change / temperature);
}
// #endregion

// #region anneal
export function* anneal(trip: Trip, km: number[][], random: Random,
  hot = 500, cold = 5, tries = 2000) {
  const moves = movesOf(trip.length);
  let length = lengthOf(trip, km);
  for (let k = 0; k < tries; k++) {
    const temperature = hot * (cold / hot) ** (k / tries);
    const [i, j] = moves[upTo(moves.length, random)];
    const change = changeOf(trip, i, j, km);
    if (accept(change, temperature, random)) {
      trip = turn(trip, i, j);
      length = length + change;
    }
    yield { trip, length, temperature };
  }
}
// #endregion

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

// #region cut
export function cutCross(a: number[], b: number[], cut: number) {
  return [...a.slice(0, cut), ...b.slice(cut)];
}
// #endregion

// #region order
export function orderCross(a: Trip, b: Trip, cut: number) {
  const head = a.slice(0, cut);
  const rest = b.filter((city) => !head.includes(city));
  return [...head, ...rest];
}
// #endregion
