// tests/unit/lesson-gradiente.test.ts
// The lesson "La discesa del gradiente": its slopes against measured ones and against a hand-made formula, its data
// against the previous lesson's, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { many, shuffled } from "../../src/contents/learn/lessons/discesa-del-gradiente/days.ts";
import { alone, BOTTOM, BOTTOM_SCALED, curves, degrees, descend, downhill, errorOf, inBatches, inDegrees, measured, residuals, slopes, step, x, y, type Line } from "../../src/contents/learn/lessons/discesa-del-gradiente/model.ts";
import { seen } from "../../src/contents/learn/lessons/regressione-lineare/days.ts";
import * as before from "../../src/contents/learn/lessons/regressione-lineare/model.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/discesa-del-gradiente");
const near = (value: number, expected: number, within = 1e-9) => assert.ok(Math.abs(value - expected) < within, `${value} is not ${expected}`);
const raw = (rate: number, steps = 1000) => [...descend(degrees, y, 0, 0, rate, steps)];
const scaled = (rate: number, steps = 60) => [...descend(x, y, 0, 0, rate, steps)];
const rawError = (line: Line) => errorOf(degrees, y, line), scaledError = (line: Line) => errorOf(x, y, line);

test("the same days and the same bottom as the lesson before", () => {
  assert.deepEqual([degrees, y], [before.x, before.y]);
  const least = before.fitted(before.x, before.y), other = before.fitted(x, y);
  near(least.a, BOTTOM.a); near(least.b, BOTTOM.b);
  near(other.a, BOTTOM_SCALED.a); near(other.b, BOTTOM_SCALED.b);
  assert.deepEqual(inDegrees(BOTTOM_SCALED), BOTTOM);
  assert.deepEqual(many.y, seen.y);
  many.x.forEach((v, i) => near(v * 10 + 10, seen.x[i]));
  // The same line on the two scales makes the same error.
  for (const line of [{ a: 3, b: -2 }, { a: 12, b: 30 }]) near(rawError(inDegrees(line)), scaledError(line));
});

test("the slopes are the ones measured, in both directions", () => {
  for (const xs of [degrees, x]) for (const [a, b] of [[0, 0], [1.3, 4], [-2, 25], [8, 18]]) {
    const { slopeA, slopeB } = slopes(xs, y, a, b), h = 1e-5;
    // (From both sides: for squares it is exact, but for the last bits.)
    near(slopeA, (errorOf(xs, y, { a: a + h, b }) - errorOf(xs, y, { a: a - h, b })) / (2 * h), 1e-3);
    near(slopeB, (errorOf(xs, y, { a, b: b + h }) - errorOf(xs, y, { a, b: b - h })) / (2 * h), 1e-3);
  }
  for (const { error, slope } of Object.values(curves)) for (const w of [0, 1.5, 4, 6.2, 9]) near(slope(w), (error(w + 1e-5) - error(w - 1e-5)) / 2e-5, 1e-3);
});

test("one parameter: a parabola, with the distance multiplied at each step", () => {
  const { error, slope } = alone(0.8);
  for (const b of [0, 5, 12, 13]) {
    near(error(b), 33.2 + 6 * (b - 10) ** 2);
    near(slope(b), 12 * (b - 10));
  }
  for (const rate of [0.01, 0.05, 0.15, 0.2]) [...downhill(0, slope, rate, 20)].forEach(({ value }, i) => near(value, 10 - 10 * (1 - 12 * rate) ** i, 1e-6));
  const fog = alone(0.5);
  near(fog.slope(13), 0); near(fog.error(13), 80);
});

// ---- The numbers in the texts ----

const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'");
/** Phrases in both texts, {n} for the numbers: with a comma in Italian. */
function said(it: string, en: string, ...values: [value: number, digits: number][]) {
  for (const [locale, phrase] of [["it", it], ["en", en]] as const) {
    let i = 0;
    const whole = phrase.replace(/\{n\}/g, () => {
      const [value, digits] = values[i++], written = String(Number(value.toFixed(digits))).replace("-", "−");
      return locale === "it" ? written.replace(".", ",") : written;
    });
    assert.equal(i, values.length);
    assert.ok(textOf(locale).includes(whole), `${locale}.mdx does not say "${whole}"`);
  }
}

test("the texts: the slope, measured and exact", () => {
  const { error, slope } = alone(0.8);
  said("Con `b` = 5 l'errore è {n}. Con `b` = 6 è {n}.", "With `b` = 5 the error is {n}. With `b` = 6 it is {n}.", [error(5), 2], [error(6), 2]);
  said("le misure sono {n}, {n}, {n}, {n}: si avvicinano a {n}", "the measurements are {n}, {n}, {n}, {n}: they get closer and closer to {n}", ...[1, 0.1, 0.01, 0.001].map((h): [number, number] => [measured(error, 5, h), 4]), [slope(5), 6]);
  const rest = residuals(degrees, y, { a: 0.8, b: 5 });
  said("i residui sono {n}, {n}, {n}, {n}, {n} e {n}. La somma è {n}", "the residuals are {n}, {n}, {n}, {n}, {n} and {n}. The sum is {n}", ...rest.map((r): [number, number] => [r, 6]), [rest.reduce((sum, r) => sum + r, 0), 6]);
  said("Con `b` = 12 l'errore è {n}. Con `b` = 12,1 è {n}.", "With `b` = 12 the error is {n}. With `b` = 12.1 it is {n}.", [error(12), 6], [error(12.1), 6]);
  near(measured(error, 12, 0.1), 24.6); near(slope(12), 24);
  // The derivation: measured = −2 × sum + 6h.
  for (const h of [1, 0.1]) near(measured(error, 5, h), -60 + 6 * h);
});

