// What the lesson's demos draw from: a jar with a hidden share of full balls, a crowd that guesses the tosses of a coin,
// the thresholds of the first lesson on the real penguins, and a year of rented bikes. Every draw starts from a seed.
// Pure (tests/unit/lesson-imparare-dagli-esempi.test.ts).
import days from "./data/days.json" with { type: "json" };
import penguins from "./data/penguins.json" with { type: "json" };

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

// The jar: a full ball is a case the rule gets wrong.
export const HIDDEN = 0.34;
export const JARS = { small: 10_000, huge: 1_000_000_000 };
export type Jar = keyof typeof JARS;
export const SIZES = [10, 100, 1000];
export const HANDFULS = 100;

/** The handfuls of `size` balls, each from the whole jar: true for a full ball. In a handful none is put back. */
export function handfuls(size: number, jar: Jar): boolean[][] {
  const next = random(size + (jar === "small" ? 1 : 2));
  return Array.from({ length: HANDFULS }, () => {
    let full = Math.round(HIDDEN * JARS[jar]), left = JARS[jar];
    return Array.from({ length: size }, () => {
      const drawn = next() * left < full;
      if (drawn) full--;
      left--;
      return drawn;
    });
  });
}
export const share = (balls: readonly boolean[]): number => balls.filter(Boolean).length / balls.length;

// The crowd: nobody knows anything, and somebody seems to.
export const TOSSES = 10;
export const AGAIN = 100;
export interface Crowd {
  /** The tosses: true for heads. */
  coin: boolean[];
  /** For each person, which tosses were guessed. */
  right: boolean[][];
  /** The new tosses the best one guesses. */
  again: boolean[];
}
export function crowd(people: number, seed: number): Crowd {
  const next = random(seed), side = () => next() < 0.5;
  const coin = Array.from({ length: TOSSES }, side);
  const right = Array.from({ length: people }, () => coin.map((up) => side() === up));
  return { coin, right, again: Array.from({ length: AGAIN }, () => side() === side()) };
}
/** After so many tosses: the most anybody has guessed, and who has. */
export function lead(right: readonly boolean[][], tosses: number): { most: number; who: number[] } {
  const scores = right.map((person) => person.slice(0, tosses).filter(Boolean).length), most = Math.max(...scores);
  return { most, who: scores.flatMap((score, i) => (score === most ? [i] : [])) };
}

// The penguins of the first lesson, taken here for all the penguins there are.
export interface Penguin {
  flipper: number;
  /** 0 Adelie, 1 gentoo. */
  species: number;
  island: string;
}
export const PENGUINS: Penguin[] = Object.entries(penguins.lengths).flatMap(([island, groups]) =>
  Object.entries(groups).flatMap(([name, lengths]) => lengths.map((flipper) => ({ flipper, species: name === "Gentoo" ? 1 : 0, island }))));
/** The rules in the race: from this length on, gentoo. */
export const THRESHOLDS = Array.from({ length: 64 }, (_, i) => 170 + i);
/** The share of the penguins each threshold gets wrong. */
export const errors = (group: readonly Penguin[]): number[] =>
  THRESHOLDS.map((t) => group.filter(({ flipper, species }) => (flipper >= t ? 1 : 0) !== species).length / group.length);
export const TRUE_ERRORS = errors(PENGUINS);

/** `size` penguins drawn one at a time from all of them, or from one island: the same one can come again. */
export function drawn(size: number, seed: number, island?: string): Penguin[] {
  const from = island ? PENGUINS.filter((penguin) => penguin.island === island) : PENGUINS, next = random(seed);
  return Array.from({ length: size }, () => from[Math.floor(next() * from.length)]);
}
/** The threshold with the fewest errors, the lowest if several tie; how far each error seen is from the true one, at most. */
export function chosen(seen: readonly number[]): { best: number; worst: number } {
  return { best: seen.indexOf(Math.min(...seen)), worst: Math.max(...seen.map((error, i) => Math.abs(error - TRUE_ERRORS[i]))) };
}

// The days of the bikes: the rule says, every day, "at least 10,000 today".
export const LEAST = 10_000;
export const WINDOW = 30;
/** The 365 days: the bikes rented, or null when the service did not run. */
export const BIKES: (number | null)[] = days.bikes;
/** The places, among the 365, of the days on which the service ran. */
export const RUNNING = BIKES.flatMap((bikes, day) => (bikes === null ? [] : [day]));
export const isWrong = (day: number): boolean => BIKES[day]! < LEAST;
export const wrongShare = (days: readonly number[]): number => days.filter(isWrong).length / days.length;
export const FIRST_DAY = days.from;

/** 30 days of service in a row, from the one numbered `first`. */
export const inARow = (first: number): number[] => RUNNING.slice(first, first + WINDOW);
/** 30 different days, by lot among all of them. */
export function atRandom(seed: number): number[] {
  const next = random(seed), left = [...RUNNING];
  return Array.from({ length: WINDOW }, () => left.splice(Math.floor(next() * left.length), 1)[0]);
}
