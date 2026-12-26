// The counts of the lesson "Perché mettere insieme i modelli funziona" that take too long for a unit test: a thousand
// draws of the days with three models, three hundred with five, two copies of each model, the invented day two thousand
// times; and all of it once more on other draws, to see how much a number moves. Run it after a change of the lesson's
// days.ts, samples.ts or days: node tests/unit/counts-perche-mettere-insieme.ts (about twenty minutes, on eight cores).
// It writes the JSON beside it, and the two files the demos read: data/prova.json and data/coppie.json of the lesson.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { answer, boost } from "../../src/contents/learn/lessons/gradient-boosting/model.ts";
import { forestOf, ofForest } from "../../src/contents/learn/lessons/gradient-boosting/rivals.ts";
import { again, FOLDS, LEARN, NAMES, SEED, sharesFor, trial, type Learnt, type Trial } from "../../src/contents/learn/lessons/perche-mettere-insieme/days.ts";
import { type Base, correlation, gather, generator, lowest, mean, meanSquare, mix, rmse, type Way } from "../../src/contents/learn/lessons/perche-mettere-insieme/samples.ts";

export const THREE = 1000, FIVE = 300, COPIES = 50;
/** What the validation chooses among for the last two: the columns of each question; the questions in a row, and how many trees. */
export const TRIED = [1, 2, 3, 4], DEPTHS = [2, 3, 4, 5], MOST = 300, SHARE = 0.1, TREES = 100;
type Given = Pick<Learnt, "own" | "aside"> & { setting: number[]; given: number[] };

/** The answers of the boosting after each number of trees, on some days. */
function rowsOf(seen: Trial["seen"], days: Trial["seen"], depth: number): number[][] {
  const all: number[][] = [];
  for (const { start, row } of boost(seen, MOST, SHARE, depth)) all.push(row.length ? days.map(({ x }, i) => all.at(-1)![i] + SHARE * answer(row.at(-1)!, x)) : days.map(() => start));
  return all;
}
function heavy({ seen, fresh }: Pick<Trial, "seen" | "fresh">, seed: number): Record<"forest" | "boosting", Given> {
  const truth = seen.map(({ y }) => y), days = [...seen, ...fresh], n = seen.length;
  const forests = TRIED.map(() => truth.map(() => 0)), rows = DEPTHS.map(() => Array.from({ length: MOST + 1 }, () => truth.map(() => 0)));
  for (let fold = 0; fold < FOLDS; fold++) {
    const learning = seen.filter((_, i) => i % FOLDS !== fold), places = truth.map((_, i) => i).filter((i) => i % FOLDS === fold), aside = places.map((i) => seen[i]);
    TRIED.forEach((tried, t) => {
      const forest = forestOf(learning, TREES, tried, seed);
      places.forEach((i) => (forests[t][i] = ofForest(forest, seen[i].x)));
    });
    DEPTHS.forEach((depth, d) => rowsOf(learning, aside, depth).forEach((given, m) => given.forEach((value, k) => (rows[d][m][places[k]] = value))));
  }
  const t = lowest(forests.map((given) => rmse(given, truth))), forest = forestOf(seen, TREES, TRIED[t], seed), trees = days.map(({ x }) => ofForest(forest, x));
  const errors = rows.map((all) => all.map((given) => rmse(given, truth))), d = lowest(errors.map((all) => Math.min(...all))), m = lowest(errors[d]), row = rowsOf(seen, days, DEPTHS[d])[m];
  return {
    forest: { setting: [TRIED[t]], aside: forests[t], own: trees.slice(0, n), given: trees.slice(n) },
    boosting: { setting: [DEPTHS[d], m], aside: rows[d][m], own: row.slice(0, n), given: row.slice(n) },
  };
}

