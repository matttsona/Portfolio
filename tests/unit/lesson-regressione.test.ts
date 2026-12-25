// tests/unit/lesson-regressione.test.ts
// The lesson "La regressione lineare": its line against the same line found another way, its data against the source's
// own description, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { aside, hot, seen, WET, type Days } from "../../src/contents/learn/lessons/regressione-lineare/days.ts";
import { fit, fitted, judge, mean, predict, rSquared, sumOfSquares, walk, x, y, type Line } from "../../src/contents/learn/lessons/regressione-lineare/model.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/regressione-lineare");
const read = (path: string) => JSON.parse(readFileSync(resolve(folder, path), "utf-8"));
const bikes = read("data/bikes.json") as { days: string[]; six: string[]; temperature: number[]; bikes: number[]; wet: { day: string; temperature: number; bikes: number; rain: number } };
const near = (value: number, expected: number, within = 1e-9) => assert.ok(Math.abs(value - expected) < within, `${value} is not ${expected}`);

/** The same line by halving: for each slope the best intercept, and the slope that leaves the least. No formula. */
function searched(x: number[], y: number[]): Line {
  const least = (low: number, high: number, cost: (v: number) => number) => {
    for (let i = 0; i < 120; i++) {
      const p = low + (high - low) / 3, q = high - (high - low) / 3;
      if (cost(p) < cost(q)) high = q;
      else low = p;
    }
    return (low + high) / 2;
  };
  const intercept = (a: number) => least(-200, 200, (b) => sumOfSquares(x, y, a, b));
  const a = least(-20, 20, (a) => sumOfSquares(x, y, a, intercept(a)));
  return { a, b: intercept(a) };
}

test("least squares find the line that a search without formulas finds", () => {
  for (const [xs, ys] of [[x, y], [seen.x, seen.y], [[1, 2, 3], [4, 5, 9]], [[-5, 0, 8, 20], [30, 22, 9, 1]]]) {
    const line = fitted(xs, ys), other = searched(xs, ys);
    near(line.a, other.a, 1e-4);
    near(line.b, other.b, 1e-3);
    // Every step around it is worse, and the line goes through the point of the means.
    for (const [da, db] of [[0.01, 0], [-0.01, 0], [0, 0.1], [0, -0.1], [0.01, -0.1], [-0.01, 0.1]]) assert.ok(sumOfSquares(xs, ys, line.a + da, line.b + db) > sumOfSquares(xs, ys, line.a, line.b));
    near(predict(mean(xs), line.a, line.b), mean(ys));
  }
});

test("the data: 239 dry days, in three groups that share none, and the six among them", () => {
  assert.deepEqual([bikes.days.length, new Set(bikes.days).size, bikes.temperature.length, bikes.bikes.length], [239, 239, 239, 239]);
  assert.deepEqual([seen.x.length, aside.x.length, hot.x.length], [134, 66, 39]);
  assert.ok(hot.x.every((v) => v >= 25) && [...seen.x, ...aside.x].every((v) => v < 25));
  const pairs = ({ x, y }: Days) => x.map((v, i) => `${v} ${y[i]}`);
  assert.deepEqual([...pairs(seen), ...pairs(aside), ...pairs(hot)].sort(), bikes.temperature.map((v, i) => `${v} ${bikes.bikes[i] / 1000}`).sort());
  bikes.six.forEach((day, i) => {
    const at = bikes.days.indexOf(day);
    assert.deepEqual([x[i], y[i]], [Math.round(bikes.temperature[at]), Math.round(bikes.bikes[at] / 1000)]);
  });
  assert.deepEqual([WET, bikes.wet], [{ x: 21, y: 4 }, { day: "2018-05-17", temperature: 21.1, bikes: 3521, rain: 82.5 }]);
  assert.ok(!bikes.days.includes(bikes.wet.day));
});

// ---- The numbers in the texts ----

/** The text as it is read: plain spaces, plain apostrophes. */
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n").replaceAll("\u00a0", " ").replaceAll("’", "'");
/** The same phrase in both; in Italian the numbers have a comma. */
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const point = (value: number, digits = 2) => value.toFixed(digits).replace("-", "−");
const comma = (value: number, digits = 2) => point(value, digits).replace(".", ",");

