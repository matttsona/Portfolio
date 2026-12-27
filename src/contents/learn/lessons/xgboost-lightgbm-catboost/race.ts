// The race as the page reads it: the errors of every draw, from the saved output of race.py (tests/unit/race-xgboost-lightgbm-catboost).
import saved from "./data/race.json" with { type: "json" };

export const WAYS = ["xgboost", "lightgbm", "catboost", "sklearn", "ours"] as const;
export type Way = (typeof WAYS)[number];
export type Mode = "default" | "tuned";
export type Table = "rent" | "plant";
export const errorsOf = (table: Table, mode: Mode): Record<Way, number[]> => saved[table][mode];
export const DRAWS = saved.rent.default.ours.length;

export function middle(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b), half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}
/** From the lowest error to the highest: of the middle draw, or of one draw. */
export function ranked(errors: Record<Way, number[]>, draw?: number): { way: Way; error: number }[] {
  return WAYS.map((way) => ({ way, error: draw === undefined ? middle(errors[way]) : errors[way][draw] })).sort((a, b) => a.error - b.error);
}
/** In how many draws `one` errs less than `other`. */
export const beats = (errors: Record<Way, number[]>, one: Way, other: Way) => errors[one].filter((error, draw) => error < errors[other][draw]).length;
/** In how many draws each has the lowest error of all. */
export const wins = (errors: Record<Way, number[]>, way: Way) => errors[way].filter((error, draw) => WAYS.every((other) => error <= errors[other][draw])).length;
