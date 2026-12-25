// tests/unit/lesson-foresta.test.ts
// The lesson "La foresta casuale": its forest and its crowd against the same things worked out another way, and the
// numbers in its two texts against the code.
// The averages over a hundred draws take half a minute: their counts are kept in tests/fixtures/foresta-draws.json, and
// the first draws are done again here. All of them, and the file written anew: FORESTA=all node --test <this file>
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { ask, chanceOf, CASES, leftOut, majorityRight, most } from "../../src/contents/learn/lessons/foresta-casuale/crowd.ts";
import { byGain, byShuffling, changes, counting, errorsOf, FEW, forestOf, LIMIT, OUT, parts, stability, sumsByDepth, withNoise } from "../../src/contents/learn/lessons/foresta-casuale/forest.ts";
import * as model from "../../src/contents/learn/lessons/foresta-casuale/model.ts";
import { draw as divide } from "../../src/scripts/learn/kit/trees/passengers.ts";
import { bestQuestion, countErrors, depthOf, gini, grown, nodesOf, path, predict, pruned, split, twelve, type Passenger, type TreeNode } from "../../src/scripts/learn/kit/trees/tree.ts";

const { bestAmong, draw, generator, grow, growOne, strangers, vote } = model;
const lesson = resolve(import.meta.dirname, "../../src/contents/learn/lessons/foresta-casuale");
const { training, validation, test: last } = parts;
const forest = forestOf(training, 2, 1).first(100);
const wrong = (trees: readonly model.Grown[], people: readonly Passenger[]) => people.filter(({ x, y }) => vote([...trees], x) !== y).length;
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;

// ---- Another way ----

test("the majority of a crowd: the calculation against every possible case, copies included", () => {
  for (const n of [1, 3, 5, 7]) for (const p of [0.2, 0.6, 0.7]) for (const copy of [0, 0.3, 1]) {
    let sum = 0;
    for (let bits = 0; bits < 2 ** n; bits++) {
      const rights = Array.from({ length: n }, (_, i) => Boolean(bits & (1 << i)));
      const others = rights.slice(1).map((right) => copy * (right === rights[0] ? 1 : 0) + (1 - copy) * (right ? p : 1 - p));
      if (most(rights)) sum += others.reduce((product, chance) => product * chance, rights[0] ? p : 1 - p);
    }
    assert.ok(Math.abs(sum - majorityRight(n, p, copy)) < 1e-12);
  }
  assert.ok(Math.abs(CASES.filter(most).reduce((sum, rights) => sum + chanceOf(rights, 0.6), 0) - 0.648) < 1e-12);
  const random = generator(5), won = Array.from({ length: 20000 }, () => most(ask(11, 0.6, 0.5, random).rights)).filter(Boolean).length;
  assert.ok(Math.abs(won / 20000 - majorityRight(11, 0.6, 0.5)) < 0.012);
});

test("left out of a draw: the product against every possible draw", () => {
  for (const n of [1, 2, 3, 4, 5]) {
    let without = 0;
    for (let code = 0; code < n ** n; code++) if (Array.from({ length: n }, (_, i) => Math.floor(code / n ** i) % n).every((place) => place !== 0)) without++;
    assert.ok(Math.abs(without / n ** n - leftOut(n)) < 1e-12);
  }
});

test("a node's question: the one of the lesson before when every feature may ask", () => {
  for (const tree of forest.slice(0, 5)) for (const { people } of nodesOf(tree.root)) if (gini(people)) {
    const fast = bestAmong(people, [0, 1, 2, 3]), slow = bestQuestion(people, gini);
    assert.deepEqual([fast.k, fast.t], [slow.k, slow.t]);
    assert.ok(Math.abs(fast.gain - slow.gain) < 1e-9);
  }
  const shape = ({ question, no, yes }: TreeNode): unknown => question && [question.k, question.t, shape(no!), shape(yes!)];
  assert.deepEqual(shape(model.growRandom(training, 4, Infinity, generator(1))), shape(grown(training)));
});

