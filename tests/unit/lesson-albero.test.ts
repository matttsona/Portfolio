// tests/unit/lesson-albero.test.ts
// The lesson "L'albero decisionale": its algorithm against a tree written another way (whole-number counts, recursion),
// its data against what is known of the source, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import * as model from "../../src/scripts/learn/kit/trees/tree.ts";
import { all, draw, SEED } from "../../src/scripts/learn/kit/trees/passengers.ts";
import { byDepth, changed, fullTree, placed, pruning, withoutTenth } from "../../src/contents/learn/lessons/albero-decisionale/trees.ts";
import { datasetSchema } from "../../src/contents/learn/schema.ts";

const { bestQuestion, countErrors, depthOf, entropy, gainOf, gini, grow, grown, leavesOf, nodesOf, path, predict, pruned, questions, split, twelve } = model;
type Passenger = model.Passenger;
type TreeNode = model.TreeNode;
const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/albero-decisionale");
const file = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../src/scripts/learn/kit/trees/titanic.json"), "utf-8"));

const survivors = (people: readonly Passenger[]) => people.filter(({ y }) => y).length;
const pair = (people: readonly Passenger[]) => [survivors(people), people.length - survivors(people)];

// ---- Another way ----

/** The highest gain is the lowest total of 2sd/n over the two groups: compared as fractions of whole numbers, exact. */
type Simple = [number, number] | { k: number; t: number; no: Simple; yes: Simple };
function simple(people: Passenger[], depth: number): Simple {
  const [s, d] = pair(people), n = BigInt(s + d);
  let best: { k: number; t: number; top: bigint; bottom: bigint } | undefined;
  if (depth > 0) for (let k = 0; k < people[0].x.length; k++) {
    const sorted = [...people].sort((a, b) => a.x[k] - b.x[k]);
    let s0 = 0;
    for (let i = 1; i < sorted.length; i++) {
      s0 += sorted[i - 1].y;
      if (sorted[i].x[k] === sorted[i - 1].x[k]) continue;
      const n0 = BigInt(i), n1 = n - n0, a = BigInt(s0) * BigInt(i - s0), b = BigInt(s - s0) * BigInt(d - (i - s0));
      const top = a * n1 + b * n0, bottom = n0 * n1;
      if (!best || top * best.bottom < best.top * bottom) best = { k, t: (sorted[i].x[k] + sorted[i - 1].x[k]) / 2, top, bottom };
    }
  }
  // No gain: the total is still the s·d/n of the whole group.
  if (!best || best.top * n >= BigInt(s) * BigInt(d) * best.bottom) return [s, d];
  const { k, t } = best;
  return { k, t, no: simple(people.filter(({ x }) => x[k] < t), depth - 1), yes: simple(people.filter(({ x }) => x[k] > t), depth - 1) };
}
const plain = ({ question, people, no, yes }: TreeNode): Simple => (question ? { k: question.k, t: question.t, no: plain(no!), yes: plain(yes!) } : (pair(people) as [number, number]));

test("the tree is the one another program grows: the twelve, three draws, and 200 random groups", () => {
  assert.deepEqual(plain(grown(twelve)), simple(twelve, 99));
  for (const seed of [1, 2, 3]) assert.deepEqual(plain(fullTree(seed).root), simple(draw(seed).training, 99));
  let state = 7;
  const random = (n: number) => (state = (state * 48271) % 2147483647) % n;
  for (let round = 0; round < 200; round++) {
    const people = Array.from({ length: 2 + random(30) }, () => ({ x: [random(2), 1 + random(3), random(12)], y: random(2) }));
    const depth = 1 + random(5);
    assert.deepEqual(plain(grown(people, depth)), simple(people, depth));
  }
});

test("Gini is the share of pairs that differ, entropy the average number of halvings", () => {
  for (let s = 0; s <= 8; s++) for (let d = s ? 0 : 1; d <= 8; d++) {
    const people = Array.from({ length: s + d }, (_, i) => ({ x: [], y: i < s ? 1 : 0 }));
    const differ = people.flatMap((a) => people.filter((b) => a.y !== b.y)).length;
    assert.ok(Math.abs(gini(people) - differ / people.length ** 2) < 1e-12);
    const h = people.reduce((sum, { y }) => sum + Math.log(people.length / (y ? s : d)) / Math.LN2, 0) / people.length;
    assert.ok(Math.abs(entropy(people) - h) < 1e-12);
  }
});

