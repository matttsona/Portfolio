// The counts of the lesson "K-means su tanti dati" that take too long for a unit test: two hundred cities and two hundred draws on the
// painting, and as many again twice, to see how much a number moves. Run it after a change of the lesson's model, runs, rivals, samples or data:
// node tests/unit/counts-k-means-tanti-dati.ts (about half an hour). It writes the JSON beside it.
// With "all" and a folder, it also writes there the totals of every draw, for a check by another program; with the names of some
// jobs after the folder, it does only those again, and takes the others from there.
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";
import type { Point } from "../../src/contents/learn/lessons/k-means-tanti-dati/model.ts";
import { eMeansFor, miniBatches, plusStart, randomStart, richStart, sampledStart, seedOf, SOME, upTo } from "../../src/contents/learn/lessons/k-means-tanti-dati/rivals.ts";
import { batches, draws, judge, kMeans, type Parts, plusPlus, sampleOf } from "../../src/contents/learn/lessons/k-means-tanti-dati/runs.ts";
import { city, COLOURS, pixelsOf, QUARTERS, sorted, VILLAGES } from "../../src/contents/learn/lessons/k-means-tanti-dati/samples.ts";

const DRAWS = 200, SETS = [1, 201, 401], NEAR = 3, here = import.meta.dirname;
const painting = () => pixelsOf(JSON.parse(readFileSync(resolve(here, "../../src/contents/learn/lessons/k-means-tanti-dati/data/painting.json"), "utf-8")).pixels);
type Totals = Record<string, number>;

