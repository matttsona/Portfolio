// What the lesson works on: an invented sea floor, the round trip of the twenty regional capitals (and of 110 cities),
// eight queens written as eight digits. Every draw starts from a seed. Pure.
import capitals from "./data/capitals.json" with { type: "json" };
import provinces from "./data/provinces.json" with { type: "json" };
import { anneal, bestOf, changeOf, cutCross, descend, draws, evolve, lengthOf, type Move, movesOf, type Problem, type Random, type Rated, shuffled, type Trip, turn, upTo } from "./model.ts";

/** Depths in metres, one place every hundred metres from the shore. */
export const SEA = [128, 139, 155, 159, 147, 129, 118, 115, 114, 110, 106, 118, 149, 191, 221, 224, 203, 176, 161, 159, 161, 154, 140, 129, 128, 133, 132, 122, 110, 112, 135, 165, 183, 177, 152, 128, 122, 131, 145, 155, 163, 177, 196, 210, 205, 179, 147, 127];
export const DEEPEST = SEA.indexOf(Math.max(...SEA));
/** Where the boat is put down, one place after the other. */
export const PLACES = [29, 22, 8, 38, 17, 47, 1, 26, 35, 12];
export const isPit = (x: number) => (SEA[x - 1] ?? 0) <= SEA[x] && (SEA[x + 1] ?? 0) <= SEA[x];
/** Always towards the deeper side: where one ends up. */
export function sink(x: number): number {
  while (!isPit(x)) x += (SEA[x + 1] ?? 0) > (SEA[x - 1] ?? 0) ? 1 : -1;
  return x;
}

interface Places {
  lat: readonly number[];
  lon: readonly number[];
}
const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** As the crow flies on a sphere of radius 6371 km, in whole kilometres. */
export function distances({ lat, lon }: Places): number[][] {
  return lat.map((_, a) => lat.map((_, b) => {
    const h = Math.sin(rad(lat[b] - lat[a]) / 2) ** 2 + Math.cos(rad(lat[a])) * Math.cos(rad(lat[b])) * Math.sin(rad(lon[b] - lon[a]) / 2) ** 2;
    return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
  }));
}
export const KM = distances(capitals);
export const NAMES = { it: capitals.it, en: capitals.en };
/** The shortest round trips there are, worked out once by exact methods (the unit test says how). */
export const BEST = 3444, BEST_110 = 5841;
export const MAPS = { few: { places: capitals as Places, km: KM, best: BEST }, many: { places: provinces as Places, km: distances(provinces), best: BEST_110 } };
export type MapName = keyof typeof MAPS;
/** Italy in degrees, longitude and latitude in turn: the mainland, Sicily, Sardinia. */
export const COAST: readonly number[][] = capitals.coast;

/** The capitals in alphabetical order. */
export const ALPHABET: Trip = Array.from({ length: KM.length }, (_, i) => i);
export interface Done {
  move: Move;
  change: number;
  /** How many moves were tried, this one included. */
  tries: number;
  /** Where the next search starts from in the list of moves. */
  next: number;
}
/** The next move of a descent: the first that shortens the trip, from place `from` of the list on. Null when none does. */
export function nextMove(trip: Trip, from: number, km = KM): Done | null {
  const moves = movesOf(trip.length);
  for (let tries = 1; tries <= moves.length; tries++) {
    const at = (from + tries - 1) % moves.length, change = changeOf(trip, ...moves[at], km);
    if (change < 0) return { move: moves[at], change, tries, next: (at + 1) % moves.length };
  }
  return null;
}
/** A whole descent: where it stops, after how many moves and tries. */
export function settle(trip: Trip, km = KM): { trip: Trip; length: number; moves: number; tries: number } {
  let last = trip, moves = 0, tries = 0;
  for (const step of descend(trip, km)) {
    tries++;
    if (step.change < 0) moves++;
    last = step.trip;
  }
  return { trip: last, length: lengthOf(last, km), moves, tries };
}
export const DESCENTS = 200;
let ends: number[] | undefined;
/** The length found by each of 200 descents, from trips drawn at random (seeds 1 to 200). */
export const descents = () => (ends ??= Array.from({ length: DESCENTS }, (_, i) => settle(shuffled(KM.length, draws(i + 1))).length));