test("every question is the best among the features drawn for its node, and the people are those of the draw", () => {
  for (const { root, drawn } of forest.slice(0, 10)) {
    assert.equal(drawn.length, training.length);
    assert.deepEqual(root.people, drawn.map((place) => training[place]));
    for (const { question, picked, people } of nodesOf(root) as model.Node[]) if (question) {
      assert.ok(picked!.length >= 2 && picked!.includes(question.k));
      if (picked!.length > 2) assert.ok(picked!.some((k) => k !== question.k && bestAmong(people, [k]).gain === 0));
    }
  }
});

test("a forest grown with a limit is the whole one cut there, and the running counts are those of the vote", () => {
  const short = grow(training, 20, 2, 4, 1), cut = sumsByDepth(forest.slice(0, 20), last, 4)[3];
  assert.deepEqual(last.map(({ x }) => vote(short, x)), cut.map((sum) => (sum > 0 ? 1 : 0)));
  const counts = [...counting(training, validation, forestOf(training, 2, 1), { trees: 20, maxDepth: 30 })];
  assert.deepEqual(counts.map(({ errors }) => errors), counts.map((_, i) => wrong(forest.slice(0, i + 1), validation)));
  const judged = training.map(({ x, y }, place) => ({ trees: strangers(forest.slice(0, 20), place), x, y })).filter(({ trees }) => trees.length);
  assert.deepEqual([counts[19].judged, counts[19].out], [judged.length, judged.filter(({ trees, x, y }) => vote(trees, x) !== y).length]);
});

test("the answers worked out beforehand are those of the algorithm", () => {
  const { pruned: tree, forest: many } = JSON.parse(readFileSync(resolve(lesson, "data/stabilita.json"), "utf-8"));
  assert.deepEqual({ pruned: tree, forest: many }, stability(1));
});

// ---- The averages over many draws ----

const kept = resolve(import.meta.dirname, "../fixtures/foresta-draws.json");
interface Draws {
  /** For each draw, the errors: on the test (whole tree, pruned, forest, forest with the limit), of 1, 3, 10 and 100 trees on the validation part, and out of bag. */
  errors: number[][];
  /** For each draw, the answers changed in the ten times without a tenth: pruned tree, forest. */
  changed: number[][];
}
function errorsIn(seed: number): number[] {
  const { training, validation, test: last } = divide(seed), source = forestOf(training, 2, seed, `${seed}`), trees = source.first(100);
  const counts = [...counting(training, validation, source, { trees: 100, maxDepth: Infinity })], tree = grown(training);
  const out = sumsByDepth(trees, training, 10, true).map((sums) => errorsOf(sums, training)), limit = out.indexOf(Math.min(...out)) + 1;
  return [countErrors(tree, last), countErrors(pruned(tree, validation), last), wrong(trees, last), errorsOf(sumsByDepth(trees, last, limit)[limit - 1], last), ...[1, 3, 10, 100].map((n) => counts[n - 1].errors), counts[99].out];
}
function changedIn(seed: number): number[] {
  const { pruned, forest } = stability(seed);
  return [pruned, forest].map(([first, ...others]) => others.reduce((sum, answers) => sum + changes(answers, first).filter(Boolean).length, 0));
}
const everything = process.env.FORESTA === "all";
if (everything) writeFileSync(kept, `${JSON.stringify({ errors: Array.from({ length: 100 }, (_, i) => errorsIn(i + 1)), changed: Array.from({ length: 20 }, (_, i) => changedIn(i + 1)) } satisfies Draws)}\n`);
const draws: Draws = JSON.parse(readFileSync(kept, "utf-8"));
test("the counts kept for the averages: the first draws, done again", () => {
  assert.deepEqual([draws.errors.length, draws.changed.length], [100, 20]);
  for (const seed of [1, 2, 3]) assert.deepEqual(errorsIn(seed), draws.errors[seed - 1]);
  assert.deepEqual(changedIn(2), draws.changed[1]);
});

// ---- The numbers in the texts ----