/** One draw: the total on all the points of every rival, by name; "read …": the points it has read, in passes over the data. */
function race(points: Point[], k: number, draw: number, middles?: Point[]): Totals {
  const n = points.length, out: Totals = {}, add = (name: string, centres: Point[] | undefined) => centres && (out[name] = judge(points, centres).total);
  const whole = (name: string, start: Point[], cost: number) => {
    for (const passes of [1, 3, 10, 25]) add(`${name} ${passes}`, cost === passes * n ? start : upTo(kMeans(points, start), passes * n, cost)?.centres);
    const end = upTo(kMeans(points, start), Infinity, cost)!;
    add(`${name} end`, end.centres);
    out[`read ${name}`] = end.read / n;
  };
  const random = randomStart(points, k, draw), plus = plusStart(points, k, draw), some = sampledStart(points, k, draw);
  add("start random", random);
  add("start plus", plus);
  add("start some", some.centres);
  whole("k-means random", random, 0);
  whole("k-means plus", plus, n);
  // The start of scikit-learn: 2 + ln k tries for each centre.
  const tries = 2 + Math.floor(Math.log(k));
  whole("k-means better", plusPlus(points, k, draws(draw + seedOf.better), tries), tries * n);
  // Five starts, the lowest total kept.
  const five = [plus, ...[1, 2, 3, 4].map((again) => plusStart(points, k, draw + 10_000 * again))].map((start) => upTo(kMeans(points, start), Infinity, n)!);
  out["k-means five"] = Math.min(...five.map(({ centres }) => judge(points, centres).total));
  out["read k-means five"] = five.reduce((sum, { read }) => sum + read, 0) / n;
  for (const passes of [0.1, 1, 3, 10]) {
    add(`batch random ${passes}`, upTo(miniBatches(points, random, draw), passes * n)?.centres);
    add(`batch some ${passes}`, upTo(miniBatches(points, some.centres, draw), passes * n, some.cost)?.centres);
    add(`e ${passes}`, upTo(eMeansFor(points, random, draw, passes))?.centres);
  }
  for (const size of [16, 256, 1024]) for (const passes of [1, 3]) add(`batch of ${size} ${passes}`, upTo(miniBatches(points, some.centres, draw, size), passes * n, some.cost)?.centres);
  // One part at a time: the two together are e-means, neither of them the plain means of its same handfuls.
  const parts: Record<string, Parts> = { neither: { slow: "mean", revive: false }, fade: { revive: false }, revive: { slow: "mean" }, open: { close: false }, even: { slow: false }, size: { revive: "size" } };
  for (const passes of [1, 3]) for (const name in parts) add(`only ${name} ${passes}`, upTo(eMeansFor(points, random, draw, passes, parts[name]))?.centres);
  for (const passes of [1, 3]) add(`stopped ${passes}`, upTo(eMeansFor(points, random, draw, 10), passes * n)?.centres);
  for (const each of [SOME, 100, 300]) {
    const few = sampleOf(points, each * k, draws(draw + seedOf.few)), end = upTo(kMeans(few, plusPlus(few, k, draws(draw + seedOf.fewStart))), Infinity, few.length)!;
    add(`sample ${each * k}`, end.centres);
    out[`read sample ${each * k}`] = end.read / n;
  }
  if (middles) add("true", upTo(kMeans(points, middles))!.centres);
  return out;
}
/** The points in the order of the file, against the same mixed. */
function order(points: Point[], k: number, draw: number): Totals {
  const n = points.length, out: Totals = {}, random = randomStart(points, k, draw);
  for (const passes of [1, 3]) {
    const add = (name: string, run: ReturnType<typeof upTo>) => (out[`${name} ${passes}`] = judge(points, run!.centres).total);
    add("batch mixed", upTo(miniBatches(points, random, draw), passes * n));
    add("batch file", upTo(batches(points, random, 64, null), passes * n));
    add("e mixed", upTo(eMeansFor(points, random, draw, passes)));
    add("e file", upTo(eMeansFor(points, random, draw, passes, { inOrder: true })));
    add("only fade file", upTo(eMeansFor(points, random, draw, passes, { inOrder: true, revive: false })));
    add("only revive file", upTo(eMeansFor(points, random, draw, passes, { inOrder: true, slow: "mean" })));
  }
  return out;
}
/** Three villages far from the city: how many have a centre within a kilometre. */
function villages(draw: number, far: number): Totals {
  const { points } = city(draw, far), n = points.length, k = QUARTERS + VILLAGES.length, random = randomStart(points, k, draw), some = sampledStart(points, k, draw), out: Totals = {};
  const add = (name: string, run: ReturnType<typeof upTo>) => {
    out[name] = VILLAGES.filter((village) => run!.centres.some((c) => Math.hypot(c[0] - village[0], c[1] - village[1]) < 1)).length;
    out[`total ${name}`] = judge(points, run!.centres).total;
  };
  add("k-means random", upTo(kMeans(points, random)));
  add("k-means plus", upTo(kMeans(points, plusStart(points, k, draw))));
  for (const passes of [1, 3, 10]) {
    add(`batch random ${passes}`, upTo(miniBatches(points, random, draw), passes * n));
    add(`batch some ${passes}`, upTo(miniBatches(points, some.centres, draw), passes * n, some.cost));
    add(`e ${passes}`, upTo(eMeansFor(points, random, draw, passes)));
    add(`e size ${passes}`, upTo(eMeansFor(points, random, draw, passes, { revive: "size" })));
    add(`e still ${passes}`, upTo(eMeansFor(points, random, draw, passes, { revive: false })));
  }
  const few = sampleOf(points, SOME * k, draws(draw + seedOf.few));
  add("sample", upTo(kMeans(few, plusPlus(few, k, draws(draw + seedOf.fewStart)))));
  return out;
}
/** What the race leaves out: mini-batch k-means from the start of scikit-learn; e-means planned for three passes and looked at before its end, as in the demo. */
function more(points: Point[], k: number, draw: number): Totals {
  const n = points.length, out: Totals = {}, rich = richStart(points, k, draw), random = randomStart(points, k, draw);
  for (const passes of [1, 3, 10]) out[`batch rich ${passes}`] = judge(points, upTo(miniBatches(points, rich.centres, draw), passes * n, rich.cost)!.centres).total;
  for (const passes of [0.1, 1]) out[`planned ${passes}`] = judge(points, upTo(eMeansFor(points, random, draw, 3), passes * 1.03 * n)!.centres).total;
  return out;
}
/** The city with its quarters nearly touching: the parts of e-means again. */
function near(draw: number): Totals {
  const { points, middles } = city(draw, 0, NEAR), random = randomStart(points, QUARTERS, draw), out: Totals = {};
  const parts: Record<string, Parts> = { neither: { slow: "mean", revive: false }, fade: { revive: false }, revive: { slow: "mean" }, both: {} };
  for (const name in parts) out[name] = judge(points, upTo(eMeansFor(points, random, draw, 3, parts[name]))!.centres).total;
  out.true = judge(points, upTo(kMeans(points, middles))!.centres).total;
  out["k-means plus"] = judge(points, upTo(kMeans(points, plusStart(points, QUARTERS, draw)))!.centres).total;
  out["e 10"] = judge(points, upTo(eMeansFor(points, random, draw, 10))!.centres).total;
  return out;
}

const JOBS: Record<string, (draw: number) => Totals> = {
  city: (draw) => {
    const { points, middles } = city(draw);
    return race(points, QUARTERS, draw, middles);
  },
  painting: ((pixels: Point[]) => (draw: number) => race(pixels, COLOURS, draw))(painting()),
  "city order": (draw) => order(sorted(city(draw)), QUARTERS, draw),
  "painting order": ((pixels: Point[]) => (draw: number) => order(pixels, COLOURS, draw))(painting()),
  "city more": (draw) => more(city(draw).points, QUARTERS, draw),
  "painting more": ((pixels: Point[]) => (draw: number) => more(pixels, COLOURS, draw))(painting()),
  "city near": near,
  "villages 20": (draw) => villages(draw, 20),
  "villages 100": (draw) => villages(draw, 100),
};

