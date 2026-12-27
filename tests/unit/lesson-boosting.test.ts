// The lesson "Gradient boosting": its trees and its rounds against the same things worked out another way, and the
// numbers in its two texts against the code.
// The averages over a hundred divisions take some minutes: their errors are kept in tests/fixtures/boosting-draws.json,
// and the first is done again here. All of them, and the file written anew: BOOSTING=all node --test <this file>
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { all, dry, parts, RAIN, SNOW, type Parts } from "../../src/contents/learn/lessons/gradient-boosting/days.ts";
import { fitLine, onLine } from "../../src/scripts/learn/kit/least-squares.ts";
import { bestCut } from "../../src/scripts/learn/kit/trees/cut.ts";
import * as model from "../../src/contents/learn/lessons/gradient-boosting/model.ts";
import { DEPTHS, drawParts, forestOf, forestTree, MOST, ofForest, PATIENCE, rivals, SHARES, type Name } from "../../src/contents/learn/lessons/gradient-boosting/rivals.ts";
import { bestQuestion, type Passenger } from "../../src/scripts/learn/kit/trees/tree.ts";

const { answer, boost, growTree, judge, learn, mean, predict, squares, table } = model;
const lesson = resolve(import.meta.dirname, "../../src/contents/learn/lessons/gradient-boosting");
const near = (a: number, b: number, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const last = <T>(steps: Iterable<T>) => [...steps].at(-1)!;
const six = table(model.x, model.y);

// ---- Another way ----

test("the days: 352, in three parts, and the dry ones", () => {
  assert.deepEqual([all.length, parts.training.length, parts.validation.length, parts.test.length, dry.training.length, dry.validation.length], [352, 212, 70, 70, 141, 52]);
  assert.equal(all.filter(({ x }) => !x[RAIN] && !x[SNOW]).length, 239);
  const seen = [...dry.training, ...dry.validation].map(({ x, y }) => `${Math.round(x[0])} ${Math.round(y)}`);
  for (const { x, y } of six) assert.ok(seen.includes(`${x[0]} ${y}`), `a real day at ${x[0]} degrees`);
});

test("a cut: the one of the lessons on trees, with the variance as the measure", () => {
  const variance = (people: Passenger[]) => {
    const middle = mean(people.map(({ y }) => y));
    return mean(people.map(({ y }) => (y - middle) ** 2));
  };
  for (const days of [six, dry.training, parts.training, parts.training.slice(0, 40)]) {
    const fast = bestCut(days, days.map(({ y }) => y))!, slow = bestQuestion(days, variance);
    assert.deepEqual([fast.k, fast.t], [slow.k, slow.t]);
    near(fast.gain, slow.gain * days.length, 1e-6);
  }
});

test("the rounds: each tree learns the residuals, and the training error never grows", () => {
  for (const [share, depth] of [[0.5, 1], [0.1, 4], [1, 2]]) {
    let before: number[] = [], error = Infinity;
    for (const { start, row, F } of boost(parts.training, 30, share, depth)) {
      if (row.length) {
        const h = growTree(parts.training, parts.training.map(({ y }, i) => y - before[i]), depth);
        assert.deepEqual(h, row.at(-1));
      } else near(start, mean(parts.training.map(({ y }) => y)));
      parts.training.forEach(({ x }, i) => near(F[i], predict(x, start, row, share)));
      const now = squares(parts.training.map(({ y }, i) => y - F[i]));
      assert.ok(now <= error + 1e-9);
      [before, error] = [[...F], now];
    }
  }
});

test("learning with patience: the errors and the lowest point, worked out from the whole run", () => {
  const { training, validation } = parts, steps = [...learn(training, validation, 500, 0.3, 3, 50)], { start, row } = last(boost(training, steps.length - 1, 0.3, 3));
  const errors = steps.map((_, m) => judge(validation, validation.map(({ x }) => predict(x, start, row.slice(0, m), 0.3))).rmse);
  steps.forEach(({ m, error }, i) => (assert.equal(m, i), near(error, errors[i])));
  const { kept, m } = steps.at(-1)!;
  assert.equal(errors.indexOf(Math.min(...errors)), kept);
  assert.equal(m - kept, 50);
});

test("the line of many columns leaves residuals that none of them can explain", () => {
  const line = fitLine(parts.training), residuals = parts.training.map(({ x, y }) => y - onLine(line, x));
  near(residuals.reduce((a, b) => a + b, 0), 0, 1e-6);
  for (let k = 0; k < 7; k++) near(residuals.reduce((sum, r, i) => sum + r * parts.training[i].x[k], 0), 0, 1e-4);
});

const found = rivals(parts), NAMES: Name[] = ["mean", "degrees", "line", "tree", "forest", "boosting"];
const errorsOf = (models: ReturnType<typeof rivals>, days: model.Day[]) => NAMES.map((name) => judge(days, days.map(({ x }) => models[name].answer(x)))).map(({ rmse, mae }) => [rmse, mae]);
test("the answers worked out beforehand are those of the algorithm", () => {
  const kept = JSON.parse(readFileSync(resolve(lesson, "data/prova.json"), "utf-8"));
  for (const name of ["line", "tree", "forest", "boosting"] as const) assert.deepEqual(kept[name], parts.test.map(({ x }) => Number(found[name].answer(x).toFixed(4))));
});

const file = resolve(import.meta.dirname, "../fixtures/boosting-draws.json");
const divided = (seed: number) => {
  const drawn: Parts = drawParts(all, seed);
  return errorsOf(rivals(drawn), drawn.test).map((pair) => pair.map((value) => Number(value.toFixed(4))));
};
if (process.env.BOOSTING === "all") writeFileSync(file, `${JSON.stringify(Array.from({ length: 100 }, (_, i) => divided(i + 1)))}\n`);
/** For each division, the RMSE and the MAE of each of NAMES. */
const draws: number[][][] = JSON.parse(readFileSync(file, "utf-8"));
test("the errors kept for the averages: the first division, done again", () => {
  assert.equal(draws.length, 100);
  assert.deepEqual(divided(1), draws[0]);
});

// ---- The numbers in the texts ----

const textOf = (locale: "it" | "en") => readFileSync(resolve(lesson, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("’", "'").replace(/[“”«»]/g, '"');
const said = (it: string[], en: string[]) => {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
};
const point = (n: number, digits = 2) => n.toFixed(digits).replace("-", "−");
const comma = (n: number, digits = 2) => point(n, digits).replace(".", ",");

test("the texts: the six days by hand", () => {
  assert.deepEqual([model.share, model.trees, model.depth], [0.5, 3, 1]);
  const steps = [...boost(six, 3, 0.5, 1)].map(({ row, F }) => ({ row: [...row], F, left: squares(six.map(({ y }, i) => y - F[i])) }));
  assert.deepEqual(steps.map(({ left }) => left), [380, 177.5, 96.5, 74]);
  assert.deepEqual(steps[3].row.map(({ t, no, yes }) => [t, no!.value, yes!.value]), [[1, -15, 3], [10, -6, 3], [30, 1, -5]]);
  assert.deepEqual(steps.map(({ F }) => F[0]), [22, 14.5, 11.5, 12]);
  assert.equal(steps[1].F[2], 23.5);
  const residuals = model.y.map((y) => y - 22), left = (cut: number) => [residuals.filter((_, i) => model.x[i] < cut), residuals.filter((_, i) => model.x[i] >= cut)].reduce((sum, side) => sum + squares(side.map((r) => r - mean(side))), 0);
  assert.deepEqual([residuals, left(1), left(10)], [[-15, -3, 5, 9, 6, -2], 110, 137]);
  said(["−15, −3, 5, 9, 6 e −2", "da 380 a 110", "Con 10 gradi resta 137", "380, 177,5, 96,5, 74", "22 + 0,5 × (−15) + 0,5 × (−6) + 0,5 × 1 = 12"], ["−15, −3, 5, 9, 6 and −2", "from 380 down to 110", "With 10 degrees 137 is left", "380, 177.5, 96.5, 74", "22 + 0.5 × (−15) + 0.5 × (−6) + 0.5 × 1 = 12"]);
});

test("the texts: temperature alone", () => {
  const { training, validation } = dry, runs = [1, 0.3, 0.1].map((share) => [...learn(training, validation, 300, share, 2, Infinity)]), [one, some, little] = runs.map((run) => run.at(-1)!);
  const line = fitLine(training), straight = judge(validation, validation.map(({ x }) => onLine(line, x))).rmse;
  assert.deepEqual([one.kept, some.kept, little.kept], [9, 10, 38]);
  const forest = forestOf(training, 300), whole = [100, 200, 300].map((n) => judge(validation, validation.map(({ x }) => ofForest(forest.slice(0, n), x))).rmse);
  // It does not climb back: it moves by less than a tenth.
  assert.ok(Math.max(...whole) - Math.min(...whole) < 0.1);
  assert.ok(little.error > little.best + 0.5 && runs[2][100].error < 4.2);
  assert.equal(Math.max(...training.map(({ x }) => x[0])), 33.4);
  const { start, row } = last(boost(training, 10, 0.3, 2));
  near(predict([34], start, row, 0.3), predict([45], start, row, 0.3));
  assert.ok(predict([33], start, row, 0.3) < predict([22], start, row, 0.3) - 4);
  said(
    [`da ${comma(runs[1][0].error)} a ${comma(some.best)}`, `si ferma a ${comma(straight)}`, `con 100 alberi è ${comma(runs[1][100].error)}`, `a 9 alberi, con ${comma(one.best)}`, `schizza a ${comma(one.error)}`, `a 10 alberi, con ${comma(some.best)}`, `a 38, con ${comma(little.best)}`, `a 300 alberi è a ${comma(whole[2])}`],
    [`from ${point(runs[1][0].error)} to ${point(some.best)}`, `stops at ${point(straight)}`, `with 100 trees it is ${point(runs[1][100].error)}`, `at 9 trees, with ${point(one.best)}`, `shoots up to ${point(one.error)}`, `at 10 trees, with ${point(some.best)}`, `at 38, with ${point(little.best)}`, `at 300 trees it is at ${point(whole[2])}`],
  );
});

test("the texts: all the columns, and the settings chosen", () => {
  const grid = DEPTHS.flatMap((depth) => SHARES.map((share) => ({ depth, share, ...last(learn(parts.training, parts.validation, MOST, share, depth, PATIENCE)) }))).sort((a, b) => a.best - b.best);
  assert.deepEqual(grid.slice(0, 2).map(({ depth, share, kept }) => [depth, share, kept]), [[4, 0.1, 94], [3, 0.05, 189]]);
  assert.equal(grid.filter(({ best }) => best < 2.15).length, 1);
  assert.deepEqual([grid[2].depth, grid[2].share, point(grid[2].best)], [5, 0.1, point(grid[1].best)]);
  assert.deepEqual([found.tree.chosen, found.forest.chosen, found.boosting.chosen], [{ depth: 6 }, { tried: 2 }, { depth: 4, share: 0.1, trees: 94 }]);
  const stump = Math.min(...grid.filter(({ depth }) => depth === 1).map(({ best }) => best));
  said(
    [`arriva a ${comma(grid[0].best)} con 94 alberi`, `due coppie a ${comma(grid[1].best)}: 3 domande con quota 0,05 e 5 domande con quota 0,1`, `si fermano a ${comma(stump)}`],
    [`gets to ${point(grid[0].best)} with 94 trees`, `two pairs at ${point(grid[1].best)}: 3 questions with a share of 0.05, and 5 questions with a share of 0.1`, `stop at ${point(stump)}`],
  );
});

test("the texts: the final test, the hundred divisions, and the days in order of time", () => {
  const errors = errorsOf(found, parts.test), averages = NAMES.map((_, i) => mean(draws.map((draw) => draw[i][0])));
  const rows = (names: Record<string, number>, number: (n: number) => string) => Object.entries(names).map(([name, i]) => `| ${name} | ${number(errors[i][0])} | ${number(errors[i][1])} | ${number(averages[i])} |`);
  const wins = draws.filter((draw) => draw[5][0] < draw[4][0]).length;
  const later = { training: all.slice(0, 212), validation: all.slice(212, 282), test: all.slice(282) }, future = rivals(later), late = errorsOf(future, later.test).map(([rmse]) => rmse);
  const short = mean(later.test.map(({ x, y }) => y - future.boosting.answer(x)));
  assert.ok(late[5] / late[2] > 1.9 && late[5] / late[2] < 2);
  // The line that learns from the summer too, and the trees that boosting keeps.
  const longer = fitLine(all.slice(0, 282)), worse = judge(later.test, later.test.map(({ x }) => onLine(longer, x))).rmse;
  assert.equal(future.boosting.chosen.trees, 10);
  said(
    [...rows({ "Sempre la media": 0, Retta: 2, Albero: 3, Foresta: 4, Boosting: 5 }, comma), `foresta ${wins} volte su 100`, `| Retta | ${comma(late[2])} |`, `| Foresta | ${comma(late[4])} |`, `| Boosting | ${comma(late[5])} |`, `| Albero | ${comma(late[3])} |`, `in media ${comma(short)} mila bici meno del vero`, `sale da ${comma(late[2])} a ${comma(worse)}`],
    [...rows({ "Always the mean": 0, Line: 2, Tree: 3, Forest: 4, Boosting: 5 }, point), `forest ${wins} times out of 100`, `| Line | ${point(late[2])} |`, `| Forest | ${point(late[4])} |`, `| Boosting | ${point(late[5])} |`, `| Tree | ${point(late[3])} |`, `on average ${point(short)} thousand bikes fewer than the truth`, `goes up from ${point(late[2])} to ${point(worse)}`],
  );
});

test("the texts: costs and limits", () => {
  const { trees, depth, share } = found.boosting.chosen, days = parts.training.length, columns = all[0].x.length;
  const questions = (tree: model.Tree): number => (tree.k === undefined ? 0 : 1 + questions(tree.no!) + questions(tree.yes!)), count = (row: model.Tree[]) => row.reduce((sum, tree) => sum + questions(tree), 0);
  const { row } = last(boost(parts.training, trees, share, depth)), forest = forestOf(parts.training, 100, found.forest.chosen.tried);
  const thousands = (n: number, sign: string) => String(n).replace(/\B(?=(\d{3})+$)/g, sign), looked = trees * depth * columns * days, product = `${trees} × ${depth} × ${columns} × ${days}`;
  const wins = draws.filter((draw) => draw[5][0] < draw[4][0]).length, pairs = DEPTHS.length * SHARES.length;
  said(
    [`Qui ${trees} alberi di ${depth} livelli, su ${columns} colonne e ${days} giorni, guardano al massimo ${product} = ${thousands(looked, ".")} valori`, `bastano ${trees} × ${depth} = ${trees * depth} domande`, `qui ${count(row)} domande`, `${days} × ${columns} = ${days * columns} valori`, `(${trees} alberi, con una pazienza di ${PATIENCE})`, `batte la foresta ${wins} volte su 100`, `La foresta del confronto ne ha ${thousands(count(forest), ".")}`, `abbiamo provato ${pairs} coppie`],
    [`Here ${trees} trees of ${depth} levels, on ${columns} columns and ${days} days, look at no more than ${product} = ${thousands(looked, ",")} values`, `at most ${trees} × ${depth} = ${trees * depth} questions`, `here ${count(row)} questions`, `${days} × ${columns} = ${days * columns} values`, `(${trees} trees, with a patience of ${PATIENCE})`, `beats the forest ${wins} times out of 100`, `The forest it was compared with has ${thousands(count(forest), ",")}`, `we tried ${pairs} pairs`],
  );
});

test("the exercises, the boxes and the Python example", () => {
  near(20 + 0.3 * -6, 18.2);
  // Patience 3 on the errors of the exercise.
  const errors = [9, 7, 6, 5, 5.5, 6, 5.2, 4.8];
  let kept = 0;
  for (let m = 1; m <= errors.length && m - kept < 3 + (kept ? 0 : 1); m++) if (!kept || errors[m - 1] < errors[kept - 1]) kept = m;
  assert.equal(kept, 4);
  const memory = last(boost(six, 10, 0.5, 2));
  assert.ok(squares(six.map(({ y }, i) => y - memory.F[i])) < 1);
  const half = (F: number) => (7 - F) ** 2 / 2;
  assert.deepEqual([half(23), half(21), (half(23) - half(21)) / 2], [128, 98, 15]);
  const odds = Math.log(3), step = 0.75 / (3 * 0.75 * 0.25), next = odds + 0.1 * step;
  assert.deepEqual([odds, step, next, 1 / (1 + Math.exp(-next))].map((value) => value.toFixed(3)), ["1.099", "1.333", "1.232", "0.774"]);
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1];
    const x = JSON.parse(/x = (\[\[.*\]\])/.exec(python)![1]), y = JSON.parse(/y = (\[.*?\])/.exec(python)![1]);
    assert.deepEqual([x.flat(), y], [model.x, model.y]);
    const { start, row, F } = last(boost(six, 3, 0.5, 1));
    assert.deepEqual(/# \[(12\..*?)\]/.exec(python)![1].trim().split(/\s+/).map(Number), F);
    assert.equal(predict([18], start, row, 0.5), 25.5);
  }
  assert.ok(answer(forestTree(dry.training, 1), [10]) > 0);
});
