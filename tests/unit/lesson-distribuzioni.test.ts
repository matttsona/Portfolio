// The lesson "Distribuzioni, media e varianza": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { bellAt, bellShare, deviation, mean, median, values } from "../../src/contents/learn/lessons/distribuzioni/model.ts";
import { bins, FACTS, FARES, FLIPPERS, MANY, means, sides, SIZES, THROWS, within } from "../../src/contents/learn/lessons/distribuzioni/samples.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);

test("mean, median, deviation", () => {
  assert.deepEqual([mean(values), median(values), Number((deviation(values) ** 2).toFixed(9))], [5, 4, 5.6]);
  assert.equal(median([3, 1, 2, 10]), 2.5);
  assert.deepEqual([mean([0, 0, 10, 10]), deviation([0, 0, 10, 10])], [5, 5]);
  // The answers of an accuracy of 90%: 1 nine times, 0 once.
  close(deviation([1, 1, 1, 1, 1, 1, 1, 1, 1, 0]), 0.3, 1e-9);
  // The median makes the distances small, the mean their squares.
  const off = (at: number, power: number) => FARES.reduce((sum, x) => sum + Math.abs(x - at) ** power, 0);
  for (const other of [10, 20, 33.3, 50]) assert.ok(off(FACTS.fares.middle, 1) < off(other, 1));
  for (const other of [14.45, 30, 36, 50]) assert.ok(off(FACTS.fares.center, 2) < off(other, 2));
});

test("the bell: its area, and the three shares everybody knows", () => {
  close(Array.from({ length: 2000 }, (_, i) => bellAt(-10 + i / 100, 0, 1) / 100).reduce((a, b) => a + b, 0), 1, 1e-6);
  assert.deepEqual([1, 2, 3].map((k) => (100 * bellShare(k)).toFixed(1)), ["68.3", "95.4", "99.7"]);
});

test("the columns hold every value once", () => {
  for (const [values, from, to, widths] of [[FARES, 0, 520, [2, 5, 10, 40, 130]], [FLIPPERS, 170, 212, [0.5, 1, 3, 7, 21]], [THROWS, 0.5, 6.5, [1]]] as const) {
    for (const wide of widths) assert.equal(bins(values, from, to, wide).reduce((sum, { count }) => sum + count, 0), values.length, String(wide));
  }
});

test("the means of the samples follow the rule, and come nearer to the bell", () => {
  const { center, spread } = FACTS.fares;
  const shares = SIZES.map((size) => {
    const all = means(size), rule = spread / Math.sqrt(size);
    assert.equal(all.length, MANY);
    close(mean(all), center, 4 * (rule / Math.sqrt(MANY)), String(size));
    close(deviation(all) / rule, 1, 0.06, String(size));
    return all.filter((x) => Math.abs(x - center) <= rule).length / MANY;
  });
  for (let i = 1; i < shares.length; i++) assert.ok(shares[i] < shares[i - 1]);
  close(shares.at(-1)!, bellShare(1), 0.02);
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/distribuzioni/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const two = (value: number) => value.toFixed(2);

test("in the texts: the tickets", () => {
  const { center, middle, spread } = FACTS.fares, without = FARES.filter((fare) => fare < 500);
  assert.equal(FARES.length, 1308);
  assert.equal(FARES.length - without.length, 4);
  assert.ok(FARES.filter((fare) => fare < center).length / FARES.length > 0.75);
  said([`qui ${two(center)} sterline`, `qui ${two(middle)}`, `da ${two(center)} a ${two(mean(without))}, la mediana resta ${two(median(without))}`, `è ${two(spread)} sterline, più grande della media`, `ma il ${(100 * within("fares", 1)).toFixed(1)}%`],
    [`here ${two(center)} pounds`, `here ${two(middle)}`, `from ${two(center)} to ${two(mean(without))}, the median stays ${two(median(without))}`, `is ${two(spread)} pounds, larger than the mean`, `but ${(100 * within("fares", 1)).toFixed(1)}%`]);
  const whole = Array.from({ length: 96 }, (_, i) => i + 5);
  assert.deepEqual(whole.filter((at) => Math.abs(sides(at).below - sides(at).above) < 40), [14, 15]);
  assert.deepEqual(whole.filter((at) => Math.abs(sides(at).pullBelow - sides(at).pullAbove) < 1000), [33, 34]);
  assert.deepEqual([sides(33).below, sides(33).above, Math.floor(Math.max(...FARES))], [1001, 304, 512]);
  said(["1001 passeggeri vicini, sopra solo 304", "arrivano a 512 sterline"], ["1001 passengers close by, above only 304", "they reach 512 pounds"]);
});

test("in the texts: costs and limits", () => {
  const n = FARES.length, halvings = Math.floor(Math.log2(n));
  // Mean and deviation in one pass with three numbers: how many, the mean, the squares so far.
  let [many, center, squares] = [0, 0, 0];
  for (const fare of FARES) {
    const off = fare - center;
    center += off / ++many;
    squares += off * (fare - center);
  }
  close(center, FACTS.fares.center, 1e-9);
  close(Math.sqrt(squares / many), FACTS.fares.spread, 1e-9);
  // Three out of four within two deviations, whatever the shape (Chebyshev), on lists drawn to be as odd as they can.
  assert.ok(within("fares", 2) >= 0.75 && within("flippers", 2) >= 0.75);
  for (let i = 1; i <= 200; i++) {
    const odd = Array.from({ length: 2 + (i % 9) }, (_, j) => ((i * 7919 + j * j * 104729) % 13) ** (1 + (i % 4))), [at, wide] = [mean(odd), deviation(odd)];
    assert.ok(odd.filter((value) => Math.abs(value - at) <= 2 * wide + 1e-9).length >= 0.75 * odd.length);
  }
  assert.equal(median([2, 4, 4, 6, 900]), 4);
  const drop = FACTS.fares.center - mean(FARES.filter((fare) => fare < 500));
  assert.ok(drop > 1.4 && drop < 1.5);
  const share = (100 * within("fares", 1)).toFixed(1);
  said(
    [`qui ${n} somme`, `circa ${n} × ${halvings} = ${n * halvings} confronti`, `qui ${n} × 8 byte, circa ${Math.round((n * 8) / 1000)} kB`, `entro una deviazione standard cade il ${share}% dei prezzi`],
    [`here ${n} additions`, `about ${n} × ${halvings} = ${n * halvings} comparisons`, `here ${n} × 8 bytes, about ${Math.round((n * 8) / 1000)} kB`, `within one standard deviation there are ${share}% of the prices`],
  );
});

test("in the texts: the flippers and the groups", () => {
  const { center, spread } = FACTS.flippers;
  assert.equal(FLIPPERS.length, 151);
  assert.deepEqual([center.toFixed(0), spread.toFixed(1)], ["190", "6.5"]);
  assert.ok(within("flippers", 1.5) < 0.95);
  const share = (100 * within("flippers", 2)).toFixed(1), low = (center - 2 * spread).toFixed(1), high = String(Number((center + 2 * spread).toFixed(1)));
  said([`da ${low} a ${high} millimetri c'è il ${share}%`], [`from ${low} to ${high} millimetres there are ${share}%`]);
  const error = (size: number) => two(FACTS.fares.spread / Math.sqrt(size));
  said([`51.74 / 4 = ${error(16)}, con 64 fa ${error(64)}, con 256 fa ${error(256)}`], [`51.74 / 4 = ${error(16)}, with 64 it is ${error(64)}, with 256 it is ${error(256)}`]);
});