test("a tree cut at a depth is the tree grown to that depth; the nodes are taken in the order of nodesOf", () => {
  const { root, training, validation } = fullTree(SEED);
  for (const depth of [0, 1, 2, 3, 6]) assert.equal(countErrors(root, validation, depth), countErrors(grown(training, depth), validation));
  const steps = [...grow(twelve, 4)];
  assert.deepEqual(steps.map(({ node }) => node), nodesOf(steps[0].root));
});

test("the pruning leaves the best tree there is by cutting, and its running counts are right", () => {
  const { root, nodes, validation } = fullTree(SEED);
  // The fewest errors any way of cutting can get, found from the top.
  const least = (node: TreeNode, people: Passenger[]): number => {
    const own = people.filter(({ y }) => y !== model.majority(node.people)).length;
    if (!node.question) return own;
    const { no, yes } = split(people, node.question.k, node.question.t);
    return Math.min(own, least(node.no!, no) + least(node.yes!, yes));
  };
  const steps = [...pruning(SEED)], left = pruned(root, validation), end = steps.at(-1)!;
  assert.equal(countErrors(left, validation), least(root, validation));
  assert.deepEqual([end.leaves, end.errors], [leavesOf(left).length, countErrors(left, validation)]);
  assert.equal(steps.length, nodes.filter(({ question }) => question).length);
});

test("the data: the counts of the source, no names, and the twelve are among the training people", () => {
  datasetSchema.parse(file); // (Outside the lessons' folders, where checks.ts does it.)
  assert.deepEqual([file.passengers, file.survivors, file.withoutAge], [1309, 500, { passengers: 263, survivors: 73, thirdClass: 208 }]);
  assert.deepEqual(Object.keys(file.columns), ["woman", "class", "age", "relatives", "survived"]);
  assert.equal(all.length, 1309 - 263);
  assert.equal(survivors(all), 500 - 73);
  const { training, validation, test: last } = draw(SEED), count = (list: Passenger[]) => list.map(({ x, y }) => [...x, y].join()).sort();
  assert.deepEqual([training.length, validation.length, last.length], [523, 261, 262]);
  assert.deepEqual(count([...training, ...validation, ...last]), count(all));
  const pool = training.map(({ x, y }) => [...x.slice(0, 3), y].join());
  for (const { x, y } of twelve) {
    const at = pool.indexOf([...x, y].join());
    assert.ok(at >= 0, `${x} is not in the training part`);
    pool.splice(at, 1);
  }
});

// ---- The numbers in the texts ----

const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("’", "'").replace(/[“”«»]/g, '"');
const said = (it: string[], en: string[]) => {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
};
const point = (n: number, digits = 3) => n.toFixed(digits);
const comma = (n: number, digits = 3) => point(n, digits).replace(".", ",");
const percent = (n: number, all: number) => (100 * n) / all;

