// The lesson "Derivate e gradienti": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { HERE, LANDS, level, percent, PER_METRE, temperature, towards, warming, type Land } from "../../src/contents/learn/lessons/derivate-e-gradienti/ground.ts";
import { altitude, gradient, measure, slopeAt } from "../../src/contents/learn/lessons/derivate-e-gradienti/model.ts";

const close = (value: number, wanted: number, within: number, what = "") => assert.ok(Math.abs(value - wanted) <= within, `${what} ${value} is not ${wanted} ± ${within}`);
const EXACT: Record<Land, (x: number, y: number) => [number, number]> = { peak: (x, y) => [-20 * x, -60 * y], bowl: (x, y) => [20 * x, 60 * y], saddle: (x, y) => [20 * x, -60 * y] };

test("the exact slope of the trail is the one the measures come near to", () => {
  for (let x = 0; x <= 5; x += 0.25) {
    const last = [...measure(x)].at(-1)!;
    close(last.slope, slopeAt(x), 0.1, `km ${x}`);
    close((altitude(x + 1e-5) - altitude(x - 1e-5)) / 2e-5, slopeAt(x), 1e-3, `km ${x}`);
  }
});

test("the gradient of the three lands, and the points of a contour line at its height", () => {
  for (const land of Object.keys(LANDS) as Land[]) {
    for (const [x, y] of [[2, 1], [-3, 2], [0, 0], [0.5, -1.5]]) {
      const { east, north } = gradient(LANDS[land], x, y), [e, n] = EXACT[land](x, y);
      close(east, e, 0.001, land);
      close(north, n, 0.001, land);
    }
    for (const height of [900, 1100, 1300, 1500]) for (const [x, y] of level(land, height).flat()) close(LANDS[land](x, y), height, 1e-6, land);
  }
});

test("the gradient is the steepest climb, and flat is at a right angle to it", () => {
  const slopes = gradient(LANDS.peak, ...HERE), all = Array.from({ length: 24 }, (_, i) => towards(slopes, 15 * i));
  assert.equal(15 * all.indexOf(Math.max(...all)), 225);
  assert.deepEqual(all.map((slope, i) => (Math.abs(slope) < 1e-3 ? 15 * i : null)).filter((angle) => angle !== null), [135, 315]);
  close(percent(Math.max(...all)), 8.5, 0.05);
});

test("the chain rule gives the slope of the temperature", () => {
  for (let x = 0; x <= 6; x += 0.5) close((temperature(x + 1e-5) - temperature(x - 1e-5)) / 2e-5, warming(x), 1e-5, `km ${x}`);
  const along = Array.from({ length: 61 }, (_, i) => warming(i / 10));
  assert.equal(along.indexOf(Math.max(...along)), 30);
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/derivate-e-gradienti/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point. */
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map((phrase) => phrase.replace(/(\d)\.(\d)/g, "$1,$2"))], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("in the texts: the trail", () => {
  assert.deepEqual([altitude(0), altitude(6), altitude(4), slopeAt(2), slopeAt(4), slopeAt(1), slopeAt(3)], [1000, 1360, 1160, 0, 0, 90, -30]);
  assert.equal(altitude(2) - altitude(1), 40);
  const measured = [...measure(1)].map(({ slope }) => String(Number(slope.toFixed(slope > 89.5 ? 2 : 1))));
  assert.deepEqual(measured, ["40", "62.5", "84.1", "89.4", "89.94"]);
  said(["sono 40, 62.5, 84.1, 89.4 e 89.94 metri per chilometro", "si sale di 40 metri", "30 - 180 + 240 = 90"], ["are 40, 62.5, 84.1, 89.4 and 89.94 metres per kilometre", "you climb 40 metres", "30 - 180 + 240 = 90"]);
  close(5.01 ** 2, 25.1001, 1e-9);
  assert.equal(6 * 2 + 2, 14);
});

test("in the texts: costs and limits", () => {
  const { slope } = [...measure(1)].at(-1)!, tiny = 1e-15, many = 1e6;
  // The two heights are the same number for the computer, and the slope is lost.
  assert.equal((altitude(1 + tiny) - altitude(1)) / tiny, 0);
  assert.equal(slopeAt(2), 0);
  assert.ok(0.5 ** 20 < 1e-6);
  // With east in metres the arrow has another direction, on the same ground.
  const [east, north] = EXACT.peak(2, 1);
  assert.notEqual(east / 1000 / north, east / north);
  const step = tiny.toFixed(15);
  said(
    [`Sulla mappa ne bastano ${2 + 1}, con un milione di parametri ne servono ${many + 1}`, `Per un milione, a 8 byte l'una, sono ${(many * 8) / 1e6} MB`, `la regola dà ${slopeAt(1)}, e la misura con un passo di un metro dà ${slope.toFixed(2)}`, `al km 1 segna ${percent(slopeAt(1))}%`, `con h = ${step} il computer, al km 1, misura 0 invece di 90`],
    [`On the map ${2 + 1} are enough, with a million parameters it takes ${many + 1}`, `For a million, at 8 bytes each, that is ${(many * 8) / 1e6} MB`, `the rule gives ${slopeAt(1)}, and the measure with a step of one metre gives ${slope.toFixed(2)}`, `at km 1 it reads ${percent(slopeAt(1))}%`, `with h = ${step} the computer measures 0 at km 1 instead of 90`],
  );
});

test("in the texts: the mountain and the temperature", () => {
  assert.deepEqual(EXACT.peak(2, 1).map(percent), [-4, -6]);
  said(["la pendenza è -4% verso est e -6% verso nord"], ["the slope is -4% to the east and -6% to the north"]);
  assert.deepEqual([...HERE], [3, 1]);
  close(90 * PER_METRE, -0.585, 1e-9);
  close(warming(3), 0.195, 1e-9);
  said(["90 × (-0.0065) = -0.585 gradi", "danno +0.195 gradi"], ["90 × (-0.0065) = -0.585 degrees", "give +0.195 degrees"]);
});
