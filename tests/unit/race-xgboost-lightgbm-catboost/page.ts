// What the page shows of the race, from race.json: for each table and way, the error of every draw. Run it after race.py:
// node page.ts writes data/race.json of the lesson; the unit test checks that the two still agree.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export interface Raced {
  fresh: number;
  aside: number | null;
  trees: number;
  seconds: number;
}
export const { results } = JSON.parse(readFileSync(resolve(import.meta.dirname, "race.json"), "utf-8")) as { results: Record<string, Raced> };
export const WAYS = ["xgboost", "lightgbm", "catboost", "sklearn", "ours"] as const, TABLES = ["rent", "plant"] as const, DRAWS = 20, ATTEMPTS = 10;
export type Way = (typeof WAYS)[number];
export type Table = (typeof TABLES)[number];
/** The ten attempts of a draw, and the one with the lowest error on the rows kept aside. */
export const attempts = (table: Table, way: Way, draw: number): Raced[] => Array.from({ length: ATTEMPTS }, (_, attempt) => results[`${table} / tuned / ${way} / ${draw} / ${attempt}`]);
export const chosen = (all: Raced[]): Raced => all.reduce((best, one) => (one.aside! < best.aside! ? one : best));
const draws = Array.from({ length: DRAWS }, (_, draw) => draw);
const ABOUT = {
  source: "https://doi.org/10.24432/C5X623", licence: "CC BY 4.0",
  made: "RMSE of five programs on twenty draws of two tables, the rents ($) and the hours of a power plant (MW; https://doi.org/10.24432/C5002N, CC BY 4.0), by tests/unit/race-xgboost-lightgbm-catboost/race.py",
};
export const forPage = () => ({ ...ABOUT, ...Object.fromEntries(TABLES.map((table) => {
  const digits = table === "rent" ? 1 : 3, short = (value: number) => Number(value.toFixed(digits)), each = (one: (way: Way) => number[]) => Object.fromEntries(WAYS.map((way) => [way, one(way)]));
  return [table, {
    default: each((way) => draws.map((draw) => short(results[`${table} / default / ${way} / ${draw}`].fresh))),
    tuned: each((way) => draws.map((draw) => short(chosen(attempts(table, way, draw)).fresh))),
  }];
})) });
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = JSON.stringify(forPage(), null, 1).replace(/\n\s+(?=[\d\]])/g, " ");
  writeFileSync(resolve(import.meta.dirname, "../../../src/contents/learn/lessons/xgboost-lightgbm-catboost/data/race.json"), `${text}\n`);
}