test("the texts: the twelve", () => {
  const wrong = (k: number, t: number) => Object.values(split(twelve, k, t)).reduce((sum, group) => sum + Math.min(...pair(group)), 0);
  const errors = questions(twelve).map(({ k, t }) => wrong(k, t)).sort((a, b) => a - b);
  assert.deepEqual([wrong(0, 0.5), errors[0], errors[1]], [3, 3, 4]);
  assert.deepEqual(pair(twelve), [7, 5]);
  const women = twelve.filter(({ x }) => x[0]), byClass = split(women, 1, 2.5);
  assert.deepEqual([pair(women), pair(byClass.no), pair(byClass.yes)], [[5, 1], [4, 0], [1, 1]]);
  assert.ok(Math.abs(gini(women) - 10 / 36) < 1e-12);
  const gains = questions(twelve).map(({ k, t }) => gainOf(twelve, k, t, gini)), ranked = [...gains].sort((a, b) => b - a);
  assert.ok(Math.abs(gainOf(twelve, 1, 2.5, gini) - ranked[1]) < 1e-12);
  const tree = grown(twelve), nodes = nodesOf(tree);
  assert.deepEqual([nodes.filter(({ question }) => question).length, leavesOf(tree).length, depthOf(tree)], [5, 6, 3]);
  assert.deepEqual(leavesOf(tree).filter(({ people }) => gini(people)).map(({ people }) => people.map(({ x, y }) => [...x, y])), [[[0, 1, 36, 1], [0, 1, 36, 0]]]);
  assert.deepEqual(plain(tree), plain(grown(twelve, Infinity, entropy)));
  assert.deepEqual([path(tree, [0, 1, 8]).length - 1, predict(tree, [0, 1, 8]), path(tree, [0, 1, 8]).at(-1)!.people.length], [2, 1, 1]);
  const tie = [gainOf(women, 1, 2.5, gini), gainOf(women, 2, 36, gini)];
  assert.ok(Math.abs(tie[0] - tie[1]) < 1e-12);
  said(
    [`le domande sono ${gains.length}`, `con un guadagno di ${comma(ranked[0])}`, `si ferma a ${comma(ranked[1])}`, "5 domande e 6 foglie", `circa ${comma(gini(women))}`, `stesso guadagno, ${comma(tie[0])}`, `circa ${comma(entropy(women))} bit. Per le dodici persone è ${comma(entropy(twelve))}`, `è ${comma(gainOf(twelve, 0, 0.5, entropy))} bit`],
    [`there are ${gains.length} questions`, `with a gain of ${point(ranked[0])}`, `no further than ${point(ranked[1])}`, "5 questions and 6 leaves", `about ${point(gini(women))}`, `same gain, ${point(tie[0])}`, `about ${point(entropy(women))} bits. For the twelve people it is ${point(entropy(twelve))}`, `it is ${point(gainOf(twelve, 0, 0.5, entropy))} bits`],
  );
});

test("the texts: all the passengers, by depth, and a hundred draws", () => {
  const { root, training, validation } = fullTree(SEED), levels = [...byDepth(SEED)], end = levels.at(-1)!;
  assert.deepEqual(levels.slice(0, 3).map((level) => level.validation), [109, 59, 55]);
  assert.equal(Math.min(...levels.map((level) => level.validation)), 55);
  assert.equal(Math.max(...levels.slice(2).map((level) => level.validation)), end.validation);
  const alone = leavesOf(root).filter(({ people }) => people.length === 1).length;
  const mean = [1, 3, Infinity].map((depth) => {
    let sum = 0;
    for (let seed = 1; seed <= 100; seed++) sum += countErrors(fullTree(seed).root, fullTree(seed).validation, depth);
    return percent(sum / 100, validation.length);
  });
  said(
    [`sbaglia ${levels[0].training} volte su ${training.length}`, `scendono a ${levels[1].training}`, `${end.leaves} foglie e ${end.training} errori`, "sono 109, poi 59, poi 55", `fino a ${end.validation}`, `qui ${alone} contengono una persona sola`, `il ${comma(mean[0], 1)}% con una domanda, il ${comma(mean[1], 1)}% con tre in fila e il ${comma(mean[2], 1)}% con l'albero intero`],
    [`wrong ${levels[0].training} times out of ${training.length}`, `drop to ${levels[1].training}`, `${end.leaves} leaves and ${end.training} errors`, "are 109, then 59, then 55", `up to ${end.validation}`, `here ${alone} of them hold just one person`, `${point(mean[0], 1)}% with one question, ${point(mean[1], 1)}% with three in a row and ${point(mean[2], 1)}% with the whole tree`],
  );
});