const at = (values: number[], q: number) => [...values].sort((a, b) => a - b)[Math.round(q * (values.length - 1))];
const spread = (values: number[]) => [0.1, 0.5, 0.9].map((q) => Number(at(values, q).toPrecision(5)));
/** Totals as % above the lowest: of that draw for the cities, which are all different; of all the draws for the painting, which is one. */
function sum(rows: Totals[], lowest: (row: Totals) => number) {
  const out: Record<string, number[]> = {};
  for (const name in rows[0]) out[name] = spread(rows.map((row) => (name.startsWith("read ") ? row[name] : 100 * (row[name] / lowest(row) - 1))));
  return out;
}
const totalsIn = (row: Totals) => Object.entries(row).flatMap(([name, value]) => (name.startsWith("read ") ? [] : [value]));

const [, , job, folder, ...again] = process.argv;
if (job && job !== "all") {
  // One job of one set, in a process of its own: "city 1".
  const [, name, from] = job.match(/^(.+) (\d+)$/)!;
  console.log(JSON.stringify(Array.from({ length: DRAWS }, (_, i) => JOBS[name](Number(from) + i))));
} else {
  // The three sets side by side.
  const run = promisify(execFile), rows: Record<string, Totals[][]> = again.length ? JSON.parse(readFileSync(resolve(folder, "rows.json"), "utf-8")) : {};
  for (const name in JOBS) if (!again.length || again.includes(name)) rows[name] = await Promise.all(SETS.map(async (from) => JSON.parse((await run(process.execPath, [import.meta.filename, `${name} ${from}`], { maxBuffer: 1e9 })).stdout)));
  if (folder) writeFileSync(resolve(folder, "rows.json"), JSON.stringify(rows));
  const best = Math.min(...rows.painting.flat().flatMap(totalsIn)), own = (row: Totals) => Math.min(...totalsIn(row));
  const wins = (sets: Totals[][], a: string, b: string) => sets.map((set) => set.filter((row) => row[a] < row[b]).length);
  const pairs = [["e 1", "k-means random end"], ["e 1", "k-means plus end"], ["e 1", "k-means better end"], ["e 1", "k-means five"], ["e 3", "k-means plus end"], ["e 3", "k-means better end"], ["e 3", "k-means five"], ["k-means five", "e 3"], ["k-means five", "e 10"], ["e 0.1", "batch some 0.1"], ["e 0.1", "batch random 0.1"], ["e 1", "batch some 1"], ["e 1", "e 3"], ["e 1", "stopped 1"], ["only open 1", "e 1"], ["only open 3", "e 3"], ["batch some 10", "k-means plus end"], ["sample 2000", "batch some 1"], ["sample 1600", "batch some 1"]];
  const report = {
    draws: DRAWS, sets: SETS, best,
    city: rows.city.map((set) => sum(set, own)),
    painting: rows.painting.map((set) => sum(set, () => best)),
    wins: { city: Object.fromEntries(pairs.map(([a, b]) => [`${a} < ${b}`, wins(rows.city, a, b)])), painting: Object.fromEntries(pairs.map(([a, b]) => [`${a} < ${b}`, wins(rows.painting, a, b)])) },
    /** Beside the lowest total of the same city in the race; of the painting, the lowest of all. */
    order: { city: rows["city order"].map((set, s) => sum(set.map((row, i) => ({ ...row, lowest: own(rows.city[s][i]) })), ({ lowest }) => lowest)), painting: rows["painting order"].map((set) => sum(set, () => best)) },
    /** Beside the same lowest totals. */
    more: { city: rows["city more"].map((set, s) => sum(set.map((row, i) => ({ ...row, lowest: Math.min(own(rows.city[s][i]), own(row)) })), ({ lowest }) => lowest)), painting: rows["painting more"].map((set) => sum(set, () => best)) },
    /** Quarters in 3 km by 3 instead of 10 by 10. */
    near: rows["city near"].map((set) => sum(set, own)),
    villages: Object.fromEntries([20, 100].map((far) => [far, rows[`villages ${far}`].map((set) => Object.fromEntries(Object.keys(set[0]).filter((name) => !name.startsWith("total ")).map((name) => [name, set.reduce((all, row) => all + row[name], 0)])))])),
  };
  writeFileSync(resolve(here, "counts-k-means-tanti-dati.json"), `${JSON.stringify(report, null, 1)}\n`);
}
