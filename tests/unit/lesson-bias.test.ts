// tests/unit/lesson-bias.test.ts
// The lesson "Bias e varianza": what thousands of drawn days give against the exact values, and the numbers in its two
// texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { bestNotch, COUNT, DAYS, HOURS, KNOB, measure, NOISE, REPEATS, TRUTH, truthAt, twenty, withRepeats } from "../../src/contents/learn/lessons/bias-e-varianza/days.ts";
import { answers, learn, mean, pieces, split, truth } from "../../src/contents/learn/lessons/bias-e-varianza/model.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);

test("every notch cuts the day into intervals with as many measures", () => {
  for (const m of KNOB) assert.equal(COUNT % m, 0);
  assert.deepEqual(learn([1, 3, 5, 9], 2), [2, 7]);
});

test("the noise has mean 0 and the spread it says, and a seed is always the same day", () => {
  const errors = Array.from({ length: 400 }, (_, i) => measure(i + 1).map((y, h) => y - TRUTH[h])).flat();
  close(mean(errors), 0, 0.05);
  close(Math.sqrt(mean(errors.map((e) => e * e))), NOISE, 0.05);
  assert.deepEqual(measure(7), measure(7));
  assert.notDeepEqual(measure(7), measure(8));
});

test("bias², variance and noise add up to the error: identity on any list, exact values against 4000 drawn days", () => {
  const { bias, variance, error } = split([3, 5, 10], 4);
  close(bias ** 2 + variance, error, 1e-12);
  const days = Array.from({ length: 4000 }, (_, i) => measure(i + 1)), fresh = days.map((_, i) => measure(i + 10001));
  for (const m of KNOB) {
    const answers = days.map((day) => learn(day, m)), at = (h: number) => Math.floor((h * m) / COUNT), exact = pieces(TRUTH, m, NOISE);
    const parts = HOURS.map((_, h) => split(answers.map((a) => a[at(h)]), TRUTH[h]));
    close(mean(parts.map((p) => p.bias ** 2)), exact.bias2, 0.05, `bias² ${m}`);
    close(mean(parts.map((p) => p.variance)), exact.variance, 0.12, `variance ${m}`);
    const off = (judged: number[][]) => mean(judged.map((day, i) => mean(day.map((y, h) => (y - answers[i][at(h)]) ** 2))));
    close(off(fresh), exact.error, 0.2, `error ${m}`);
    close(off(days), exact.training, 0.2, `training ${m}`);
  }
});

test("the best notch is in the middle", () => {
  const errors = KNOB.map((m) => pieces(TRUTH, m, NOISE).error);
  assert.equal(KNOB[errors.indexOf(Math.min(...errors))], 12);
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/bias-e-varianza/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const two = (value: number) => value.toFixed(2);
const at = (m: number) => pieces(TRUTH, m, NOISE);

test("in the texts: the day and the twenty answers", () => {
  assert.deepEqual([truthAt(3), truthAt(15)].map((t) => Math.round(1e9 * t) / 1e9), [8, 20]);
  const [few, many, six, four, eight] = [2, 48, 6, 4, 8].map((m) => split(twenty(15, m), 20));
  assert.equal(few.center.toFixed(0), "17");
  said([`| 2 | ${two(few.bias)} | ${two(few.variance)} |`, `| 48 | ${two(many.bias)} | ${two(many.variance)} |`], [`| 2 | ${two(few.bias)} | ${two(few.variance)} |`, `| 48 | ${two(many.bias)} | ${two(many.variance)} |`]);
  const sum = `${two(few.bias ** 2)} + ${two(few.variance)} = ${two(few.error)}`, best = `${two(six.bias ** 2)} + ${two(six.variance)} = ${two(six.error)}`;
  said([sum, best], [sum, best]);
  // Only six intervals do it, and on both sides it is the bias that is too much.
  assert.deepEqual(KNOB.filter((m) => split(twenty(15, m), 20).error < 0.6), [6]);
  assert.ok(Math.abs(four.bias) > Math.abs(six.bias) && Math.abs(eight.bias) > Math.abs(six.bias));
});

test("in the texts: the pieces as the knob turns, and with more measures", () => {
  assert.equal(at(1).bias2.toFixed(3), "18.000");
  assert.deepEqual([two(at(1).variance), two(at(12).error), at(48).variance, at(48).error, two(at(12).bias2), at(12).variance, at(24).variance], ["0.08", "5.38", 4, 8, "0.38", 1, 2]);
  assert.ok(Math.abs(at(48).training) < 1e-9);
  const ends = `${two(at(1).training)} e ${two(at(1).error)}`;
  said(["da 18 a 0", "da 0.08 a 4", "a 12 intervalli, dove l'errore è 5.38", ends], ["from 18 to 0", "from 0.08 to 4", "at 12 intervals, where the error is 5.38", ends.replace(" e ", " and ")]);
  assert.deepEqual(REPEATS.map((each) => [COUNT * each, bestNotch(each)]), [[48, 12], [96, 12], [240, 24], [480, 24]]);
  const { bias2, variance, error } = withRepeats(24, 5);
  said([`da 2 a ${Number(variance.toFixed(2))}, e il bias al quadrato è solo ${two(bias2)}. L'errore è ${two(error)}`], [`from 2 to ${Number(variance.toFixed(2))}, and the bias squared is only ${two(bias2)}. The error is ${two(error)}`]);
});

test("in the texts: costs and limits", () => {
  const { error, noise } = at(12), six = learn(TRUTH, 6), off = TRUTH.map((t, i) => (six[Math.floor(i / 8)] - t) ** 2), worst = Math.max(...off);
  assert.equal(HOURS[off.indexOf(worst)], 8.25);
  // The variance of twenty answers, over 400 groups of twenty days: how far it usually is from the true one.
  const found = Array.from({ length: 400 }, (_, g) => split(Array.from({ length: DAYS }, (_, i) => learn(measure(g * DAYS + i + 1), 12)[7]), 20).variance);
  close(Math.sqrt(split(found, mean(found)).variance) / at(12).variance, 1 / 3, 0.04);
  const [days, notches, questions] = [DAYS, KNOB.length, COUNT];
  said(
    [`${days} × ${notches} = ${days * notches}`, `sono ${questions} × 2 = ${2 * questions}. A tenere tutte le risposte sarebbero ${questions} × ${days} = ${questions * days}`, `l'errore è ${two(error)} e il rumore ${noise}, quindi al massimo ${two(error - noise)}`, `con 6 intervalli il bias al quadrato è ${two(at(6).bias2)} in media, ma ${two(worst)} alle 8 e un quarto`, `${two(error)} diventa ${Math.sqrt(error).toFixed(1)}`],
    [`${days} × ${notches} = ${days * notches}`, `that is ${questions} × 2 = ${2 * questions}. Keeping all the answers would take ${questions} × ${days} = ${questions * days}`, `the error is ${two(error)} and the noise ${noise}, so ${two(error - noise)} at most`, `with 6 intervals the bias squared is ${two(at(6).bias2)} on average, but ${two(worst)} at a quarter past eight`, `${two(error)} becomes ${Math.sqrt(error).toFixed(1)}`],
  );
});

test("the code's own example: mean 18, truth 20", () => {
  assert.deepEqual(split(answers, truth), { center: 18, bias: -2, variance: 2, error: 6 });
  assert.equal(split(answers, 18).bias, 0);
  assert.equal(answers.filter((a) => Math.abs(a - 18) === 2).length, 2);
});
