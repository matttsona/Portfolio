// The lesson "Nessun metodo vince sempre": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { right, tree, validate, common, nearest, logistic, bayes, threshold } from "../../src/contents/learn/lessons/nessun-metodo-vince-sempre/methods.ts";
import { answers, mean, rightInEachWorld } from "../../src/contents/learn/lessons/nessun-metodo-vince-sempre/model.ts";
import { DRAWS, NEW as SET_ASIDE, PENGUINS, RUNS, score, SHARES, SPECIES } from "../../src/contents/learn/lessons/nessun-metodo-vince-sempre/penguins.ts";
import { alike, ANSWERS, contest, drawn, expected, hits, KNOWN, NAMES, NEW, POINTS, REAL_NAMES, SEED, SHAPES, turn, TURN_SEED, turned, UNSEEN, weigh, winner, WORLDS } from "../../src/contents/learn/lessons/nessun-metodo-vince-sempre/samples.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);
const total = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const choose = (n: number, k: number): number => (k ? (choose(n, k - 1) * (n - k + 1)) / k : 1);

test("the theorem: whatever the answers, half are right on average, and the piles are the same", () => {
  for (let u = 1; u <= 10; u++) {
    for (const given of [Array(u).fill(0), Array(u).fill(1), Array.from({ length: u }, (_, i) => Number(i % 3 === 1))]) {
      const counts = rightInEachWorld(given);
      assert.equal(counts.length, 2 ** u);
      assert.equal(mean(counts), u / 2);
      for (let k = 0; k <= u; k++) assert.equal(counts.filter((n) => n === k).length, choose(u, k));
    }
  }
  // (World 6 is 110: read from the right, 0, 1, 1.)
  assert.equal(rightInEachWorld([0, 1, 1])[6], 3);
  // The same worlds as the demos', in another order.
  assert.deepEqual([...rightInEachWorld(answers)].sort(), WORLDS.map((world) => hits(answers, world)).sort());
});

test("the mushrooms: eight kinds, two rules without an error that disagree on one", () => {
  assert.equal(new Set([...KNOWN.map(({ kind }) => kind), ...UNSEEN].map(String)).size, 8);
  const signs = (kind: readonly number[]) => total(kind), many = (kind: readonly number[]) => Number(signs(kind) >= 2), pointed = (kind: readonly number[]) => Number(kind[2] === 1 && signs(kind) >= 2);
  for (const rule of [many, pointed]) for (const { kind, poison } of KNOWN) assert.equal(rule(kind), poison);
  assert.deepEqual([UNSEEN.map(many), UNSEEN.map(pointed)], [[0, 1, 1], [0, 0, 1]]);
  assert.deepEqual(ANSWERS, { near: [0, 0, 1], cut: [0, 1, 1], common: [0, 0, 0], opposite: [1, 1, 0] });
  assert.ok(WORLDS.every((world, i) => !i || alike(world) <= alike(WORLDS[i - 1])));
});

test("weights on the worlds: they add up to one, and the lead goes to who bets on them", () => {
  for (const times of [1 / 8, 1 / 2, 1, 2, 8]) close(total(weigh(times)), 1, 1e-12);
  for (const name of NAMES) close(expected(ANSWERS[name], weigh(1)), 1.5, 1e-12, name);
  for (const times of [2, 4, 8]) assert.ok(NAMES.every((name) => expected(ANSWERS[name], weigh(times)) <= expected(ANSWERS.near, weigh(times))));
  for (const times of [1 / 2, 1 / 4, 1 / 8]) assert.ok(NAMES.every((name) => expected(ANSWERS[name], weigh(times)) <= expected(ANSWERS.opposite, weigh(times))));
});

test("the methods do what they are for", () => {
  const { rows, labels } = drawn("spirals", 120, 5);
  for (const method of [nearest(1), tree]) assert.equal(right(method(rows, labels), rows, labels), 1);
  assert.equal(right(common(rows, labels), rows, labels), Math.max(total(labels), 120 - total(labels)) / 120);
  const line = Array.from({ length: 40 }, (_, i) => [i, (7 * i) % 11]), above = line.map(([x]) => Number(x > 12));
  for (const method of [logistic, threshold, tree]) assert.equal(right(method(line, above), line, above), 1);
  // Two bells with the same centre: only the wide one reaches far, on every side.
  const cloud = drawn("cloud", 400, 7), rule = bayes(cloud.rows, cloud.labels);
  assert.deepEqual([[5, 5], [1, 5], [9, 5], [5, 1], [5, 9]].map(rule), [1, 0, 0, 0, 0]);
  assert.equal(validate(() => () => 1, rows, labels), total(labels) / 120);
});

