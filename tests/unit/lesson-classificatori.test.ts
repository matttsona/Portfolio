// The lesson "Quattro classificatori, gli stessi messaggi di spam": the comparison against a plain count, and the
// numbers in its two texts against the results.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { aside, table } from "../../src/contents/learn/lessons/naive-bayes/messages.ts";
import { corrected, differences, mean, spread, threshold } from "../../src/contents/learn/lessons/quattro-classificatori/model.ts";
import { COSTS, DRAWS, errorsOf, firstOf, METHODS, MISSED, NEVER, PRICES } from "../../src/contents/learn/lessons/quattro-classificatori/results.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/quattro-classificatori");
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'").replace(/<\/?(En|Concept|Term)[^>]*>/g, "");
/** The Italian phrase is written with points: "0.132" is looked for as "0,132". */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const short = (value: number, digits = 2) => String(Number(value.toFixed(digits)));
const pair = (a: string, b: string) => {
  const all = differences(errorsOf(a), errorsOf(b));
  return { mean: short(mean(all)), spread: short(spread(all)), first: all.filter((d) => d > 0).length, second: all.filter((d) => d < 0).length, even: all.filter((d) => d === 0).length, corrected: corrected(all, 1017, 4070).toFixed(2) };
};

test("differences, mean and spread by hand", () => {
  assert.deepEqual(differences([18, 22], [22, 23]), [4, 1]);
  assert.equal(mean([4, 1, 0, 1, 2]), 1.6);
  assert.equal(spread([1, 3]), Math.SQRT2);
  assert.deepEqual([threshold(1), threshold(4)], [0.5, 0.8]);
});

test("the twenty draws", () => {
  assert.deepEqual([DRAWS.length, METHODS.join()], [20, "nb,lr,knn,rf"]);
  assert.deepEqual([DRAWS[0].errors, DRAWS[1].errors], [[18, 22, 21, 14], [22, 23, 28, 24]]);
  assert.equal(DRAWS.filter(({ errors }) => firstOf(errors).join() === "nb").length, 11);
  assert.equal(DRAWS.filter(({ errors }) => !firstOf(errors).includes("rf")).length, 14);
  assert.deepEqual([Math.min(...errorsOf("nb")), Math.max(...errorsOf("nb"))], [9, 30]);
  assert.equal(Math.round(NEVER), 118);
  assert.deepEqual(["nb", "lr"].map((m) => spread(errorsOf(m)).toFixed(2)), ["4.91", "5.28"]);
  said(["succede 11 volte su 20", "In altri 14 sorteggi", "da 9 a 30 errori", "variano di 4.91", "logistica di 5.28", "sbaglia in media 118"], ["happens 11 times out of 20", "In 14 other draws", "from 9 to 30 errors", "vary by 4.91", "regression by 5.28", "gets 118 messages wrong"]);
});

test("the six pairs of the table", () => {
  const it = { nb: "Naive Bayes", lr: "Logistica", knn: "KNN", rf: "Foresta" }, en = { nb: "Naive Bayes", lr: "Logistic", knn: "KNN", rf: "Forest" };
  for (const [a, b] of [["nb", "lr"], ["nb", "rf"], ["lr", "rf"], ["nb", "knn"], ["lr", "knn"], ["rf", "knn"]] as const) {
    const now = pair(a, b), row = (names: typeof it, even: string) => {
      const last = (name: string) => (name === "KNN" || name === "Naive Bayes" ? name : name.toLowerCase());
      const who = [`${names[a]} ${now.first}`, now.second && `${last(names[b])} ${now.second}`, now.even && `${even} ${now.even}`].filter(Boolean).join(", ");
      return `| ${names[a]}, ${last(names[b])} | ${now.mean} | ${now.spread} | ${who} |`;
    };
    said([row(it, "pari")], [row(en, "even")]);
  }
  assert.deepEqual([["nb", "lr"], ["nb", "rf"], ["nb", "knn"]].map(([a, b]) => pair(a, b).corrected), ["0.94", "1.10", "3.63"]);
  said(["dà 0.94, contro foresta 1.10", "dà 3.63"], ["gives 0.94, against the forest 1.10", "gives 3.63"]);
  assert.deepEqual(differences(errorsOf("nb"), errorsOf("lr")).slice(0, 5), [4, 1, 0, 1, 2]);
  assert.equal(short(spread([4, 1, 0, 1, 2])), "1.52");
  // Whichever way round the reader puts them, only this pair wins every time.
  const always = METHODS.flatMap((a) => METHODS.filter((b) => pair(a, b).first === 20).map((b) => `${a}-${b}`));
  assert.deepEqual(always, ["nb-knn"]);
});