/** A picture of the cooling: every now and then, what the trip is like. */
export interface Frame {
  /** Tries made so far. */
  k: number;
  temperature: number;
  trip: Trip;
  length: number;
  /** The shortest met so far. */
  best: number;
}
export const FRAMES = 60;
export interface Cooling {
  map: string;
  hot: number;
  cold: number;
  tries: number;
  seed: number;
}
export function* cool({ map, hot, cold, tries, seed }: Readonly<Cooling>): Generator<Frame> {
  const { km } = MAPS[map as MapName], random = draws(seed), start = shuffled(km.length, random);
  let k = 0, shown = 0, best = lengthOf(start, km);
  yield { k, temperature: hot, trip: start, length: best, best };
  for (const { trip, length, temperature } of anneal(start, km, random, hot, cold, tries)) {
    k++;
    best = Math.min(best, length);
    if (k * FRAMES < (shown + 1) * tries) continue;
    shown = Math.floor((k * FRAMES) / tries);
    yield { k, temperature, trip, length, best };
  }
}

/** A queen in each column, on the row the digit says: how many pairs attack each other. */
export function attacks(genes: readonly number[]): number {
  let pairs = 0;
  for (let a = 0; a < genes.length; a++) {
    for (let b = a + 1; b < genes.length; b++) if (genes[a] === genes[b] || Math.abs(genes[a] - genes[b]) === b - a) pairs++;
  }
  return pairs;
}
export const QUEENS = 8, PEOPLE = 8, CHANCE = 0.8, GENERATIONS = 300;
/** How a child was made: its parents, how many digits come from the first, the digit drawn again (−1: none). */
interface Birth {
  a: number[];
  b: number[];
  cut: number;
  crossed: number[];
  spot: number;
  genes: number[];
}
/** `births`: where to write down every child, for the demo that shows how it was made. */
export function queens(random: Random, births: Birth[] = []): Problem {
  return {
    create: () => Array.from({ length: QUEENS }, () => 1 + upTo(QUEENS, random)),
    cost: attacks,
    cross(a, b) {
      const cut = 1 + upTo(QUEENS - 1, random), crossed = cutCross(a, b, cut);
      births.push({ a, b, cut, crossed, spot: -1, genes: crossed });
      return crossed;
    },
    mutate(genes) {
      if (random() >= CHANCE) return genes;
      const spot = upTo(QUEENS, random), child = genes.with(spot, 1 + upTo(QUEENS, random));
      Object.assign(births.at(-1)!, { spot, genes: child });
      return child;
    },
  };
}
export interface Child {
  /** Its parents' places in the generation before. */
  a: number;
  b: number;
  cut: number;
  crossed: number[];
  spot: number;
  genes: number[];
  cost: number;
  number: number;
}
export interface Life {
  kind: "start" | "child" | "generation";
  generation: number;
  people: Rated[];
  child?: Child;
}
/** The genetic algorithm on the queens: the first generation child by child, then one generation at a time. */
export function* live(seed: number): Generator<Life> {
  const random = draws(seed), births: Birth[] = [];
  let before: Rated[] = [], generation = 0;
  for (const people of evolve(queens(random, births), PEOPLE, random)) {
    if (generation === 1) {
      const placeOf = (genes: number[]) => before.findIndex((one) => one.genes === genes);
      for (const [i, { a, b, ...birth }] of births.entries()) yield { kind: "child", generation: 0, people: before, child: { ...birth, a: placeOf(a), b: placeOf(b), cost: attacks(birth.genes), number: i + 1 } };
    }
    yield { kind: generation ? "generation" : "start", generation, people };
    if (bestOf(people).cost === 0 || generation === GENERATIONS) return;
    births.length = 0;
    before = people;
    generation++;
  }
}

/** Two round trips through eight cities, to be crossed. */
export const PARENTS = ["ABCDEFGH", "CEBDAHFG"] as const;
/** The first letters of one and the last of the other, as they are; the letters that come twice, and those that are missing. */
export function plain(cut: number): { child: string; twice: string[]; missing: string[] } {
  const [a, b] = PARENTS, child = a.slice(0, cut) + b.slice(cut);
  return { child, twice: [...a].filter((city) => child.split(city).length > 2), missing: [...a].filter((city) => !child.includes(city)) };
}
