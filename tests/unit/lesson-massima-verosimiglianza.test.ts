// The lesson "La massima verosimiglianza": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { best, logLikelihood, logOf, tosses } from "../../src/contents/learn/lessons/massima-verosimiglianza/model.ts";
import { FARES } from "../../src/contents/learn/lessons/distribuzioni/samples.ts";
import { against, bellAt, COUNTS, fit, FLIPPERS, longProduct, plausible, withExtra, zeros } from "../../src/contents/learn/lessons/massima-verosimiglianza/samples.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);

test("the log-likelihood: the logarithm of the product, with its top at the share seen", () => {
  close(logLikelihood(tosses, 0.7), Math.log(0.7 ** 7 * 0.3 ** 3), 1e-9);
  for (const list of [tosses, [1, 0, 0, 0], [0, 1], [1, 1, 1, 0]]) {
    const up = list.filter((toss) => toss === 1).length;
    close(best(list), up / list.length, 0.0051, String(list));
    for (const p of [0.1, 0.5, 0.9]) close(logLikelihood(list, p), logOf(up, list.length, p), 1e-9);
  }
  // All on one side: the last percentage tried.
  assert.deepEqual([best([1, 1]), best([0, 0])], [0.99, 0.01]);
});

test("a long product is lost, its logarithm is not", () => {
  assert.ok(longProduct(1219).product > 0);
  assert.equal(longProduct(1220).product, 0);
  close(longProduct(2000).sum, 200 * logLikelihood(tosses, 0.7), 1e-6);
  // The zeros after the point, against the number itself.
  for (const count of [100, 500, 1000]) {
    const { product, sum } = longProduct(count);
    assert.equal(zeros(sum), -Number(product.toExponential().split("e")[1]) - 1);
  }
});

test("the plausible values: a seventh of the top at both edges, half as wide with four times the tosses", () => {
  const widths = COUNTS.map((all) => {
    const [low, high] = plausible(all);
    for (const p of [low, high]) close(against(all, p), 1 / 7, 1e-6);
    assert.ok(low < 0.7 && high > 0.7);
    return high - low;
  });
  for (let i = 1; i < widths.length; i++) close(widths[i] / widths[i - 1], 0.5, 0.05);
  // About 95 times in 100 the range holds the true value (worked out for every count of 160 tosses, true value 70%).
  const all = 160;
  let chance = 0, choose = 0;
  for (let up = 0; up <= all; up++) {
    if (up) choose += Math.log((all - up + 1) / up);
    const share = up / all, top = up && up < all ? logOf(up, all, share) : 0;
    if (logOf(up, all, 0.7) >= top - Math.log(7)) chance += Math.exp(choose + logOf(up, all, 0.7));
  }
  close(chance, 0.95, 0.015);
});