test("the forty hard messages", () => {
  const wrong = MISSED.map(({ wrong }) => wrong.filter(Boolean).length);
  assert.deepEqual([MISSED.length, wrong.filter((n) => n === 4).length, wrong.slice(-7).every((n) => n === 4)], [40, 7, true]);
  assert.deepEqual(METHODS.map((_, m) => MISSED.filter(({ wrong }) => wrong[m]).length), DRAWS[0].errors);
  assert.ok(MISSED.slice(33, 39).every(({ spam }) => spam) && !MISSED[39].spam);
  assert.deepEqual([MISSED[34].words, MISSED[34].known, MISSED[34].all, MISSED[35].words], ["for your", 2, 5, "you a are call"]);
  assert.ok(MISSED[39].words.includes("sent us contact service customer"));
});

test("the errors expected and the prices", () => {
  const expected = METHODS.map((_, m) => mean(DRAWS.map(({ expected }) => expected[m])).toFixed(1)), made = METHODS.map((m) => short(mean(errorsOf(m))));
  const it = ["Naive Bayes", "Logistica", "KNN", "Foresta"], en = ["Naive Bayes", "Logistic", "KNN", "Forest"];
  const rows = (names: string[]) => names.map((name, m) => `| ${name} | ${expected[m]} | ${made[m]} |`);
  said(rows(it), rows(en));
  const at = (price: number) => COSTS.map((row) => row[PRICES.indexOf(price)]);
  assert.deepEqual(PRICES.filter((price) => at(price)[2].fit === Math.min(...at(price).map(({ fit }) => fit))), [50]);
  assert.deepEqual([short(at(50)[2].fit), short(at(50)[1].fit)], ["66.25", "75.2"]);
  assert.deepEqual(PRICES.filter((price) => at(price)[3].fit > at(price)[3].half), [2, 5, 10, 20]);
  said(["66.25 contro 75.2"], ["66.25 against 75.2"]);
});

test("the texts: costs and limits", () => {
  const messages = table.spam + table.good, words = table.words.length, cells = messages * words, trainings = DRAWS.length * METHODS.length;
  const pairs = pair("nb", "lr"), others = DRAWS.filter(({ errors }) => !firstOf(errors).includes("rf")).length;
  assert.deepEqual([firstOf(DRAWS[0].errors), pair("nb", "knn").first, messages + aside.length], [["rf"], DRAWS.length, 5087]);
  said(
    [`${DRAWS.length} sorteggi per ${METHODS.length} metodi sono ${trainings} addestramenti`, `variano di ${spread(errorsOf("nb")).toFixed(2)}, la sua differenza dalla logistica solo di ${pairs.spread}`, `resta dietro a Naive Bayes ${DRAWS.length} volte su ${DRAWS.length}`, `in altri ${others} su ${DRAWS.length} non è la prima`, "dagli stessi 5087 messaggi, quindi"],
    [`${DRAWS.length} draws for ${METHODS.length} methods make ${trainings} trainings`, `vary by ${spread(errorsOf("nb")).toFixed(2)}, its difference from logistic regression only by ${pairs.spread}`, `stays behind Naive Bayes ${DRAWS.length} times out of ${DRAWS.length}`, `in ${others} of the other draws is not first`, "from the same 5087 messages, so"],
  );
  assert.ok(textOf("it").includes(`${messages} × ${words} = ${cells.toLocaleString("de")} caselle`) && textOf("en").includes(`${messages} × ${words} = ${cells.toLocaleString("en")} cells`));
});