test("the texts: the steps and the rates", () => {
  const { error, slope } = alone(0.8), run = (rate: number) => [...downhill(0, slope, rate, 20)].map(({ value }) => value);
  const eight = run(0.05);
  assert.deepEqual([slope(0), slope(6)].map((v) => Number(v.toFixed(6))), [-120, -48]);
  said("= {n}. Poi {n} e {n}. Dopo otto passi `b` è {n} e l'errore è {n}", "= {n}. Then {n} and {n}. After eight steps `b` is {n} and the error is {n}", [eight[2], 6], [eight[3], 6], [eight[4], 6], [eight[8], 3], [error(eight[8]), 2]);
  near(step(13, slope(13), 0.05), 11.2); near(slope(13), 36);
  const rows: [number, number][] = [[0.01, 3], [0.05, 3], [0.15, 3], [0.2, 3]];
  for (const [rate, digits] of rows) said("| {n} | {n}; {n}; {n} |", "| {n} | {n}; {n}; {n} |", [rate, 2], ...run(rate).slice(1, 4).map((v): [number, number] => [v, digits]));
  said("dopo venti passi è a {n}", "after twenty steps it is at {n}", [run(0.01)[20], 3]);
  const fast = (rate: number) => run(rate).findIndex((b) => error(b) < 33.3), rates = Array.from({ length: 40 }, (_, i) => (i + 1) * 5 / 1000);
  assert.deepEqual(rates.filter((rate) => fast(rate) >= 0 && fast(rate) <= 3), [0.065, 0.07, 0.075, 0.08, 0.085, 0.09, 0.095, 0.1]);
  assert.equal(fast(0.08), 2);
  assert.deepEqual(rates.filter((rate) => error(run(rate)[1]) > error(0)), [0.17, 0.175, 0.18, 0.185, 0.19, 0.195, 0.2]);
});

test("the texts: two parameters, in degrees and on the common scale", () => {
  const start = slopes(degrees, y, 0, 0), first = slopes(x, y, 0, 0);
  said("L'errore è {n}, e le due pendenze sono {n} per `a` e {n} per `b`", "The error is {n}, and the two slopes are {n} for `a` and {n} for `b`", [rawError({ a: 0, b: 0 }), 2], [start.slopeA, 6], [start.slopeB, 6]);
  said("dopo 1000 passi l'errore è {n}, non ancora", "after 1000 steps the error is {n}, not yet", [rawError(raw(0.0005)[1000]), 2]);
  const rates = Array.from({ length: 19 }, (_, i) => Number((0.0001 + i * 0.00005).toFixed(5)));
  assert.deepEqual(rates.filter((rate) => rawError(raw(rate)[1000]) < 34), [0.00055, 0.0006, 0.00065, 0.0007, 0.00075, 0.0008, 0.00085]);
  assert.ok(rawError(raw(0.0009)[1000]) > 1e6);
  // At 0.0008 it jumps from side to side of the valley's floor.
  const sides = raw(0.0008, 8).map(({ a, b }) => Math.sign(slopes(degrees, y, a, b).slopeA));
  assert.ok(sides.every((side, i) => !i || side === -sides[i - 1]));
  // The two curvatures of the valley.
  const p = 2 * 1120, q = 2 * 60, r = 2 * 6, root = Math.sqrt((p - r) ** 2 / 4 + q * q);
  assert.equal(Math.round(((p + r) / 2 + root) / ((p + r) / 2 - root)), 404);
  x.forEach((v, i) => said("| {n} | {n} |", "| {n} | {n} |", [degrees[i], 0], [v, 6]));
  const quick = scaled(0.05), arrives = (lines: Line[], error: (line: Line) => number) => lines.findIndex((line) => error(line) < 33.3);
  said("è sotto 33,3 dopo {n} passi. In gradi, con 0,0007, ne servono {n}.", "is below 33.3 after {n} steps. In degrees, with 0.0007, it takes {n}.", [arrives(quick, scaledError), 0], [arrives(raw(0.0007, 2000), rawError), 0]);
  said("`∂S/∂a` = {n} e `∂S/∂b` = {n}", "`∂S/∂a` = {n} and `∂S/∂b` = {n}", [first.slopeA, 6], [first.slopeB, 6]);
  said("= {n}. L'errore scende da {n} a {n}.", "= {n}. The error goes down from {n} to {n}.", [quick[1].b, 6], [scaledError(quick[0]), 2], [scaledError(quick[1]), 2]);
  near(quick[1].a, 4.16);
  said("| Discesa in gradi, tasso 0,0007 | 1000 passi | {n} |", "| Descent in degrees, rate 0.0007 | 1000 steps | {n} |", [rawError(raw(0.0007)[1000]), 2]);
  assert.equal(scaledError(quick[10]).toFixed(2), "33.20");
  assert.equal(Math.sqrt(520 / 6).toFixed(2), "9.31");
  // The code's exercise: not there with 12 steps at 0.02, there with either change.
  assert.deepEqual([scaled(0.02)[12], scaled(0.02)[40], scaled(0.05)[12]].map((line) => scaledError(line) < 33.21), [false, true, true]);
});

