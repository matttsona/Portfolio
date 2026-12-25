// The lesson "Naive Bayes": the sum of the pushes against the plain product of the probabilities, and the numbers in its
// two texts against the code. (The same counts were also given to scikit-learn's BernoulliNB: same four outcomes.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { generator } from "../../src/contents/learn/lessons/gradient-boosting/rivals.ts";
import { KEPT, WORDS } from "../../src/contents/learn/lessons/knn/messages.ts";
import { extra, frequency, having, messages, probability, score, scorer, startOf, wordsOf, type Table } from "../../src/contents/learn/lessons/naive-bayes/model.ts";
import { aside, countsOf, judge, MESSAGES, ratioOf, table } from "../../src/contents/learn/lessons/naive-bayes/messages.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/naive-bayes");
const near = (value: number, expected: number, within = 1e-9) => assert.ok(Math.abs(value - expected) < within, `${value} is not ${expected}`);
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replace(/<\/?En>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const point = (share: number, digits = 1) => String(Number((100 * share).toFixed(digits)));

/** Bayes with nothing clever: the probability of the whole message in each group, multiplied out. */
function byProduct(words: Set<string>, k: number) {
  const [spam, good] = (["spam", "good"] as const).map((side) => table.words.reduce((product, entry) => {
    const share = (entry[side] + k) / (table[side] + 2 * k);
    return product * (words.has(entry.word) ? share : 1 - share);
  }, table[side] / (table.spam + table.good)));
  return { spam, good, share: spam / (spam + good) };
}

test("the pushes give what the products give", () => {
  let least = 1;
  for (const { words } of aside) {
    const set = new Set(words), total = [...score(set, table, 1)].at(-1)!.total, plain = byProduct(set, 1);
    near(probability(total), plain.share);
    near(scorer(table, 1)(words), total);
    least = Math.min(least, plain.spam / (table.spam / (table.spam + table.good)));
  }
  assert.equal(Math.floor(-Math.log10(least)), 65);
  said(["65 zeri dopo la virgola"], ["65 zeros after the decimal point"]);
});

test("the data: the counts, and the messages set aside", () => {
  assert.deepEqual([table.spam, table.good, table.words.length, aside.length], [476, 3594, 300, 1017]);
  assert.equal(aside.filter(({ y }) => y).length, 111);
  assert.equal(new Set(table.words.map(({ word }) => word)).size, 300);
  for (const { spam, good } of table.words) assert.ok(spam <= table.spam && good <= table.good && spam + good > 0);
  const free = countsOf("free"), call = countsOf("call");
  assert.deepEqual([(table.spam / table.good).toFixed(3), point(free.spam / table.spam), point(free.good / table.good), ratioOf(free).toFixed(1), ratioOf(countsOf("home")).toFixed(3), point(call.spam / table.spam, 0)], ["0.132", "23.7", "1.1", "20.8", "0.118", "40"]);
  said(["= 0.132", "nel 23.7% degli spam e nell'1.1% dei buoni: è 20.8 volte", "moltiplichi per 0.118"], ["= 0.132", "in 23.7% of the spam and in 1.1% of the good messages: it is 20.8 times", "multiply by 0.118"]);
  assert.deepEqual([countsOf("he").spam, countsOf("prize").good], [0, 0]);
});

test("the exercises done by hand", () => {
  const start = table.spam / table.good, free = start * ratioOf(countsOf("free"));
  assert.deepEqual([free.toFixed(2), ratioOf(countsOf("ok")).toFixed(3), (free * ratioOf(countsOf("ok"))).toFixed(2)], ["2.76", "0.156", "0.43"]);
  for (const word of ["ok", "home", "me"]) assert.ok(free * ratioOf(countsOf(word)) < 1, word);
  for (const word of ["win", "call", "now", "you"]) assert.ok(free * ratioOf(countsOf(word)) > 1, word);
  near(frequency(0, 8, 1), 0.1);
  near(probability(-1 + 4 - 2 + 1), 0.8);
  near(probability(Math.log2(6 * 0.5)), 0.75);
  near(probability(Math.log2(9)), 0.9);
  assert.deepEqual([having, messages, extra], [countsOf("prize").good, table.good, 1]);
  assert.equal(point(frequency(having, messages, extra), 2), "0.03");
  const he = (["spam", "good"] as const).map((side) => ["he", "won", "a", "prize"].reduce((product, word) => product * frequency(countsOf(word)[side], table[side], 1), table[side]));
  assert.equal(point(he[0] / (he[0] + he[1]), 2), "99.05");
  said(["99.05%"], ["99.05%"]);
});

test("the walk over the 300 words", () => {
  assert.equal(startOf(table).toFixed(2), "-2.92");
  const steps = [...score(new Set(MESSAGES[3].split(" ")), table, 1)], off = steps.filter(({ there }) => !there);
  assert.deepEqual([off.length, off.reduce((sum, { push }) => sum + push, 0).toFixed(2), point(probability(steps.at(-1)!.total)), point(probability(scorer(table, 1, false)(MESSAGES[3].split(" "))), 0)], [298, "-6.85", "1.2", "58"]);
  said(["sono 298, e da sole spingono di −6.85: la risposta scende all'1.2%", "al 58%"], ["are 298, and on their own they push by −6.85: the answer falls to 1.2%", "at 58%"]);
  // Every line fits its drawing.
  for (const message of MESSAGES) for (const { total } of score(new Set(message.split(" ")), table, 1)) assert.ok(total > -20 && total < 10);
});

test("the test on the messages set aside", () => {
  const present = judge(1, false), all = judge(1, true);
  assert.deepEqual([present, all], [{ tp: 110, fp: 55, fn: 1, tn: 851 }, { tp: 102, fp: 9, fn: 9, tn: 897 }]);
  const row = ({ tp, fp, fn }: typeof all) => `| ${fp} | ${fn} | ${point(tp / (tp + fp))}% | ${point(tp / (tp + fn))}% |`;
  said([row(present), row(all), `l'${point(906 / 1017)}% di risposte giuste`, `al ${point((all.tp + all.tn) / 1017)}%`], [row(present), row(all), `${point(906 / 1017)}% of right answers`, `to ${point((all.tp + all.tn) / 1017)}%`]);
  assert.ok(judge(50, true).fp + judge(50, true).fn > 20 && judge(1, false).fp + judge(1, false).fn > 20);
});

test("the message that gets through, the empty one, and how sure the filter is", () => {
  const total = scorer(table, 1);
  assert.equal(point(probability(total(wordsOf("did you win a free one? ok see you later"))), 2), "0.86");
  assert.equal(point(probability(total([])), 2), "0.09");
  said(["0.86%", "è 0.09%"], ["0.86%", "is 0.09%"]);
  const answers = aside.map(({ y, words }) => ({ y, p: probability(total(words)) }));
  assert.equal(answers.filter(({ p }) => p < 0.01 || p > 0.99).length, 942);
  const expected = answers.reduce((sum, { p }) => sum + Math.min(p, 1 - p), 0), real = answers.filter(({ y, p }) => p >= 0.5 !== (y === 1)).length;
  assert.deepEqual([expected.toFixed(0), real], ["8", 18]);
  said(["Per 942 messaggi", "circa 8 errori. Sono 18"], ["For 942 messages", "about 8 errors. There are 18"]);
});

test("the texts: costs and limits", () => {
  const learnt = table.spam + table.good, cells = learnt * table.words.length;
  said(
    [`Con 1000 messaggi invece di ${learnt} gli errori salgono in media solo da 18 a 22, su ${aside.length}`, `${table.words.length} × 2 = ${2 * table.words.length} numeri`, `: ${table.words.length} somme`, "si aspettava 8 errori, e ne ha fatti 18"],
    [`With 1000 messages instead of ${learnt} the errors only rise from 18 to 22 on average, out of ${aside.length}`, `${table.words.length} × 2 = ${2 * table.words.length} numbers`, `: ${table.words.length} additions`, "expected 8 errors and made 18"],
  );
  assert.ok(textOf("it").includes(`${learnt} × 300 = ${cells.toLocaleString("de")} caselle`) && textOf("en").includes(`${learnt} × 300 = ${cells.toLocaleString("en")} cells`));
  // A thousand messages, drawn thirty times, against all of them.
  const learn = (messages: typeof KEPT): Table => {
    const words = WORDS.map((word) => ({ word, spam: 0, good: 0 }));
    for (const { spam, words: there } of messages) for (const i of there) words[i][spam ? "spam" : "good"]++;
    const spam = messages.filter((message) => message.spam).length;
    return { spam, good: messages.length - spam, words };
  };
  const errors = (learnt: Table) => aside.filter(({ y, words }) => scorer(learnt, 1)(words) >= 0 !== (y === 1)).length;
  assert.equal(errors(learn(KEPT)), 18);
  const drawn = Array.from({ length: 30 }, (_, seed) => {
    const random = generator(seed + 1), order = [...KEPT];
    for (let i = 0; i < 1000; i++) {
      const j = i + random(order.length - i);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return errors(learn(order.slice(0, 1000)));
  });
  assert.equal(Math.round(drawn.reduce((a, b) => a + b, 0) / drawn.length), 22);
  // The word written another way is out of the vocabulary.
  assert.ok(!wordsOf("fr33").some((word) => WORDS.includes(word)));
});