test("the texts: the six days, worked out by hand", () => {
  const rows = x.map((v, i) => `| ${String(v).replace("-", "−")} | ${y[i]} |`).join("\n");
  for (const locale of ["it", "en"] as const) assert.ok(textOf(locale).includes(rows));
  const products = x.map((v, i) => (v - 10) * (y[i] - 18)), squares = x.map((v) => (v - 10) ** 2);
  assert.deepEqual([mean(x), mean(y), [...fit(x, y)].at(-1)], [10, 18, { products: 416, squares: 520, a: 0.8, b: 10 }]);
  said([`(${products.join(" + ")}) / (${squares.join(" + ")}) = 416 / 520 = 0,8`], [`(${products.join(" + ")}) / (${squares.join(" + ")}) = 416 / 520 = 0.8`]);
  const best = [...walk(x, y, 0.8, 10)].map(({ square }) => square);
  near(best.at(-2)! + best.at(-1)!, 21.16 + 6.76);
  said([`${best.map((v) => comma(v)).join(" + ")} = 33,2`], [`${best.map((v) => point(v)).join(" + ")} = 33.2`]);
  near(sumOfSquares(x, y, 0.8, 10), 33.2);
  near(predict(18, 0.8, 10), 24.4);
  near(predict(-6, 0.8, 10), 5.2);
  // The line the animation starts from.
  assert.equal(sumOfSquares(x, y, 0.5, 12), 86);
  assert.deepEqual([...walk(x, y, 0.5, 12)].at(-1), { i: 5, guess: 23.5, residual: 7.5, square: 56.25, sum: 86 });
  assert.equal(sumOfSquares(x, y, 0, 18), 366);
  // The two ways to write the sum, with the best intercept for each slope.
  for (const a of [-1, 0, 0.3, 0.8, 2]) {
    const sum = sumOfSquares(x, y, a, 18 - a * 10);
    near(sum, 366 - 2 * a * 416 + a * a * 520);
    near(sum, 520 * (a - 0.8) ** 2 + 33.2);
  }
  near(rSquared(x, y, { a: 0.8, b: 10 }), 0.909, 5e-4);
  // The solution of the first exercise: 10 at 0 degrees, 26 at 20.
  assert.ok(x.every((v, i) => Math.abs(y[i] - predict(v, 0.8, 10)) <= 5));
  assert.deepEqual(fitted([1, 2, 3], [4, 5, 9]), { a: 2.5, b: 1 });
});

test("the texts: the days never seen", () => {
  const line = fitted(seen.x, seen.y), always = { a: 0, b: mean(seen.y) }, mine = judge(aside.x, aside.y, line), base = judge(aside.x, aside.y, always);
  said(
    [`\`a\` = ${comma(line.a)} e \`b\` = ${comma(line.b)}`, `qui ${comma(always.b)} mila bici`, `| La retta | ${comma(mine.mae)} | ${comma(mine.rmse)} |`, `la media | ${comma(base.mae)} | ${comma(base.rmse)} |`, `il MAE è ${comma(judge(seen.x, seen.y, line).mae)}:`, `è ${comma(rSquared(aside.x, aside.y, line), 3)};`],
    [`\`a\` = ${point(line.a)} and \`b\` = ${point(line.b)}`, `here ${point(always.b)} thousand bikes`, `| The line | ${point(mine.mae)} | ${point(mine.rmse)} |`, `the mean | ${point(base.mae)} | ${point(base.rmse)} |`, `the MAE is ${point(judge(seen.x, seen.y, line).mae)}:`, `it is ${point(rSquared(aside.x, aside.y, line), 3)};`],
  );
  const worst = Math.max(...aside.x.map((v, i) => Math.abs(aside.y[i] - predict(v, line.a, line.b))));
  assert.ok(worst > 8.7 && worst < 9);
  // The other ways to keep days aside.
  const cool = bikes.temperature.map((x, i) => ({ x, y: bikes.bikes[i] / 1000, month: Number(bikes.days[i].slice(5, 7)) })).filter(({ x }) => x < 25);
  const split = (isAside: (day: (typeof cool)[number], i: number) => boolean) => {
    const [learn, judged] = [false, true].map((wanted) => cool.filter((day, i) => isAside(day, i) === wanted)).map((days) => ({ x: days.map(({ x }) => x), y: days.map(({ y }) => y) }));
    const line = fitted(learn.x, learn.y);
    return { mae: judge(judged.x, judged.y, line).mae, bias: mean(judged.x.map((v, i) => judged.y[i] - predict(v, line.a, line.b))) };
  };
  const [first, second, third] = [0, 1, 2].map((start) => split((_, i) => i % 3 === start).mae);
  said([`di ${comma(first)}, ${comma(second)} e ${comma(third)}`], [`of ${point(first)}, ${point(second)} and ${point(third)}`]);
  const autumn = split(({ month }) => month >= 9 && month <= 11);
  assert.deepEqual([point(autumn.mae), Math.round(autumn.bias)], ["4.00", 3]);
});