test("the texts: bottoms, plateau, batches and stopping", () => {
  const end = (curve: keyof typeof curves, w: number) => [...downhill(w, curves[curve].slope, 0.02, 40)][40].value;
  for (let w = 0; w <= 9.5; w += 0.5) near(end("two", w), w < 4 ? 1 : w > 4 ? 8 : 4, 0.01);
  said("`w` = 8, con errore {n}. Da sinistra di 4 si finisce a `w` = 1, dove l'errore è {n}.", "`w` = 8, with error {n}. From the left of 4 you end up at `w` = 1, where the error is {n}.", [curves.two.error(8), 2], [curves.two.error(1), 2]);
  near(curves.flat.slope(0), -1, 0.01);
  said("dopo 40 passi si è a {n}", "after 40 steps you are at {n}", [end("flat", 0), 3]);
  near(end("flat", 4), 7, 0.001);

  const mean = (line: Line) => errorOf(many.x, many.y, line) / 134, run = (size: number) => [...inBatches(many.x, many.y, shuffled, size, 0.1, 3)];
  assert.deepEqual([...shuffled(0)].sort((p, q) => p - q), many.x.map((_, i) => i));
  const least = before.fitted(many.x, many.y);
  said("il fondo è a {n}", "the bottom is at {n}", [mean(least), 2]);
  for (const [size, it, en] of [[1, "1", "1"], [10, "10", "10"], [134, "tutti, 134", "all, 134"]] as const) {
    const lines = run(size), epoch = lines.findIndex(({ read }) => read === 134);
    said(`| ${it} | {n} | {n} |`, `| ${en} | {n} | {n} |`, [epoch, 0], [mean(lines[epoch]), 2]);
  }
  const third = (size: number): [number, number][] => {
    const errors = run(size).filter(({ read }) => read > 268).map(mean);
    return [[Math.min(...errors), 2], [Math.max(...errors), 2]];
  };
  said("da {n} a {n}. Con dieci va da {n} a {n}.", "from {n} to {n}. With ten it ranges from {n} to {n}.", ...third(1), ...third(10));

  const stop = (rate: number, least: number) => {
    const errors = scaled(rate).map(scaledError), at = errors.findIndex((error, i) => i > 0 && errors[i - 1] - error < least);
    return { at, error: errors[at] };
  };
  assert.deepEqual([stop(0.05, 0.001).at, stop(0.05, 0.001).error.toFixed(2)], [10, "33.20"]);
  said("ci si ferma al passo {n}, con errore {n}", "you stop at step {n}, with error {n}", [stop(0.01, 10).at, 0], [stop(0.01, 10).error, 2]);
  assert.deepEqual(scaled(0.17).slice(0, 5).map((line) => Math.round(scaledError(line))), [2310, 2332, 2423, 2561, 2734]);
  said("i primi errori sono {n}, {n}, {n}", "the first errors are {n}, {n}, {n}", ...scaled(0.05).slice(0, 3).map((line): [number, number] => [scaledError(line), 2]));
});

test("the texts: costs and limits", () => {
  const days = degrees.length, arrives = (lines: Line[], error: (line: Line) => number) => lines.findIndex((line) => error(line) < 33.3);
  const read = [arrives(scaled(0.05), scaledError), arrives(raw(0.0007, 2000), rawError)].flatMap((steps): [number, number][] => [[steps, 0], [days, 0], [steps * days, 0]]);
  said("sotto 33,3: {n} × {n} = {n} giorni letti con la scala comune, {n} × {n} = {n} in gradi", "below 33.3: {n} × {n} = {n} days read on the common scale, {n} × {n} = {n} in degrees", ...read);
  const kept = { ...[...descend(x, y, 0, 0, 0.05, 1)][1], ...slopes(x, y, 0, 0) };
  said("O(parametri), {n} numeri per la retta", "O(parameters), {n} numbers for the line", [Object.keys(kept).length, 0]);
  const good = Array.from({ length: 19 }, (_, i) => 0.0001 + i * 0.00005).filter((rate) => rawError(raw(rate)[1000]) < 34);
  said("in gradi andava da {n} a {n}", "in degrees it went from {n} to {n}", [good[0], 5], [good.at(-1)!, 5]);
});

test("the Python example holds the same six days", () => {
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1];
    const list = (name: string) => JSON.parse(new RegExp(`^${name} = (\\[.*\\])$`, "m").exec(python)![1]);
    assert.deepEqual([list("x").flat(), list("y")], [degrees, y]);
  }
});
