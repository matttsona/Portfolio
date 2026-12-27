// The ideas of the lesson "XGBoost, LightGBM e CatBoost" measured one at a time with its own small program (grow.ts): every
// line below changes one thing in BASE and nothing else. Two tables, forty draws of the rows in two sets of twenty, one
// attempt for each line (nobody looks for its best settings). Too long for a unit test, about twenty minutes:
//   node tests/unit/counts-xgboost-lightgbm-catboost.ts [minutes]     (it goes on from where it stopped)
// It writes the JSON beside it: for each line and draw, trees kept and RMSE on the rows seen, kept aside, never seen.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { generator, learned, type Learning, type Parts, shuffled, type Writing, written } from "../../src/contents/learn/lessons/xgboost-lightgbm-catboost/grow.ts";

export type Name = "rent" | "plant";
export const DRAWS = 40, BASE: Learning = { share: 0.1, trees: 3000, patience: 50, most: 255, price: 1, leaves: 32, growth: "level" };
export interface Idea {
  settings?: Partial<Learning>;
  /** How the city is written, or no city at all; "before" in BASE. */
  city?: Writing | "none";
  /** The other names too (state, site, photo) in the way of the city; "before" in BASE. */
  every?: true;
  /** The photo alone, a name with three values, in this way. */
  photo?: Writing;
  /** The cities dealt again at random among the flats: names that say nothing. */
  dealt?: true;
  /** What stands for a missing number: in BASE nothing, and each question chooses its side. */
  missing?: "smallest" | "middle";
}
export const IDEAS: Record<string, Idea> = {
  base: {},
  "all cuts": { settings: { most: Infinity } },
  "32 intervals": { settings: { most: 32 } },
  "8 intervals": { settings: { most: 8 } },
  "price 0": { settings: { price: 0 } },
  "price 10": { settings: { price: 10 } },
  "price 100": { settings: { price: 100 } },
  "leaf by leaf": { settings: { growth: "leaf" } },
  "same question": { settings: { growth: "same" } },
  "large residuals": { settings: { sample: { top: 0.2, other: 0.1 } } },
  "rows by chance": { settings: { sample: { top: 0, other: 0.3 } } },
  "missing as smallest": { missing: "smallest" },
  "missing as middle": { missing: "middle" },
  "no city": { city: "none" },
  "city from all": { city: "all" },
  "city from the others": { city: "others" },
  "names from the others": { city: "others", every: true },
  "photo names from the others": { photo: "others" },
  "dealt cities, before": { dealt: true },
  "dealt cities, all": { dealt: true, city: "all" },
};
/** On the plant there are no names and nothing is missing. */
export const ideasOf = (name: Name) => Object.keys(IDEAS).filter((idea) => name === "rent" || !/city|cities|names|missing/.test(idea));

export interface Table {
  columns: string[];
  rows: (number | null)[][];
  names?: Record<string, string[]>;
}
export const tableOf = (name: Name) => JSON.parse(readFileSync(resolve(import.meta.dirname, `race-xgboost-lightgbm-catboost/${name}.json`), "utf-8")) as Table;
export function partsOf(n: number, draw: number): Parts {
  const order = shuffled(Array.from({ length: n }, (_, i) => i), generator(draw)), first = Math.floor(0.6 * n), second = Math.floor(0.8 * n);
  return { training: order.slice(0, first), aside: order.slice(first, second), fresh: order.slice(second) };
}
/** Trees, then RMSE seen, aside, fresh. */
export type Result = [number, number, number, number];
export function measure({ columns, rows, names = {} }: Table, draw: number, { settings, city = "before", every, photo = "before", dealt, missing }: Idea): Result {
  const last = columns.length - 1, y = Float64Array.from(rows, (row) => row[last]!), parts = partsOf(rows.length, draw), numbers: ArrayLike<number>[] = [];
  columns.slice(0, last).forEach((name, k) => {
    let column = Float64Array.from(rows, (row) => row[k] ?? NaN);
    if (name === "city") {
      if (city === "none") return;
      if (dealt) column = Float64Array.from(shuffled(column, generator(100 + draw)));
    }
    if (name in names) return numbers.push(written(column, y, parts.training, name === "city" || every ? (city as Writing) : name === "photo" ? photo : "before", generator(1)));
    if (missing) {
      const there = Array.from(parts.training, (row) => column[row]).filter((value) => !Number.isNaN(value)).sort((a, b) => a - b);
      const instead = missing === "smallest" ? -1 : there[there.length >> 1];
      column = column.map((value) => (Number.isNaN(value) ? instead : value));
    }
    numbers.push(column);
  });
  const { trees, seen, aside, fresh } = learned({ columns: numbers, y }, parts, { ...BASE, ...settings });
  const digits = (value: number) => Math.round(value * 1e4) / 1e4;
  return [trees, digits(seen), digits(aside), digits(fresh)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = resolve(import.meta.dirname, "counts-xgboost-lightgbm-catboost.json"), until = Date.now() + Number(process.argv[2] ?? 1e6) * 60_000;
  const results: Record<string, Result> = existsSync(out) ? JSON.parse(readFileSync(out, "utf-8")) : {};
  for (let draw = 1; draw <= DRAWS; draw++) for (const name of ["rent", "plant"] as const) {
    const table = tableOf(name);
    for (const idea of ideasOf(name)) {
      const key = `${name} / ${idea} / ${draw}`;
      if (results[key]) continue;
      if (Date.now() > until) {
        console.log("to go on:", key);
        process.exit(1);
      }
      results[key] = measure(table, draw, IDEAS[idea]);
      writeFileSync(out, `{\n${Object.entries(results).map(([one, result]) => `  ${JSON.stringify(one)}: ${JSON.stringify(result)}`).join(",\n")}\n}\n`);
    }
  }
  console.log("done");
}