test("the texts: where the line misleads", () => {
  const line = fitted(seen.x, seen.y), always = { a: 0, b: mean(seen.y) };
  assert.deepEqual([Math.min(...seen.x), Math.max(...seen.x)], [-10.8, 24.8]);
  assert.ok(predict(-9, line.a, line.b) > 0 && predict(-10, line.a, line.b) < 0);
  assert.equal(point(predict(-20, line.a, line.b), 1), "−10.1");
  const all = [...seen.x, ...aside.x, ...hot.x].map((x, i) => ({ x, y: [...seen.y, ...aside.y, ...hot.y][i] }));
  const around = (t: number) => all.filter(({ x }) => Math.abs(x - t) <= 1).map(({ y }) => y);
  assert.equal(Math.round(mean(around(-10))), 4);
  assert.equal(around(-20).length, 0);
  assert.deepEqual([around(33).length, point(mean(around(33)), 1), point(predict(33, line.a, line.b), 1)], [4, "21.3", "40.8"]);
  assert.ok(hot.x.every((v, i) => predict(v, line.a, line.b) > hot.y[i]));
  said([`è ${comma(judge(hot.x, hot.y, line).mae)}, peggio di chi risponde sempre la media, ${comma(judge(hot.x, hot.y, always).mae)}`], [`is ${point(judge(hot.x, hot.y, line).mae)}, worse than always answering the mean, ${point(judge(hot.x, hot.y, always).mae)}`]);
  // The seventh day.
  const seventh = (px: number, py: number) => fitted([...x, px], [...y, py]).a;
  assert.equal(point(seventh(WET.x, WET.y)), "0.46");
  assert.ok(seventh(25, 0) < 0.3 && seventh(-10, 40) < 0.3 && Math.abs(seventh(10, 0) - 0.8) < 1e-9);
  // The other way round.
  assert.equal(point(fitted(seen.y, seen.x).a, 1), "0.9");
  near(rSquared(seen.y, seen.x, fitted(seen.y, seen.x)), rSquared(seen.x, seen.y, line));
});

test("the texts: costs and limits", () => {
  const code = readFileSync(resolve(folder, "model.ts"), "utf-8").split("#region fit")[1], loop = code.slice(code.indexOf("for ("), code.indexOf("yield"));
  const days = [...fit(seen.x, seen.y)].filter((step) => !("a" in step)).length, times = loop.split(" * ").length - 1;
  assert.deepEqual([days, times], [134, 2]);
  said([`Con ${days} giorni sono ${days} prodotti e ${days} quadrati, ${times * days} moltiplicazioni`], [`With ${days} days that is ${days} products and ${days} squares, ${times * days} multiplications`]);
  const { a, b } = fitted(seen.x, seen.y), hotter = predict(33, a, b), real = mean(hot.x.flatMap((v, i) => (Math.abs(v - 33) <= 1 ? hot.y[i] : [])));
  near(a, 1, 0.05);
  assert.ok(predict(-10, a, b) < 0 && hotter / real > 1.85 && hotter / real < 2);
  said(["circa mille bici in più", "a −10 gradi prevede già meno di zero bici", `A 33 gradi promette ${comma(hotter, 1)} mila bici, quasi il doppio`], ["about a thousand bikes more", "at −10 degrees it already predicts fewer than zero bikes", `At 33 degrees it promises ${point(hotter, 1)} thousand bikes, almost twice`]);
});

test("the four sets of Anscombe: the same line, means and error to two digits", () => {
  const { sets } = read("data/anscombe.json") as { sets: Days[] };
  assert.equal(sets.length, 4);
  for (const { x, y } of sets) {
    const line = fitted(x, y);
    assert.deepEqual([x.length, y.length, mean(x), point(mean(y), 1), point(line.a), point(line.b, 1), point(judge(x, y, line).rmse, 1)], [11, 11, 9, "7.5", "0.50", "3.0", "1.1"]);
  }
});

test("the Python example holds the same six days", () => {
  for (const locale of ["it", "en"] as const) {
    const python = /```python\n([\s\S]*?)```/.exec(textOf(locale))![1];
    const list = (name: string) => JSON.parse(new RegExp(`^${name} = (\\[.*\\])$`, "m").exec(python)![1]);
    assert.deepEqual([list("x").flat(), list("y")], [x, y]);
  }
});