/** Two lists of answers, and their average: how alike their errors are, how far off each is, and the average. */
function pair(a: readonly number[], b: readonly number[], truth: readonly number[]): number[] {
  const [one, two] = [a, b].map((given) => given.map((value, i) => value - truth[i]));
  return [correlation(one, two), rmse(a, truth), rmse(b, truth), rmse(mix([a, b]), truth)];
}
const pairsOf = (n: number) => Array.from({ length: n }, (_, j) => Array.from({ length: j }, (_, i) => [i, j])).flat();

function three(seed: number) {
  const { seen, fresh, models, given } = trial(seed), truth = fresh.map(({ y }) => y), lists = NAMES.map((name) => given[name]), errors = lists.map((list) => rmse(list, truth));
  const picked = lowest(NAMES.map((name) => rmse(models[name].aside, seen.map(({ y }) => y)))), equal = mix(lists);
  const right = sharesFor(NAMES.map((name) => models[name].aside), seen), wrong = sharesFor(NAMES.map((name) => models[name].own), seen);
  const misses = truth.map((y, i) => ({ all: lists.map((list) => list[i] - y), together: equal[i] - y }));
  const copies = NAMES.map((name) => {
    const random = generator(1_000_000 + seed), { setting } = models[name];
    const all = Array.from({ length: COPIES }, () => {
      const copy = LEARN[name](again(seen, random))[setting];
      return fresh.map(({ x }) => copy(x));
    });
    return [...pair(all[0], all[1], truth), rmse(mix(all), truth)];
  });
  return {
    errors, picked: errors[picked], equal: rmse(equal, truth), learnt: rmse(mix(lists, right), truth), wrong: rmse(mix(lists, wrong), truth), right, wrongShares: wrong, copies,
    settings: NAMES.map((name) => models[name].setting + 1), alone: mean(errors.map((error) => error ** 2)), apart: mean(misses.map(({ all, together }) => meanSquare(all.map((miss) => miss - together)))),
    /** Of the new days: where the average is nearer than each of the three, nearer than two of them, and where all miss on the same side. */
    nearest: mean(misses.map(({ all, together }) => +all.every((miss) => Math.abs(together) < Math.abs(miss)))),
    beats: mean(misses.map(({ all, together }) => +(all.filter((miss) => Math.abs(together) < Math.abs(miss)).length >= 2))),
    sameSide: mean(misses.map(({ all }) => +all.every((miss) => miss > 0 === all[0] > 0))),
    days: errors.map((_, m) => mean(misses.map(({ all, together }) => +(Math.abs(together) < Math.abs(all[m]))))),
  };
}
function five(seed: number) {
  const { seen, fresh, models, given } = trial(seed), truth = fresh.map(({ y }) => y), more = heavy({ seen, fresh }, seed);
  const lists = [...NAMES.map((name) => given[name]), more.forest.given, more.boosting.given], aside = [...NAMES.map((name) => models[name].aside), more.forest.aside, more.boosting.aside];
  const shares = sharesFor(aside, seen), top = lowest(aside.map((list) => rmse(list, seen.map(({ y }) => y))));
  return { errors: lists.map((list) => rmse(list, truth)), pairs: pairsOf(5).map(([i, j]) => pair(lists[i], lists[j], truth)), equal: rmse(mix(lists), truth), learnt: rmse(mix(lists, shares), truth), picked: rmse(lists[top], truth), shares, settings: [more.forest.setting, more.boosting.setting].flat() };
}

