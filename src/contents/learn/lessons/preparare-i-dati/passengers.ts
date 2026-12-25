// The passengers of the Titanic, gaps included, and the draws of who is learnt from. Pure.
import file from "./data/passengers.json" with { type: "json" };

export type Port = "S" | "C" | "Q";
export interface Passenger {
  class: number;
  woman: number;
  age: number | null;
  siblings: number;
  parents: number;
  fare: number | null;
  port: Port | null;
  cabin: number;
  survived: number;
}
const { columns } = file;
export const ALL: Passenger[] = columns.survived.map((survived, i) => ({
  class: columns.class[i], woman: columns.woman[i], age: columns.age[i], siblings: columns.siblings[i], parents: columns.parents[i],
  fare: columns.fare[i], port: columns.port[i] as Port | null, cabin: columns.cabin[i], survived,
}));
/** The known ages, and the median of the known ages of whoever is like a passenger: the same class and sex. */
export const known = (people: readonly Passenger[]): number[] => people.flatMap(({ age }) => age ?? []);
export const groupOf = (passenger: Pick<Passenger, "class" | "woman">): string => `${passenger.class}${passenger.woman}`;

/** Lehmer's generator, with the numbers of Park and Miller: the same list of numbers between 0 and 1 for the same seed. */
export function random(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}