test("the texts: pruning and the test", () => {
  const { root, nodes, validation, test: last } = fullTree(SEED), steps = [...pruning(SEED)], left = pruned(root, validation);
  const asked = nodes.filter(({ question }) => question).length, cut = steps.filter(({ cut }) => cut).length, still = nodesOf(left).filter(({ question }) => question).length;
  const errors = [0, 1, 2, Infinity].map((depth) => countErrors(root, last, depth)), best = countErrors(left, last), leaves = leavesOf(left).length;
  said(
    [`Delle ${asked} domande la potatura ne taglia ${cut}, e altre ${asked - cut - still} spariscono`, `Restano ${leaves} foglie su ${leavesOf(root).length}`, `da ${countErrors(root, validation)} a ${countErrors(left, validation)}`, `| 1 | ${errors[0]} su ${last.length}`, `| 2 | ${errors[1]} su ${last.length}`, `| 4 | ${errors[2]} su ${last.length}`, `| 150 | ${errors[3]} su ${last.length}`, `| 34 | ${best} su ${last.length}`, `il ${comma(percent(best, last.length), 1)}% di errori`, `| i dati | ${errors[1]} su`, `a ogni nodo | ${best} su`],
    [`Of the ${asked} questions pruning cuts ${cut}, and another ${asked - cut - still} disappear`, `leaves ${leaves} leaves out of ${leavesOf(root).length}`, `from ${countErrors(root, validation)} to ${countErrors(left, validation)}`, `| 1 | ${errors[0]} out of ${last.length}`, `| 2 | ${errors[1]} out of ${last.length}`, `| 4 | ${errors[2]} out of ${last.length}`, `| 150 | ${errors[3]} out of ${last.length}`, `| 34 | ${best} out of ${last.length}`, `${point(percent(best, last.length), 1)}% errors`, `| the data | ${errors[1]} out of`, `at every node | ${best} out of`],
  );
});

test("the texts: who survived, and the ages that are missing", () => {
  const of = (woman: number, pclass?: number) => all.filter(({ x }) => x[0] === woman && (!pclass || x[1] === pclass));
  const [w, m, w1, w3] = [of(1), of(0), of(1, 1), of(1, 3)].map((group) => [survivors(group), group.length]);
  const gone = percent(73, 263), list = percent(500, 1309);
  said(
    [`${w[0]} donne su ${w[1]} e ${m[0]} uomini su ${m[1]}`, `${w1[0]} su ${w1[1]} in 1ª, ${w3[0]} su ${w3[1]} in 3ª`, `il ${comma(gone, 1)}%, contro il ${comma(list, 1)}%`],
    [`${w[0]} women out of ${w[1]} survived and ${m[0]} men out of ${m[1]}`, `${w1[0]} out of ${w1[1]} survived in 1st class and ${w3[0]} out of ${w3[1]} in 3rd`, `${point(gone, 1)}% survived, against ${point(list, 1)}%`],
  );
});

test("the texts: ten trees without a tenth of the people", () => {
  const base = withoutTenth(0).root, trees = Array.from({ length: 10 }, (_, i) => withoutTenth(i + 1).root);
  assert.ok(trees.every((root) => root.question!.k === 0));
  assert.equal(trees.filter((root) => changed(root, base).length).length, 9);
  assert.equal(placed(base).get("n")!.question!.k, 1);
  assert.equal(trees.filter((root) => placed(root).get("n")!.question!.k === 2).length, 4);
  said(["l'albero cambia nove volte su dieci. In quattro casi agli uomini"], ["the tree changes nine times out of ten. In four cases the men"]);
});

test("the texts: where Gini and entropy part", () => {
  const { root, nodes, training, validation } = fullTree(SEED), part = nodes.filter(({ question, people }) => {
    const other = question && bestQuestion(people, entropy);
    return other && (other.k !== question.k || other.t !== question.t);
  });
  const [first] = part, { people } = first, mine = first.question!, other = bestQuestion(people, entropy);
  assert.ok(people.every(({ x }) => x[0] === 0 && x[1] === 1));
  assert.deepEqual([mine.k, mine.t, other.k, other.t], [3, 1.5, 2, 15]);
  // The table's rows, a question in each column.
  const rows = (and: string, number: (n: number) => string) => {
    const asked = [mine, other], groups = asked.map(({ k, t }) => split(people, k, t)), row = (cells: string[]) => `| ${cells.join(" | ")} |`;
    return [
      row(groups.map(({ no }) => pair(no).join(and))), row(groups.map(({ yes }) => pair(yes).join(and))),
      ...[gini, entropy].map((measure) => row(asked.map(({ k, t }) => number(gainOf(people, k, t, measure))))),
    ];
  };
  const wrong = [countErrors(root, validation), countErrors(grown(training, Infinity, entropy), validation)];
  said(
    [`un'altra in ${part.length} nodi`, `dei ${people.length} uomini di 1ª classe, ${pair(people)[0]} sopravvissuti e ${pair(people)[1]} morti`, ...rows(" e ", comma), `${wrong[0]} errori con Gini e ${wrong[1]} con l'entropia`],
    [`another in ${part.length} nodes`, `the ${people.length} men in 1st class, ${pair(people)[0]} who survived and ${pair(people)[1]} who died`, ...rows(" and ", point), `${wrong[0]} errors with Gini and ${wrong[1]} with entropy`],
  );
});

