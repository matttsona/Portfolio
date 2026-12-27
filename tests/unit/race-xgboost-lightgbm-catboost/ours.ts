// The lesson's own program in the race, called by race.py: node ours.ts <job file>. The job says the table, the rows of
// each part and the settings; the answer, on standard output, is what the race keeps.
import { readFileSync } from "node:fs";
import { generator, learned, type Learning, written } from "../../../src/contents/learn/lessons/xgboost-lightgbm-catboost/grow.ts";

interface Job {
  table: string;
  names: number[];
  answer: number;
  training: number[];
  aside: number[];
  fresh: number[];
  settings: Learning;
}
const { table, names, answer, settings, ...parts } = JSON.parse(readFileSync(process.argv[2], "utf-8")) as Job;
const rows = JSON.parse(readFileSync(new URL(table, import.meta.url), "utf-8")).rows as (number | null)[][];
const column = (k: number) => Float64Array.from(rows, (row) => row[k] ?? NaN), y = column(answer), from = performance.now();
const columns = rows[0].slice(0, answer).map((_, k) => (names.includes(k) ? written(column(k), y, parts.training, "before", generator(1)) : column(k)));
const { trees, aside, fresh, last } = learned({ columns, y }, parts, settings);
console.log(JSON.stringify({ trees, aside, fresh, last: last.fresh, seconds: (performance.now() - from) / 1000 }));
