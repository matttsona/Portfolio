// How long the lesson's own program takes for a tree, with more or fewer intervals and rows: node times.ts, on one
// processor, seven rounds one after the other (the order of the settings turns at each round). It writes times-ideas.json:
// ms for each tree, over a hundred trees. Measured, not counted: another computer gives other numbers.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { generator, learning, type Learning, prepare, written } from "../../../src/contents/learn/lessons/xgboost-lightgbm-catboost/grow.ts";
import { BASE, partsOf, tableOf } from "../counts-xgboost-lightgbm-catboost.ts";

const TRIALS: Record<string, Partial<Learning>> = {
  "all cuts": { most: Infinity }, "255 intervals": {}, "32 intervals": { most: 32 }, "8 intervals": { most: 8 },
  "leaf by leaf": { growth: "leaf" }, "same question": { growth: "same" }, "30% of the rows": { sample: { top: 0.2, other: 0.1 } },
};
const times: Record<string, number[]> = {}, TREES = 100;
for (let round = 0; round < 8; round++) for (const name of ["rent", "plant"] as const) {
  const { columns, rows, names = {} } = tableOf(name), last = columns.length - 1, y = Float64Array.from(rows, (row) => row[last]!), parts = partsOf(rows.length, 1);
  const data = { y, columns: columns.slice(0, last).map((column, k) => {
    const values = Float64Array.from(rows, (row) => row[k] ?? NaN);
    return column in names ? written(values, y, parts.training, "before", generator(1)) : values;
  }) };
  if (!round) console.log(name, "cuts there are:", prepare(data, parts.training, Infinity).edges.map((edges) => edges.length).join(" + "), "| with 255:", prepare(data, parts.training, 255).edges.map((edges) => edges.length).join(" + "));
  const order = Object.keys(TRIALS);
  for (const trial of [...order.slice(round % order.length), ...order.slice(0, round % order.length)]) {
    let from = 0;
    // (From the first tree on: the intervals are made once, before it.)
    for (const { trees } of learning(data, parts, { ...BASE, ...TRIALS[trial], trees: TREES, patience: TREES })) if (!trees) from = performance.now();
    if (round) (times[`${name} / ${trial}`] ??= []).push(Number(((performance.now() - from) / TREES).toFixed(2)));
  }
}
writeFileSync(resolve(import.meta.dirname, "times-ideas.json"), `{\n${Object.entries(times).map(([key, all]) => `  ${JSON.stringify(key)}: ${JSON.stringify(all)}`).join(",\n")}\n}\n`);
for (const [key, all] of Object.entries(times)) console.log(key, Math.min(...all), "–", Math.max(...all), "ms");