test("turning changes no distance", () => {
  const flat = turned(50, 3, 0).rows, slanted = turned(50, 3, 35).rows, far = (rows: typeof flat, i: number) => Math.hypot(rows[i][0] - rows[0][0], rows[i][1] - rows[0][1]);
  for (let i = 1; i < 50; i++) close(far(slanted, i), far(flat, i), 1e-9);
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/nessun-metodo-vince-sempre/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
/** In a hundred, rounded as the demos do: 85.05 is 85.1. */
const inAll = (value: number) => (Math.round(1000 * value + 1e-9) / 10).toFixed(1);

test("in the texts: the worlds", () => {
  const piles = [0, 1, 2, 3].map((n) => rightInEachWorld(answers).filter((count) => count === n).length), after = (worlds: number) => NAMES.map((name) => total(WORLDS.slice(0, worlds).map((world) => hits(ANSWERS[name], world))));
  assert.deepEqual(piles, [1, 3, 3, 1]);
  assert.deepEqual([after(4), after(8)], [[9, 7, 7, 3], [12, 12, 12, 12]]);
  said(["sempre alte 1, 3, 3 e 1, e la media è sempre 1.5 su 3", "Dopo quattro mondi il più simile ha 9 risposte giuste, il suo contrario 3", "tutti a 12 su 24", "le buone sono 3 su 5", "12/8 = 1.5 = 3/2", "3 × 1/2 × 1 = 1.5", "3 × 1/2 × 10 = 15"],
    ["always 1, 3, 3 and 1 high, and the mean is always 1.5 out of 3", "After four worlds most alike has 9 right answers, its opposite 3", "all at 12 out of 24", "3 in 5 are good", "12/8 = 1.5 = 3/2", "3 × 1/2 × 1 = 1.5", "3 × 1/2 × 10 = 15"]);
  // The three kinds never seen, answered always "toxic" (1 for each good one) and always "good" (10 for each toxic one).
  assert.deepEqual([mean(WORLDS.map((world) => 3 - total(world))), 10 * mean(WORLDS.map(total))], [1.5, 15]);
  const pairs = [...KNOWN.map(({ kind }) => kind), ...UNSEEN].flatMap((a, i, all) => all.slice(i + 1).filter((b) => a.filter((sign, k) => sign !== b[k]).length === 1)).length;
  const [near, opposite, turnedOver] = [expected(ANSWERS.near, weigh(2)), expected(ANSWERS.opposite, weigh(2)), expected(ANSWERS.opposite, weigh(1 / 2))].map((value) => value.toFixed(2));
  said([`ci sono ${pairs} coppie`, `sale a ${near} su 3 e il suo contrario scende a ${opposite}`, `il contrario indovina ${turnedOver} su 3`], [`there are ${pairs} pairs`, `goes up to ${near} out of 3 and its opposite goes down to ${opposite}`, `the opposite gets ${turnedOver} out of 3`]);
});

test("in the texts: the penguins", () => {
  const known = PENGUINS.length - SET_ASIDE, scores = SHARES.map(score), first = scores.findIndex(({ near, cut }) => cut > near), real = scores[0];
  assert.deepEqual([PENGUINS.length, known, SET_ASIDE, DRAWS, total(SPECIES)], [274, 219, 55, 60, 123]);
  assert.ok(RUNS.every((run) => run.known.length === known && !run.fresh.some((i) => run.known.includes(i))));
  for (const name of NAMES) close(scores.at(-1)![name], 0.5, 0.015, name);
  assert.ok(NAMES.every((name) => real[name] <= real.near));
  // At least 54 of 55 right by tossing a coin: 55 ways to miss one, and one to miss none.
  assert.equal(Math.floor(2 ** 55 / 56 / 1e12), 643);
  assert.ok(real.near * 55 > 54);
  said(["Lo stesso si vede con 274 pinguini", `imparano da ${known} pinguini e rispondono sugli altri 55. Si ripete 60 volte`, `ne indovina ${inAll(real.near)} su 100`, "almeno 54 capiterebbe circa una volta su 643 mila miliardi", `Basta il ${SHARES[first]}%: ${inAll(scores[first].cut)} contro ${inAll(scores[first].near)}`],
    ["with 274 real penguins", `learn from ${known} penguins and answer for the other 55. This is repeated 60 times`, `gets ${inAll(real.near)} out of 100`, "at least 54 right would happen about once in 643 trillion times", `${SHARES[first]}% is enough: ${inAll(scores[first].cut)} against ${inAll(scores[first].near)}`]);
});

test("in the texts: the four drawings, and three hundred draws of each", () => {
  const scores = SHAPES.map((shape) => contest(shape, SEED)), best = scores.map((set) => winner(set, "fresh")), top = scores.map((set, i) => inAll(set[best[i]].fresh)), low = inAll(scores[1].logistic.fresh);
  assert.deepEqual([best, POINTS, NEW], [["logistic", "bayes", "near", "tree"], 200, 2000]);
  assert.ok(REAL_NAMES.every((name) => scores[1][name].fresh >= scores[1].logistic.fresh));
  said([`la logistica, con il ${top[0]}%`, `il Naive Bayes, con l'${top[1]}%`, `i vicini, con il ${top[2]}%`, `l'albero, con il ${top[3]}%`, `la logistica si ferma al ${low}%`],
    [`logistic regression, with ${top[0]}%`, `Naive Bayes, with ${top[1]}%`, `the neighbours, with ${top[2]}%`, `the tree, with ${top[3]}%`, `logistic regression stops at ${low}%`]);
  let agree = 0;
  const others: string[] = [];
  SHAPES.forEach((shape, i) => {
    for (let seed = 1; seed <= 300; seed++) {
      const set = contest(shape, seed), won = winner(set, "fresh");
      if (won !== best[i]) others.push(shape);
      agree += Number(winner(set, "tried") === won);
    }
  });
  assert.deepEqual(others, ["border"]);
  said(["In 300 sorteggi per ogni disegno ha vinto un altro metodo una volta sola, su un confine obliquo", `in ${agree} casi su 1200`], ["In 300 draws of each drawing another method won only once, on a slanted border", `in ${agree.toLocaleString("en")} cases out of 1,200`]);
});

test("in the texts: the stripes turned", () => {
  const at = (degrees: number) => turn(degrees, TURN_SEED), [flat, ten, half, up] = [0, 10, 45, 90].map(at);
  for (const degrees of [0, 5, 10, 25, 45, 70, 90]) assert.equal(inAll(at(degrees).near), inAll(flat.near));
  assert.ok(at(5).tree > at(5).near && ten.tree < ten.near);
  said([`ne indovina ${inAll(flat.tree)} su 100`, `scende a ${inAll(half.tree)}`, `restano a ${inAll(flat.near)} a ogni angolo`, `Bastano 10°: ${inAll(ten.tree)} per l'albero e ${inAll(ten.near)} per i vicini`, `torna a ${inAll(up.tree)}`],
    [`gets ${inAll(flat.tree)} out of 100`, `drops to ${inAll(half.tree)}`, `stay at ${inAll(flat.near)} at every angle`, `10° is enough: ${inAll(ten.tree)} for the tree and ${inAll(ten.near)} for the neighbours`, `back at ${inAll(up.tree)}`]);
});

test("in the texts: the exercises and the costs", () => {
  assert.equal((2 ** 10 - 1000) / 2, 12);
  assert.equal(mean(rightInEachWorld(Array(8).fill(1))), 4);
  assert.deepEqual([2 ** 3 * 3, 2 ** 20, 2 ** 20 * 20], [24, 1048576, 20971520]);
  for (const [locale, phrases] of [["it", ["1024 - 1000 = 24, e 24/2 = 12", "8 × 3 = 24 confronti, con 20 sono 1.048.576 × 20 = 20.971.520", "16 casi, il 13%", "prima solo in 12"]], ["en", ["1,024 - 1,000 = 24, and 24/2 = 12", "8 × 3 = 24 comparisons, with 20 it is 1,048,576 × 20 = 20,971,520", "16 cases, 13%", "first in only 12"]]] as const) {
    for (const phrase of phrases) assert.ok(textOf(locale).includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
  // (Bread good from 200 to 230 degrees: at most 15 from 215.)
  for (const heat of [199, 200, 215, 230, 231]) assert.equal(heat >= 200 && heat <= 230, Math.abs(heat - 215) <= 15);
});