test("the texts: costs and limits", () => {
  const { root, nodes, training, validation, test: last } = fullTree(SEED), columns = training[0].x.length, first = questions(training).length;
  const mean = last.reduce((sum, { x }) => sum + path(root, x).length - 1, 0) / last.length, leaves = leavesOf(root), left = nodesOf(pruned(root, validation));
  const alone = leaves.filter(({ people }) => people.length === 1).length, errors = [training, validation].map((people) => countErrors(root, people));
  assert.ok(nodes.length < 2 * training.length);
  said(
    [`per ${training.length} righe è circa ${Math.round(Math.log2(training.length))}. Al primo livello sono ${columns} × ${training.length} = ${columns * training.length} valori da ordinare e ${first} domande da provare, e qui i livelli sono ${depthOf(root)}`, `in media ${comma(mean, 1)}`, `${nodes.length - leaves.length} domande e ${leaves.length} foglie, cioè ${nodes.length} nodi; quello potato ${left.length}`, `${alone} foglie sono nate da una persona sola`, `${errors[0]} errori su ${training.length} in addestramento e ${errors[1]} su ${validation.length} in validazione`],
    [`for ${training.length} rows it is about ${Math.round(Math.log2(training.length))}. At the first level that is ${columns} × ${training.length} = ${columns * training.length} values to sort and ${first} questions to try, and here there are ${depthOf(root)} levels`, `${point(mean, 1)} on average`, `${nodes.length - leaves.length} questions and ${leaves.length} leaves, that is ${nodes.length} nodes; the pruned one has ${left.length}`, `${alone} leaves come from a single person`, `${errors[0]} errors out of ${training.length} in training and ${errors[1]} out of ${validation.length} in validation`],
  );
  // Another unit, another threshold, the same tree.
  const months = training.map(({ x, y }) => ({ x: x.map((v, k) => (k === 2 ? v * 12 : v)), y })), other = nodesOf(grown(months));
  assert.deepEqual(other.map(({ people, question }) => [people.length, question?.k]), nodes.map(({ people, question }) => [people.length, question?.k]));
});

test("the exercises' answers", () => {
  const four = (s: number, d: number) => Array.from({ length: s + d }, (_, i) => ({ x: [i < s ? 1 : 0], y: i < s ? 1 : 0 }));
  assert.equal(gini(four(3, 1)), 0.375);
  assert.ok(Math.abs(gini(four(8, 2)) - 0.32) < 1e-12);
  const eight = [...four(3, 1).map(({ y }) => ({ x: [0], y })), ...four(1, 3).map(({ y }) => ({ x: [1], y }))];
  assert.equal(gainOf(eight, 0, 0.5, gini), 0.125);
  // One age changed: only that of the two men of 36 leaves no group mixed.
  const works = new Set<number>();
  for (let i = 0; i < 12; i++) for (let age = 1; age <= 75; age++) {
    const ages = model.age.map((old, k) => (k === i ? age : old));
    if (leavesOf(grown(model.table(model.woman, model.pclass, ages, model.survived), model.maxDepth)).every(({ people }) => gini(people) === 0)) works.add(i);
  }
  assert.deepEqual([...works], [7, 8]);
  // The case where no single question helps.
  const apart = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]].map(([a, b, y]) => ({ x: [a, b], y }));
  assert.equal(bestQuestion(apart, gini).gain, 0);
});

test("the Python example holds the same twelve passengers", () => {
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1];
    const x = JSON.parse(/x = (\[\[[\s\S]*?\]\])/.exec(python)![1]), y = JSON.parse(/y = (\[.*?\])/.exec(python)![1]);
    assert.deepEqual(x.map((row: number[], i: number) => ({ x: row, y: y[i] })), twelve);
  }
});
