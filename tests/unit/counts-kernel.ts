// The counts of the lesson "Il trucco del kernel" that take too long for a unit test: a thousand draws of the penguins,
// and a second thousand to see how much a number moves. Run it after a change of the lesson's samples.ts or penguins:
// node tests/unit/counts-kernel.ts (about half an hour, on four processors). It writes the JSON beside it.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import * as curved from "../../src/contents/learn/lessons/kernel/samples.ts";
import * as line from "../../src/contents/learn/lessons/svm/samples.ts";

const DRAWS = 1000, CLOSE = 1e-5, HELPERS = 4;
const at = (values: number[], q: number) => [...values].sort((a, b) => a - b)[Math.round(q * (values.length - 1))];
const spread = (values: number[]) => [0.1, 0.5, 0.9].map((q) => Number(at(values, q).toPrecision(5)));
const middle = (values: number[]) => Number(line.mean(values).toFixed(3));

/** Male or female: from bill and mass, where the straight border fails, and from the mass and the depth of the bill, as in the lesson of the SVM. */
const TASKS = { bill: curved.SEX, depth: line.SEX };
type Row = { straight: number; logistic: number; bell: number; gamma: number; price: number; hold: number };
/** The same draw for the three; each chooses its own knobs, afresh, on the hundred: thirteen values for the two straight borders, thirty-six pairs for the bell. */
function race(cases: line.Cases, seed: number): Row {
  const drawn = line.draw(cases, 100, seed), { seen, rest } = line.rescale(drawn.seen, drawn.rest);
  const svm = (some: line.Cases, price: number) => line.widest(some, price, CLOSE), curve = (some: line.Cases, price: number) => line.logistic(some, 1 / price);
  const [straight, logistic] = [svm, curve].map((fit) => line.mistakes(fit(seen, line.PRICES[line.lowest(line.validate(drawn.seen, fit))]), rest));
  // (With equal mistakes the lower gamma, then the lower C.)
  const aside = curved.validate(drawn.seen).flat(), best = line.lowest(aside), gamma = curved.GAMMAS[Math.floor(best / curved.PRICES.length)], price = curved.PRICES[best % curved.PRICES.length];
  const border = curved.learn(seen, curved.bellOf(gamma), price);
  return { straight, logistic, bell: curved.mistakes(border, rest), gamma, price, hold: border.points.length };
}

if (!isMainThread) {
  const { seeds } = workerData as { seeds: number[] };
  for (const seed of seeds) parentPort!.postMessage({ seed, rows: Object.values(TASKS).map((cases) => race(cases, seed)) });
} else {
  const all: Row[][] = [];
  await Promise.all(Array.from({ length: HELPERS }, (_, k) => new Promise<void>((done, fail) => {
    const seeds = Array.from({ length: 2 * DRAWS }, (_, i) => i + 1).filter((seed) => seed % HELPERS === k);
    new Worker(new URL(import.meta.url), { workerData: { seeds } }).on("message", ({ seed, rows }) => (all[seed - 1] = rows)).on("error", fail).on("exit", () => done());
  })));
  const sum = (rows: Row[]) => {
    const of = (key: keyof Row) => rows.map((row) => row[key]), key = ["straight", "logistic", "bell"] as const;
    return {
      ...Object.fromEntries(key.map((name) => [name, spread(of(name))])) as Record<(typeof key)[number], number[]>, means: key.map((name) => middle(of(name))),
      /** How often the bell makes fewer mistakes than the straight SVM, and as many. */
      bellWins: rows.filter(({ bell, straight }) => bell < straight).length, ties: rows.filter(({ bell, straight }) => bell === straight).length,
      /** How many more mistakes the bell makes than the straight SVM: at worst, and in how many draws five or more. */
      worst: Math.max(...rows.map(({ bell, straight }) => bell - straight)), fiveMore: rows.filter(({ bell, straight }) => bell - straight >= 5).length,
      /** Between the two on the same draw, and between two draws of the same one. */
      apart: middle(rows.map(({ bell, straight }) => Math.abs(bell - straight))), draw: middle(rows.slice(1).map(({ bell }, i) => Math.abs(bell - rows[i].bell))),
      gamma: spread(of("gamma")), price: spread(of("price")), hold: spread(of("hold")),
    };
  };
  const sets = [0, DRAWS].map((from) => Object.fromEntries(Object.keys(TASKS).map((name, i) => [name, sum(all.slice(from, from + DRAWS).map((rows) => rows[i]))])));
  writeFileSync(resolve(import.meta.dirname, "counts-kernel.json"), `${JSON.stringify({ sets }, null, 1)}\n`);
}