const textOf = (locale: "it" | "en") => readFileSync(resolve(lesson, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("’", "'").replace(/[“”«»]/g, '"');
const said = (it: string[], en: string[]) => {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
};
const point = (n: number, digits = 1) => n.toFixed(digits).replace("-", "−");
const comma = (n: number, digits = 1) => point(n, digits).replace(".", ",");
const percent = (n: number, all: number) => (100 * n) / all;

test("the texts: the crowd and the draws", () => {
  const [three, eleven, many, copied] = [majorityRight(3, 0.6), majorityRight(11, 0.6), majorityRight(101, 0.6), majorityRight(11, 0.6, 0.5)].map((share) => 100 * share);
  assert.equal(Math.round(1000 * majorityRight(3, 0.7)), 784);
  assert.equal(majorityRight(101, 0.6, 1).toFixed(3), "0.600");
  for (let tenths = 1; tenths <= 9; tenths++) assert.equal(majorityRight(3, tenths / 10) < tenths / 10 - 1e-9, tenths < 5);
  const drawn = draw(12, generator(1001));
  assert.deepEqual([drawn.filter((place) => place === 1).length, 12 - new Set(drawn).size], [4, 5]);
  assert.ok(leftOut(523) < 0.368 && Math.round(100 * leftOut(523)) === 37);
  said(
    [`nel ${comma(three)}% dei casi con 3 votanti, nel ${comma(eleven)}% con 11 e nel ${comma(many)}% con 101`, `dal ${comma(eleven)}% al ${comma(copied)}%`, `con 10 persone è ${comma(leftOut(10), 3)}, con 523 è ${comma(leftOut(523), 3)}`],
    [`in ${point(three)}% of cases with 3 voters, in ${point(eleven)}% with 11 and in ${point(many)}% with 101`, `from ${point(eleven)}% to ${point(copied)}%`, `with 10 people it is ${point(leftOut(10), 3)}, with 523 it is ${point(leftOut(523), 3)}`],
  );
});

test("the texts: the first questions, the features, the votes", () => {
  const firsts = (tried: number) => [0, 1, 2, 3].map((k) => forestOf(training, tried, 1).first(100).filter(({ root }) => root.question!.k === k).length);
  assert.deepEqual([firsts(4), firsts(2)], [[100, 0, 0, 0], [41, 37, 0, 22]]);
  const errors = [1, 2, 3, 4].map((tried) => wrong(forestOf(training, tried, 1).first(100), validation));
  const yes = (x: number[]) => forest.filter(({ root }) => predict(root, x) === 1).length;
  assert.deepEqual([yes([1, 1, 30, 0]), yes([0, 2, 5, 0])], [100, 49]);
  assert.ok(training.filter(({ x }) => !x[0] && x[1] === 2 && !x[3] && Math.abs(x[2] - 5) <= 3).length <= 1);
  said(
    ["41 cominciano dal sesso, 37 dalla classe e 22 dai familiari", `fa ${errors[0]} errori con una caratteristica per nodo, ${errors[1]} con due, ${errors[2]} con tre e ${errors[3]} con tutte e quattro`],
    ["41 start with sex, 37 with class and 22 with relatives", `makes ${errors[0]} errors with one feature for each node, ${errors[1]} with two, ${errors[2]} with three and ${errors[3]} with all four`],
  );
});

test("the texts: the errors as the trees are added, and out of bag", () => {
  const counts = [...counting(training, validation, forestOf(training, 2, 1), { trees: 100, maxDepth: 30 })], end = counts[99], alone = counts.map((count) => count.alone);
  const column = (i: number, all: number) => mean(draws.errors.map((row) => percent(row[i], all)));
  const [one, three, ten, hundred, out] = [column(4, 261), column(5, 261), column(6, 261), column(7, 261), column(8, 523)];
  assert.deepEqual([end.judged, end.out], [523, OUT]);
  const limits = sumsByDepth(forest, training, 30, true).map((sums) => errorsOf(sums, training));
  assert.equal(limits.indexOf(Math.min(...limits)) + 1, LIMIT);
  assert.deepEqual(limits.flatMap((errors, i) => (errors < 120 ? [i + 1] : [])), [4, 5, 6]);
  assert.equal(limits[29], end.out);
  assert.equal(Math.max(...forest.map(({ root }) => depthOf(root))), 22);
  said(
    [`in media ${Math.round(mean(alone))} errori: il migliore ${Math.min(...alone)}, il peggiore ${Math.max(...alone)}. La foresta di 100 ne fa ${end.errors}`, `il ${comma(one)}% con 1 albero, il ${comma(three)}% con 3, il ${comma(ten)}% con 10 e il ${comma(hundred)}% con 100`,
      `è ${end.out} su 523, il ${comma(percent(end.out, 523))}%`, `sbaglia il ${comma(percent(end.errors, 261))}%`, `quasi: ${comma(out)}% e ${comma(hundred)}%`, `sono ${limits[3]}, ${limits[4]} e ${limits[5]}`, `${limits[2]} con 3 domande in fila, ${limits[4]} con 5, ${limits[9]} con 10`],
    [`${Math.round(mean(alone))} errors on average: ${Math.min(...alone)} the best, ${Math.max(...alone)} the worst. The forest of 100 makes ${end.errors}`, `${point(one)}% with 1 tree, ${point(three)}% with 3, ${point(ten)}% with 10 and ${point(hundred)}% with 100`,
      `is ${end.out} out of 523, or ${point(percent(end.out, 523))}%`, `is wrong ${point(percent(end.errors, 261))}%`, `on average: ${point(out)}% and ${point(hundred)}%`, `they are ${limits[3]}, ${limits[4]} and ${limits[5]}`, `${limits[2]} with 3 questions in a row, ${limits[4]} with 5, ${limits[9]} with 10`],
  );
});

test("the texts: the final test, the woman of 50, and what changes without a tenth of the people", () => {
  const averages = [0, 1, 2, 3].map((i) => mean(draws.errors.map((row) => percent(row[i], 262)))), [tree, cut, whole, limited] = draws.errors[0];
  assert.equal(wrong(grow(training, 100, 2, LIMIT, 1), last), limited);
  const x = [1, 1, 50, 0], women = training.filter((person) => person.x[0] && person.x[1] === 1), place = training.findIndex((person) => person.x.join() === x.join());
  const against = forest.filter(({ root }) => !predict(root, x));
  assert.deepEqual([women.length, women.filter(({ y }) => y).length, training[place].y, against.length, against.filter(({ drawn }) => drawn.includes(place)).length], [59, 56, 0, 63, 62]);
  assert.equal(training.filter((person) => person.x.join() === x.join()).length, 1);
  const both = [...training, ...validation], more = errorsOf(sumsByDepth(forestOf(both, 2, 1, "both").first(100), last, LIMIT)[LIMIT - 1], last);
  const [a, b] = [0, 1].map((i) => draws.changed[0][i] / 10), [am, bm] = [0, 1].map((i) => mean(draws.changed.map((row) => row[i] / 10)));
  const asked = forest.reduce((sum, { root }) => sum + nodesOf(root).filter(({ question }) => question).length, 0);
  said(
    [`Albero intero | ${tree} su 262 | ${comma(averages[0])}%`, `Albero potato | ${cut} su 262 | ${comma(averages[1])}%`, `Foresta, alberi interi | ${whole} su 262 | ${comma(averages[2])}%`, `out-of-bag | ${limited} su 262 | ${comma(averages[3])}%`, "le donne di 1ª classe sono 59, e 56",
      "63 voti a 37", "62 di quei 63 alberi", `cambiano ${comma(a)} risposte su 262 con l'albero e ${comma(b)} con la foresta`, `le medie sono ${comma(am)} e ${comma(bm)}`, `${cut} su 262 | ${comma(am)} |`, `${limited} su 262 | ${comma(bm)} |`, `ha ${Math.floor(asked / 1000)}.${asked % 1000} domande`, `fa ${more} errori invece di ${limited}`],
    [`Whole tree | ${tree} out of 262 | ${point(averages[0])}%`, `Pruned tree | ${cut} out of 262 | ${point(averages[1])}%`, `Forest, whole trees | ${whole} out of 262 | ${point(averages[2])}%`, `out-of-bag error | ${limited} out of 262 | ${point(averages[3])}%`, "There are 59 women from 1st class in the training set, and 56",
      "63 votes to 37", "62 of those 63 trees", `${point(a)} answers out of 262 change with the tree and ${point(b)} with the forest`, `the averages are ${point(am)} and ${point(bm)}`, `${cut} out of 262 | ${point(am)} |`, `${limited} out of 262 | ${point(bm)} |`, `has ${Math.floor(asked / 1000)},${asked % 1000} questions`, `makes ${more} errors instead of ${limited}`],
  );
});

test("the texts: what matters to the forest, and the column that means nothing", () => {
  const gains = byGain(forest, 4), more = [0, 1, 2, 3].map((k) => byShuffling(forest, validation, k, 20));
  const people = withNoise([...training, ...validation], 1), noisy = grow(people.slice(0, 523), 100, 2, Infinity, 1), noise = byGain(noisy, 5), shuffled = [0, 2, 4].map((k) => byShuffling(noisy, people.slice(523), k, 20));
  // (A half goes up, as in the tables by hand: 2.25 is 2.3.)
  const round = (n: number) => Math.sign(n) * Math.round(Math.abs(n) * 10 + 1e-9) / 10;
  const rows = (names: string[], number: (n: number) => string) => [
    ...[0, 1, 2, 3].map((k) => `| ${names[k]} | ${number(round(100 * gains[k]))} | ${number(round(more[k]))} |`),
    ...[0, 2, 4].map((k, i) => `| ${names[k]} | ${number(round(100 * noise[k]))} | ${number(round(shuffled[i]))} |`),
  ];
  said(rows(["Sesso", "Classe", "Età", "Familiari", "Numero a caso"], comma), rows(["Sex", "Class", "Age", "Relatives", "Random number"], point));
});

test("the texts: costs and limits", () => {
  const alone = grown(training), short = grow(training, 100, 2, LIMIT, 1), many = (forest: readonly model.Grown[]) => forest.reduce((sum, { root }) => sum + nodesOf(root).length, 0);
  const asked = (root: TreeNode) => mean(last.map(({ x }) => path(root, x).length - 1)), all = forest.reduce((sum, { root }) => sum + asked(root), 0);
  // The values read to choose the questions: a hundred trees against one with every feature.
  const read = (root: model.Node) => nodesOf(root).reduce((sum, { people, picked }: model.Node) => sum + (gini(people) ? people.length * (picked?.length ?? 4) : 0), 0);
  assert.equal(Math.round(forest.reduce((sum, { root }) => sum + read(root), 0) / read(alone)), 50);
  const nodes = many(forest), share = 1 - leftOut(523);
  assert.ok(share > 0.63 && share < 2 / 3);
  said(
    [`in media ${Math.round(all)} domande, contro le ${comma(asked(alone))} di un albero solo`, `Qui sono ${Math.floor(nodes / 1000)}.${nodes % 1000}, contro i ${nodesOf(alone).length} dell'albero intero`, `scendono a ${many(short)}`, `cambiavano ${comma(draws.changed[0][1] / 10)} risposte invece di ${comma(draws.changed[0][0] / 10)}`],
    [`${Math.round(all)} questions on average, against the ${point(asked(alone))} of a single tree`, `Here there are ${Math.floor(nodes / 1000)},${nodes % 1000}, against the ${nodesOf(alone).length} of the whole tree`, `go down to ${many(short)}`, `${point(draws.changed[0][1] / 10)} answers changed instead of ${point(draws.changed[0][0] / 10)}`],
  );
});

test("the exercises' answers, and the Python example", () => {
  assert.ok(Math.abs(leftOut(3) - 8 / 27) < 1e-12);
  const votes = [1, 1, -1, 1, 1, -1, 1];
  assert.equal([3, 6, 7].reduce((sum, tree) => sum + votes[tree - 1], 0), -1);
  assert.equal(votes.reduce((sum, one) => sum + one, 0), 3);
  assert.equal(FEW, 12);
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1];
    const x = JSON.parse(/x = (\[\[[\s\S]*?\]\])/.exec(python)![1]), y = JSON.parse(/y = (\[.*?\])/.exec(python)![1]);
    assert.deepEqual(x.map((row: number[], i: number) => ({ x: row, y: y[i] })), twelve);
  }
  assert.ok(split(twelve, 0, 0.5).yes.length === 6);
});