if (!isMainThread) parentPort!.on("message", ({ kind, seed }: { kind: "three" | "five"; seed: number }) => parentPort!.postMessage({ kind, seed, result: kind === "three" ? three(seed) : five(seed) }));
else {
  const tasks = [...[1, 2].flatMap((set) => Array.from({ length: FIVE }, (_, i) => ({ kind: "five", seed: (set - 1) * THREE + i + 1 }))), ...Array.from({ length: 2 * THREE }, (_, i) => ({ kind: "three", seed: i + 1 }))];
  const found = { three: new Map<number, ReturnType<typeof three>>(), five: new Map<number, ReturnType<typeof five>>() };
  await Promise.all(Array.from({ length: 8 }, () => new Promise<void>((done) => {
    const worker = new Worker(new URL(import.meta.url)), next = () => {
      const task = tasks.shift();
      if (task) worker.postMessage(task);
      else void worker.terminate().then(() => done());
    };
    worker.on("message", ({ kind, seed, result }: { kind: "three" | "five"; seed: number; result: never }) => {
      found[kind].set(seed, result);
      next();
    });
    next();
  })));

  const short = (value: number) => Number(value.toPrecision(5));
  const spread = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return [0.1, 0.5, 0.9].map((q) => short(sorted[Math.round(q * (sorted.length - 1))]));
  };
  const seeds = (set: number, n: number) => Array.from({ length: n }, (_, i) => set * THREE + i + 1);
  /** How alike, the errors of the two and of the average, the gain on the mean of the two errors and on the lower one. */
  const compare = (rows: number[][]) => ({
    alike: spread(rows.map((row) => row[0])), errors: [1, 2].map((k) => spread(rows.map((row) => row[k]))), average: spread(rows.map((row) => row[3])),
    onMean: spread(rows.map((row) => 1 - row[3] / Math.sqrt((row[1] ** 2 + row[2] ** 2) / 2))), onBest: spread(rows.map((row) => 1 - row[3] / Math.min(row[1], row[2]))), wins: rows.filter((row) => row[3] < Math.min(row[1], row[2])).length,
  });
  const each = <T, R>(rows: T[], of: (row: T) => R[], read: (values: R[]) => unknown) => of(rows[0]).map((_, k) => read(rows.map((row) => of(row)[k])));
  const sets = [0, 1].map((set) => {
    const rows = seeds(set, THREE).map((seed) => found.three.get(seed)!), more = seeds(set, FIVE).map((seed) => found.five.get(seed)!);
    const wins = (a: (row: (typeof rows)[0]) => number, b: (row: (typeof rows)[0]) => number) => rows.filter((row) => a(row) < b(row) - 1e-12).length;
    const best = (row: (typeof rows)[0]) => Math.min(...row.errors);
    const moves = (of: (row: (typeof rows)[0]) => number) => spread(rows.slice(1).map((row, i) => Math.abs(of(row) - of(rows[i]))))[1];
    return {
      errors: each(rows, ({ errors }) => errors, spread), picked: spread(rows.map(({ picked }) => picked)), equal: spread(rows.map(({ equal }) => equal)), learnt: spread(rows.map(({ learnt }) => learnt)), wrong: spread(rows.map(({ wrong }) => wrong)),
      right: each(rows, ({ right }) => right, spread), wrongShares: each(rows, ({ wrongShares }) => wrongShares, spread), settings: each(rows, ({ settings }) => settings, spread),
      alone: spread(rows.map(({ alone }) => alone)), apart: spread(rows.map(({ apart }) => apart)), part: spread(rows.map(({ alone, apart }) => apart / alone)),
      nearest: spread(rows.map(({ nearest }) => nearest)), beats: spread(rows.map(({ beats }) => beats)), sameSide: spread(rows.map(({ sameSide }) => sameSide)), days: each(rows, ({ days }) => days, spread),
      wins: { equalBest: wins(({ equal }) => equal, best), equalPicked: wins(({ equal }) => equal, ({ picked }) => picked), learntEqual: wins(({ learnt }) => learnt, ({ equal }) => equal), wrongEqual: wins(({ wrong }) => wrong, ({ equal }) => equal), wrongLearnt: wins(({ wrong }) => wrong, ({ learnt }) => learnt), wrongPicked: wins(({ wrong }) => wrong, ({ picked }) => picked) },
      apartFrom: { learntEqual: spread(rows.map(({ learnt, equal }) => Math.abs(learnt - equal))), equal: moves(({ equal }) => equal) },
      copies: NAMES.map((name, m) => ({ name, ...compare(rows.map(({ copies }) => copies[m])), alone: spread(rows.map(({ errors }) => errors[m])), many: spread(rows.map(({ copies }) => copies[m][4])), manyWins: rows.filter(({ copies, errors }) => copies[m][4] < errors[m]).length, onAlone: spread(rows.map(({ copies, errors }) => 1 - copies[m][4] / errors[m])), twoOnAlone: spread(rows.map(({ copies, errors }) => 1 - copies[m][3] / errors[m])) })),
      five: {
        errors: each(more, ({ errors }) => errors, spread), pairs: pairsOf(5).map(([a, b], k) => ({ a, b, ...compare(more.map(({ pairs }) => pairs[k])) })), equal: spread(more.map(({ equal }) => equal)), learnt: spread(more.map(({ learnt }) => learnt)), picked: spread(more.map(({ picked }) => picked)), shares: each(more, ({ shares }) => shares, spread), settings: each(more, ({ settings }) => settings, spread),
        wins: { equalPicked: more.filter(({ equal, picked }) => equal < picked).length, learntPicked: more.filter(({ learnt, picked }) => learnt < picked).length, learntEqual: more.filter(({ learnt, equal }) => learnt < equal).length },
        apart: spread(more.map(({ learnt, picked }) => Math.abs(learnt - picked))),
      },
    };
  });
  const invented = [0, 2000].map((from) => Object.fromEntries((["line", "stump", "whole"] as Base[]).flatMap((base) => (["alone", "parallel", "row"] as Way[]).map((way) => [`${base} ${way}`, [...gather(base, way, way === "alone" ? 1 : 50, { days: 2000, from })].map(({ bias2, variance }) => [short(bias2), short(variance)])]))));
  const bold = [...gather("stump", "row", 50, { days: 2000, share: 1 })].map(({ bias2, variance }) => [short(bias2), short(variance)]);
  writeFileSync(resolve(import.meta.dirname, "counts-perche-mettere-insieme.json"), `${JSON.stringify({ sets, invented, bold })}\n`);

  // What the demos read: the answers on the lesson's own draw…
  const lesson = resolve(import.meta.dirname, "../../src/contents/learn/lessons/perche-mettere-insieme/data"), own = trial(SEED), more = heavy(own, SEED), three3 = (list: readonly number[]) => list.map((value) => Number(value.toFixed(3)));
  const origin = { source: "https://doi.org/10.24432/C5F62R", licence: "CC BY 4.0", title: "Seoul Bike Sharing Demand" }, lists = [...NAMES.map((name) => own.given[name]), more.forest.given, more.boosting.given];
  writeFileSync(resolve(lesson, "prova.json"), `${JSON.stringify({ ...origin, made: "the answers of the lesson's models on its own draw, thousands of bikes: tests/unit/counts-perche-mettere-insieme.ts", days: own.fresh.map(({ x }) => x), truth: three3(own.fresh.map(({ y }) => y)), given: lists.map(three3), seen: three3(own.seen.map(({ y }) => y)), own: NAMES.map((name) => three3(own.models[name].own)), aside: NAMES.map((name) => three3(own.models[name].aside)) })}\n`);
  // …and the pairs, over many draws.
  const pairs = [...sets[0].five.pairs.map(({ a, b, alike, onMean, onBest, wins }) => ({ a, b, alike, onMean, onBest, wins, draws: FIVE })), ...sets[0].copies.map(({ alike, onMean, onBest, wins }, m) => ({ a: m, b: m, alike, onMean, onBest, wins, draws: THREE }))];
  writeFileSync(resolve(lesson, "coppie.json"), `${JSON.stringify({ ...origin, made: "how alike the errors of two models are, and the gain of their average, over many draws: tests/unit/counts-perche-mettere-insieme.ts", pairs })}\n`);
}
