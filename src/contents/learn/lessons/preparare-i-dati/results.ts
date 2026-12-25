// The errors of every chain in every draw (data/results.json, worked out by chain.ts), and how two chains compare. Pure.
import file from "./data/results.json" with { type: "json" };
import { mean } from "./model.ts";

export const METHODS = ["knn", "tree"] as const, GAPS = ["median", "group", "flag"] as const, WORDS = ["out", "order", "hot"] as const, SCALINGS = ["none", "minmax", "standard", "quartiles"] as const;
export type Method = (typeof METHODS)[number];
export type Gaps = (typeof GAPS)[number];
export type Words = (typeof WORDS)[number];
export type Scale = (typeof SCALINGS)[number];

/** How many passengers each draw leaves out: the errors are out of these. */
export const OUT = 309;
export const errors = (method: Method, gaps: Gaps, words: Words, scale: Scale): number[] => (file.chains as Record<string, number[]>)[`${method} ${gaps} ${words} ${scale}`];
/** The same chain (the group's median, yes or no, standard scale) with its numbers learnt in the right place, on everybody, and on the answer. */
export const leaks: Record<Method, Record<"training" | "everybody" | "answer", number[]>> = file.leaks;
/** In how many draws `a` makes fewer errors than `b`, more, and as many. */
export function duel(a: readonly number[], b: readonly number[]): { fewer: number; more: number; same: number } {
  const count = (sign: number) => a.filter((value, i) => Math.sign(value - b[i]) === sign).length;
  return { fewer: count(-1), more: count(1), same: count(0) };
}
export const average = (all: readonly number[]) => mean(all);
