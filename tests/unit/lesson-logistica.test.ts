// The lesson "La regressione logistica": the descent against the slope measured by hand, and the numbers in its two
// texts against the code. (Those of the brake and of the final test come from scikit-learn: data/freno.json.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { cost, costOf, learn, learnWords, rate, sigmoid, slopes, steps, straight, totalOf, x, y } from "../../src/contents/learn/lessons/regressione-logistica/model.ts";
import { all, aside, errorsFrom, groups, learnt, tens, WORDS, wordsAside, wordsLearnt } from "../../src/contents/learn/lessons/regressione-logistica/messages.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/regressione-logistica");
const json = (path: string) => JSON.parse(readFileSync(resolve(folder, path), "utf-8"));
const near = (value: number, expected: number, within = 1e-9) => assert.ok(Math.abs(value - expected) < within, `${value} is not ${expected}`);
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replace(/<\/?(En|Concept|Term)[^>]*>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const point = (share: number, digits = 1) => String(Number((100 * share).toFixed(digits)));
const last = <T>(values: Iterable<T>) => [...values].at(-1)!;

test("the slopes are those of the cost, measured by moving a little", () => {
  const step = 1e-5;
  for (const [w, b] of [[0, 0], [0.4, -2], [-1, 0.5]]) {
    const { slopeW, slopeB } = slopes(x, y, w, b);
    near(slopeW, (costOf(x, y, w + step, b) - costOf(x, y, w - step, b)) / (2 * step), 1e-6);
    near(slopeB, (costOf(x, y, w, b + step) - costOf(x, y, w, b - step)) / (2 * step), 1e-6);
  }
  assert.equal([...learn(x, y, rate, steps)].length, steps + 1);
  // The descent with many weights is the same one: a single word is a measure that is 0 or 1.
  const messages = [1, 1, 0, 0, 1].map((there, i) => ({ y: [1, 1, 0, 1, 0][i], words: there ? [0] : [] }));
  const one = last(learnWords(messages, 1, 0.5, 30, 1)), plain = last(learn([1, 1, 0, 0, 1], [1, 1, 0, 1, 0], 0.5, 30));
  near(one.w[0], plain.w);
  near(one.b, plain.b);
});

test("the data, and the shares by digits", () => {
  const count = (rows: typeof learnt) => rows.reduce(([s, g], [, spam, good]) => [s + spam, g + good], [0, 0]);
  assert.deepEqual([count(learnt), count(aside)], [[476, 3594], [111, 906]]);
  assert.deepEqual([WORDS.length, wordsLearnt.length, wordsAside.length, wordsLearnt.filter(({ y }) => y).length, wordsAside.filter(({ y }) => y).length], [300, 4070, 1017, 476, 111]);
  // The same list, in the same order, as the lesson before.
  const before = JSON.parse(readFileSync(resolve(folder, "../naive-bayes/data/sms.json"), "utf-8"));
  assert.deepEqual(WORDS, before.words.map(([word]: [string]) => word));
  before.words.forEach(([, spam]: [string, number], i: number) => assert.equal(wordsLearnt.filter(({ y, words }) => y && words.includes(i)).length, spam));
  const [none, many] = [groups[0], groups.at(-1)!];
  assert.deepEqual([none.count, none.spam, point(none.share), many.count, many.spam, point(many.share), many.from], [3048, 33, "1.1", 236, 235, "99.6", 16]);
  said(["3048 messaggi senza nessuna cifra gli spam sono 33, l'1.1%", "236 con 16 cifre o più sono 235, il 99.6%"], ["3048 messages with no digits at all, 33 are spam: 1.1%", "236 with 16 digits or more, 235 are: 99.6%"]);
  const lengths = json("data/digits.json").lengths as [number, number, number][];
  assert.deepEqual([lengths.reduce((sum, [, s, g]) => sum + s + g, 0), lengths[0], lengths[2], lengths[4]], [4070, [0, 7, 1216], [140, 248, 230], [200, 0, 82]]);
  said(["248 su 478", "7 su 1223", "0 su 82"], ["248 out of 478", "7 out of 1223", "0 out of 82"]);
});

test("the straight line leaves the edges", () => {
  const { a, b } = straight(all.x, all.y);
  assert.ok(a * 20 + b < 1 && a * 21 + b > 1);
  assert.equal(point(a * 30 + b), "143.1");
  said(["Da 21 cifre in su. A 30 dice 143.1%"], ["From 21 digits up. At 30 it says 143.1%"]);
});

test("the cost of an answer", () => {
  assert.deepEqual([0.96, 0.99, 0.5].map((p) => cost(p, 0).toFixed(2)), ["3.22", "4.61", "0.69"]);
  assert.ok(cost(0.95, 0) < 3);
  const sum = (shares: number[]) => shares.reduce((total, p) => total + cost(p, 1), 0);
  assert.deepEqual([sum([0.9, 0.9, 0.01]).toFixed(1), sum([0.9, 0.45, 0.45]).toFixed(1), cost(0.9, 1).toFixed(2), cost(0.45, 1).toFixed(2)], ["4.8", "1.7", "0.11", "0.80"]);
  said(["fa 3.22", "sale a 4.61", "circa 4.8: 0.11 due volte, più 4.61", "circa 1.7: 0.11, più 0.80 due volte"], ["is 3.22", "up to 4.61", "about 4.8: 0.11 twice, plus 4.61", "about 1.7: 0.11, plus 0.80 twice"]);
});

test("the descent on the digits, and what the weight says", () => {
  const costs = (rate: number, steps: number) => [...learn(tens, all.y, rate, steps)].map(({ w, b }) => costOf(tens, all.y, w, b));
  const eight = costs(8, 60);
  assert.deepEqual([eight[0].toFixed(3), eight[60].toFixed(3)], ["0.693", "0.107"]);
  const rises = (rate: number) => costs(rate, 60).some((value, i, list) => i > 0 && value > list[i - 1]);
  assert.deepEqual([rises(21), rises(22)], [false, true]);
  const { w, b } = last(learn(tens, all.y, 8, 1500)), more = Math.exp(w / 10), moved = (p: number) => (p / (1 - p) * more) / (1 + p / (1 - p) * more);
  assert.deepEqual([w.toFixed(2), b.toFixed(2), (w / 10).toFixed(3), (-b / w * 10).toFixed(1), more.toFixed(2), point(moved(0.5), 0), point(moved(0.99))], ["6.82", "-4.09", "0.682", "6.0", "1.98", "66", "99.5"]);
  said(["parte da 0.693", "è a 0.107", "w = 6.82 ogni dieci cifre e b = −4.09", "Il peso è 0.682", "cioè 1.98", "porta al 66%, dal 99% porta al 99.5%", "Dal 22 in su"], ["starts from 0.693", "it is at 0.107", "w = 6.82 for every ten digits and b = −4.09", "The weight is 0.682", "or 1.98", "takes you to 66%, from 99% to 99.5%", "From 22 up"]);
  assert.deepEqual(errorsFrom(aside, 6), { fp: 7, fn: 19 });
  said(["26 errori: 7 buoni bloccati e 19 spam sfuggiti"], ["26 errors: 7 good ones blocked and 19 spam let through"]);
});

test("the exercises done by hand", () => {
  near(sigmoid(0.5 * 8 - 4), 0.5);
  near(sigmoid(Math.log(8)), 8 / 9);
  assert.equal(point(8 / 9), "88.9");
});

test("the word written more than once", () => {
  const i = WORDS.indexOf("call"), having = wordsLearnt.filter(({ words }) => words.includes(i));
  assert.deepEqual([having.length, having.filter(({ y }) => y).length], [327, 190]);
  const start = 476 / 3594, push = 190 / 476 / (137 / 3594), naive = (copies: number) => { const r = start * push ** copies; return r / (1 + r); };
  assert.deepEqual([point(190 / 327), point(naive(1)), point(naive(3), 2)], ["58.1", "58.1", "99.35"]);
  assert.ok(naive(2) < 0.99);
  // Three copies: the descent gives each a third of the weight, and the answer is the share as counted.
  const { w, b } = last(learnWords(wordsLearnt.map(({ y, words }) => ({ y, words: words.includes(i) ? [0, 1, 2] : [] })), 3, 1, 1500, 1500));
  near(w[0], w[1]);
  near(w[1], w[2]);
  near(sigmoid(totalOf({ y: 1, words: [0, 1, 2] }, w, b)), 190 / 327, 1e-3);
  said(["Ne bastano 3: 99.35%. La quota vera è sempre 58.1%"], ["3 are enough: 99.35%. The true share is always 58.1%"]);
});

test("the descent on the 300 words", () => {
  const { w, b } = last(learnWords(wordsLearnt, WORDS.length, 4, 400, 400));
  assert.equal(wordsAside.filter((message) => totalOf(message, w, b) >= 0 !== (message.y === 1)).length, 15);
  const weight = (word: string) => w[WORDS.indexOf(word)];
  assert.ok(weight("he") < -0.5 && Math.abs(weight("you")) < 0.2 && weight("txt") > 3);
  said(["errori sui messaggi tenuti da parte sono 15"], ["there are 15 errors on the messages set aside"]);
});

test("the brake and the final test, as in the table", () => {
  const { brakes, aside: judged } = json("data/freno.json");
  const of = (alpha: number) => brakes.find((brake: { alpha: number }) => brake.alpha === alpha), errors = (alpha: number) => of(alpha).folds.reduce((sum: number, value: number) => sum + value, 0);
  const best = brakes.reduce((a: { alpha: number }, c: { alpha: number }) => (errors(c.alpha) < errors(a.alpha) ? c : a)).alpha;
  assert.deepEqual([best, errors(0.3), of(0.001).learnt, errors(0.001), of(0.001).largest.toFixed(1), errors(100)], [0.3, 89, 4, 167, "27.4", 344]);
  said(["È α = 0.3, con 89 errori", "in validazione 167", "arriva a 27.4", ": 344."], ["It is α = 0.3, with 89 errors", "167 in validation", "reaches 27.4", ": 344."]);
  const row = ({ FP, FN, expected }: Record<string, number>) => `| ${FP} | ${FN} | ${FP + FN} | ${Math.round(expected)} |`;
  for (const outcome of [judged.words, judged.wordsAndDigits, { FP: 9, FN: 9, expected: 8 }]) {
    assert.ok(!("TP" in outcome) || outcome.TP + outcome.FN === 111);
    said([row(outcome)], [row(outcome)]);
  }
});

test("the eight messages: when they come apart the weights never stop", () => {
  const end = last(learn(x, y, rate, steps));
  assert.deepEqual([end.w.toFixed(2), end.b.toFixed(2)], ["0.40", "-2.16"]);
  const apart = y.map((value, i) => (i === 5 ? 1 : value)), at = (steps: number) => last(learn(x, apart, 0.4, steps)).w;
  assert.ok(at(2000) > 1.5 * at(200) && at(6000) > at(2000) + 0.3);
});

test("the texts: costs and limits", () => {
  const cells = wordsLearnt.length * WORDS.length, product = `${wordsLearnt.length} × ${WORDS.length}`;
  const { brakes, aside: { words, wordsAndDigits } } = json("data/freno.json"), weak = brakes.find(({ alpha }: { alpha: number }) => alpha === 0.001);
  const [errors, fewer] = [words, wordsAndDigits].map(({ FP, FN }) => FP + FN), promised = Math.round(words.expected), judged = weak.folds.reduce((sum: number, value: number) => sum + value, 0);
  said(
    [`400 passi ne leggono ${Math.floor((400 * cells) / 1e6)} milioni`, `qui ${WORDS.length + 1} numeri`, `prometteva ${promised} errori, e ne ha fatti ${errors}`, `scesi da ${errors} a ${fewer}`, `Con α = 0.001 sbagliava ${weak.learnt} messaggi già visti, e ${judged} in validazione`],
    [`400 steps read ${Math.floor((400 * cells) / 1e6)} million of them`, `here ${WORDS.length + 1} numbers`, `promised ${promised} errors, and made ${errors}`, `went down from ${errors} to ${fewer}`, `With α = 0.001 it got ${weak.learnt} of the messages already seen wrong, and ${judged} in validation`],
  );
  assert.ok(textOf("it").includes(`${product} = ${cells.toLocaleString("de")} caselle`) && textOf("en").includes(`${product} = ${cells.toLocaleString("en")} cells`));
});
