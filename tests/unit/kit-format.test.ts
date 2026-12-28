import assert from "node:assert/strict";
import { test } from "node:test";
import { fill, formatNumber, formatResult, isNear, parseList, parseNumber, readingsOf } from "../../src/scripts/learn/kit/format.ts";
import { ticks } from "../../src/scripts/learn/kit/scale.ts";

test("numbers are written the way the language writes them", () => {
  assert.equal(formatNumber(2.5, "it"), "2,5");
  assert.equal(formatNumber(2.5, "en"), "2.5");
  assert.equal(formatNumber(1 / 3, "it"), "0,33");
  assert.equal(formatNumber(1 / 3, "en", 4), "0.3333");
  assert.equal(formatNumber(12345, "it"), "12345");
  assert.equal(formatNumber(-3, "en"), "−3");
  assert.equal(formatNumber(-0.001, "it", 2), "0");
});

test("a small number is not written as 0, unless the digits are asked for", () => {
  assert.equal(formatNumber(0.001, "it"), "0,001");
  assert.equal(formatNumber(-0.0123, "en"), "−0.012");
  assert.equal(formatNumber(0.05, "en"), "0.05");
  assert.equal(formatNumber(0.1 + 0.2 - 0.3, "en"), "0");
  assert.equal(formatNumber(0, "en"), "0");
});

test("a rounded result says it is one", () => {
  assert.equal(formatResult(13, "it"), "= 13");
  assert.equal(formatResult(46 / 3, "it"), "≈ 15,33");
  assert.equal(formatResult(0.1 + 0.2, "en"), "= 0.3");
  assert.equal(formatResult(-2 / 3, "en"), "≈ −0.67");
  assert.equal(fill("{a} ÷ {b} {=q}", { a: 46, b: 3, q: 46 / 3 }, "en"), "46 ÷ 3 ≈ 15.33");
});

test("numbers are read with a comma or a point; anything else is not a number", () => {
  for (const [text, value] of [["2,5", 2.5], ["2.5", 2.5], [" 7 ", 7], ["-1,25", -1.25], ["−3", -3], ["+4", 4], [",5", 0.5], ["5.", 5]] as const) assert.equal(parseNumber(text), value, text);
  for (const text of ["", " ", ",", "-", "1.234,5", "1,2,3", "2 5", "3a", "1e5", "Infinity"]) assert.equal(parseNumber(text), null, text);
  for (const locale of ["it", "en"] as const) assert.equal(parseNumber(formatNumber(-12.75, locale)), -12.75);
});

test("a number typed by a reader may have its thousands marked", () => {
  const read: readonly (readonly [string, number[]])[] = [
    ["12", [12]], ["2,5", [2.5]], ["32.400", [32.4, 32400]], ["32,400", [32.4, 32400]], ["4.070.000", [4070000]], ["1 000 001", [1000001]], ["1'000", [1000]], ["-1.250", [-1.25, -1250]], ["−1.250", [-1.25, -1250]],
    ["0.125", [0.125]], ["1.23", [1.23]], ["1234.567", [1234.567]], ["1.234,567", []], ["12.34.567", []], ["", []], ["abc", []],
  ];
  for (const [text, values] of read) assert.deepEqual(readingsOf(text), values, text);
});

test("lists use the syntax of the code around them", () => {
  assert.deepEqual(parseList("1, 2.5,3"), [1, 2.5, 3]);
  assert.deepEqual(parseList("[1, 2]"), [1, 2]);
  assert.deepEqual(parseList("4 5; 6,"), [4, 5, 6]);
  for (const text of ["", "[]", "1, x", "1,, 2"]) assert.equal(parseList(text), null, text);
});

test("tolerance includes its own edge, in spite of binary fractions", () => {
  assert.equal(isNear(0.3, 0.1 + 0.2, 0), true);
  assert.equal(isNear(1.1, 1, 0.1), true);
  assert.equal(isNear(1.11, 1, 0.1), false);
});

test("sentences take their numbers in the reader's language", () => {
  assert.equal(fill("{a} ÷ {b} = {q}", { a: 7, b: 2, q: 3.5 }, "it"), "7 ÷ 2 = 3,5");
  assert.equal(fill("{who}: {n}", { who: "x", n: 1.234 }, "en"), "x: 1.23");
  assert.throws(() => fill("{missing}", {}, "it"), /missing/);
});

test("ticks are round numbers inside the axis", () => {
  assert.deepEqual(ticks(0, 10, 5), [0, 2, 4, 6, 8, 10]);
  assert.deepEqual(ticks(172, 231, 4), [180, 200, 220]);
  assert.deepEqual(ticks(0, 0.3, 3), [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(ticks(1, 12, 99, 1).length, 12);
  assert.deepEqual(ticks(3, 3, 5), [3]);
  // A low plot: one number alone on an axis would not tell its scale.
  assert.deepEqual(ticks(0, 99, 1), [0, 50]);
  assert.deepEqual(ticks(0, 4, 0.5), [0, 2, 4]);
});