test("the most plausible bell has the mean and the deviation of the values", () => {
  const center = FLIPPERS.reduce((a, b) => a + b, 0) / FLIPPERS.length, spread = Math.sqrt(FLIPPERS.reduce((sum, x) => sum + (x - center) ** 2, 0) / FLIPPERS.length);
  assert.deepEqual([FLIPPERS.length, center.toFixed(0), spread.toFixed(1)], [151, "190", "6.5"]);
  for (const [c, s] of [[center + 0.3, spread], [center - 0.3, spread], [center, spread + 0.2], [center, spread - 0.2]]) assert.ok(fit(c, s) < fit(center, spread));
  // On the notches of the sliders too, and nowhere else.
  for (let c = 180; c <= 200; c++) for (let s = 4; s <= 12; s += 0.5) if (c !== 190 || s !== 6.5) assert.ok(fit(c, s) < fit(190, 6.5), `${c} ${s}`);
  close(Array.from({ length: 2000 }, (_, i) => bellAt(-10 + i / 100, 0, 1) / 100).reduce((a, b) => a + b, 0), 1, 1e-6);
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/massima-verosimiglianza/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("in the texts: the ten tosses", () => {
  const at = (p: number) => Math.exp(logLikelihood(tosses, p)), sum = (p: number) => logLikelihood(tosses, p).toFixed(2);
  assert.equal(2 ** tosses.length, 1024);
  close(10000 * at(0.5), 10, 0.3);
  assert.ok(at(0.5) < at(0.7) / 2);
  said([`fa ${at(0.5).toFixed(5)}, circa 10 volte`, `escono ${(10000 * at(0.7)).toFixed(1)} volte su 10 000`, `verosimiglianza di 70% è ${at(0.7).toFixed(4)}`, `ln 0.7 = ${Math.log(0.7).toFixed(3)}`, `ln 0.3 = ${Math.log(0.3).toFixed(3)}`, `= ${sum(0.7)}`, `= ${sum(0.5)}`, `di 0.5 è ${Math.log(0.5).toFixed(3)}`],
    [`makes ${at(0.5).toFixed(5)}, about 10 times`, `come out ${(10000 * at(0.7)).toFixed(1)} times in 10,000`, `likelihood of 70% is ${at(0.7).toFixed(4)}`, `ln 0.7 = ${Math.log(0.7).toFixed(3)}`, `ln 0.3 = ${Math.log(0.3).toFixed(3)}`, `= ${sum(0.7)}`, `= ${sum(0.5)}`, `of 0.5 is ${Math.log(0.5).toFixed(3)}`]);
});

test("the texts: costs and limits", () => {
  // The logarithms the lesson's code takes, against one for each toss and position.
  const real = Math.log;
  let taken = 0;
  Math.log = (x) => (taken++, real(x));
  try {
    best(tosses);
  } finally {
    Math.log = real;
  }
  const positions = 99, percent = (share: number) => (100 * share).toFixed(0), range = (all: number) => plausible(all).map(percent);
  assert.ok(Math.abs(positions ** 3 / 1e6 - 1) < 0.03);

  // The most plausible bell is the mean and the deviation: with one flipper written wrong, and for prices.
  const bell = (values: readonly number[]) => {
    const center = values.reduce((sum, x) => sum + x, 0) / values.length;
    return { center, spread: Math.sqrt(values.reduce((sum, x) => sum + (x - center) ** 2, 0) / values.length) };
  };
  const wrong = [...FLIPPERS];
  wrong[wrong.indexOf(190)] = 1900;
  const [before, after, prices] = [FLIPPERS, wrong, FARES].map(bell);
  let under = 0;
  for (let x = -600; x < 0; x += 0.01) under += 0.01 * bellAt(x + 0.005, prices.center, prices.spread);
  assert.ok(FARES.every((fare) => fare >= 0));

  const [ten, copied, most] = [10, 40, 640].map(range);
  said(
    [`Con ${tosses.length} lanci e ${positions} posizioni sono ${tosses.length * positions} logaritmi. Il codice della lezione ne fa ${taken}`, `da ${ten[0]}% a ${ten[1]}%, con 640 solo quelle da ${most[0]}% a ${most[1]}%`, `${logLikelihood(tosses, 0.7).toFixed(2)} serve soltanto`, `99 × 99 = ${positions ** 2}`,
      `da ${before.center.toFixed(0)} a ${after.center.toFixed(0)}, e la larghezza da ${before.spread.toFixed(1)} a ${after.spread.toFixed(0)}`, `sotto zero il ${percent(under)}% dei biglietti`, `da ${ten.join("–")}% a ${copied.join("–")}%`],
    [`With ${tosses.length} tosses and ${positions} positions that is ${tosses.length * positions} logarithms. The code of the lesson takes ${taken}`, `from ${ten[0]}% to ${ten[1]}% are plausible, with 640 only those from ${most[0]}% to ${most[1]}%`, `${logLikelihood(tosses, 0.7).toFixed(2)} is only useful`, `99 × 99 = ${positions ** 2}`,
      `from ${before.center.toFixed(0)} to ${after.center.toFixed(0)}, and the width from ${before.spread.toFixed(1)} to ${after.spread.toFixed(0)}`, `puts ${percent(under)}% of the tickets below zero`, `from ${ten.join("–")}% to ${copied.join("–")}%`],
  );
});

test("in the texts: the ranges, the bell, the imaginary tosses", () => {
  const range = (all: number) => plausible(all).map((p) => (100 * p).toFixed(0));
  const [ten, , hundreds, most] = COUNTS.map(range);
  assert.deepEqual(COUNTS.map((all) => plausible(all)[1] - plausible(all)[0] < 0.1), [false, false, false, true]);
  said([`da ${ten[0]}% a ${ten[1]}%`, `Con 640 lanci vanno da ${most[0]}% a ${most[1]}%. Con 160 vanno ancora da ${hundreds[0]}% a ${hundreds[1]}%`, `con ${fit(190, 6.5).toFixed(3)}`],
    [`from ${ten[0]}% to ${ten[1]}%`, `With 640 tosses they go from ${most[0]}% to ${most[1]}%. With 160 they still go from ${hundreds[0]}% to ${hundreds[1]}%`, `with ${fit(190, 6.5).toFixed(3)}`]);
  assert.ok(withExtra("three", 2) > 0.7 && withExtra("three", 3) < 0.7);
  const few = (100 * withExtra("three", 3)).toFixed(1), many = (100 * withExtra("hundreds", 3)).toFixed(1);
  said([`= ${few}%`, `da 70% a ${many}%`, `circa ${(100 / 22).toFixed(1)}%`], [`= ${few}%`, `from 70% to ${many}%`, `about ${(100 / 22).toFixed(1)}%`]);
});
