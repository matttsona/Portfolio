import assert from "node:assert/strict";
import { test } from "node:test";
import { codeTokens, inlineCode, region } from "../../src/scripts/learn/kit/code.ts";
import { checkLimits } from "../../src/scripts/learn/kit/limits.ts";

const source = [
  "const outside = 1;",
  "  // #region fit",
  "  // k = 9 is only a comment",
  "  export function fit(values: number[] = [1, 2.5, -3], k = 3) {",
  '    return "k = 4" + values[k];',
  "  }",
  "  // #endregion",
  "// #region other",
  "const other = `k`;",
  "// #endregion",
].join("\r\n");

test("a region is cut out of the module and moved to the margin", () => {
  assert.equal(region(source, "other"), "const other = `k`;");
  assert.equal(region(source, "fit").split("\n")[1], "export function fit(values: number[] = [1, 2.5, -3], k = 3) {");
});

test("a region that is missing, open or double stops the build with its name", () => {
  assert.throws(() => region(source, "nope"), /nope/);
  assert.throws(() => region("// #region a\nx", "a"), /a.*endregion/);
  assert.throws(() => region("// #region a\n// #endregion\n// #region a\n// #endregion", "a"), /twice/);
});

test("the tokens put together are the code itself", () => {
  const code = region(source, "fit");
  const tokens = codeTokens(code, { params: ["k", "values"], symbols: { k: "k" } });
  assert.equal(tokens.map((t) => t.text).join(""), code);
  assert.deepEqual(tokens.filter((t) => t.param).map((t) => [t.param, t.text]), [["values", "1, 2.5, -3"], ["k", "3"]]);
  assert.equal(tokens.filter((t) => t.symbol === "k").length, 2, "not in comments or strings");
  assert.equal(tokens[0].kind, "comment");
});

test("a parameter or a symbol that is not in the code stops the build", () => {
  assert.throws(() => codeTokens("const a = 1;", { params: ["b"] }), /"b"/);
  assert.throws(() => codeTokens("const a = f(1);", { params: ["a"] }), /"a"/);
  assert.throws(() => codeTokens("if (a === 1) {}", { params: ["a"] }), /"a"/);
  assert.throws(() => codeTokens("let t = 0; function fit(values, t = 200) {}", { params: ["t"] }), /"t".*2 times/);
  assert.throws(() => codeTokens("const a = 1;", { symbols: { z: "z" } }), /"z"/);
});

test("a sentence can hold code between backticks", () => {
  assert.deepEqual(inlineCode("Riga 2: `sum / 2` è sbagliata"), [{ text: "Riga 2: ", code: false }, { text: "sum / 2", code: true }, { text: " è sbagliata", code: false }]);
  assert.deepEqual(inlineCode("`k`"), [{ text: "k", code: true }]);
});

test("a parameter without limits, or outside them, stops the build", () => {
  checkLimits("k", "3", false, { min: 1, max: 9, whole: true });
  checkLimits("xs", "1, 2.5, -3", true, { min: -5, max: 5, least: 3, most: 3 });
  const stops = (message: string, ...limits: Parameters<typeof checkLimits>) => assert.throws(() => checkLimits(...limits), { message: `Code panel: ${message}` });
  stops('"k" needs both "min" and "max"', "k", "3", false, { min: 1 });
  stops('"xs" needs both "min" and "max", for each of its values', "xs", "1, 2", true, { min: 1 });
  stops('"k" is 12 in the code, outside its own limits (1 to 9)', "k", "12", false, { min: 1, max: 9 });
  stops('"xs" holds -3 in the code, outside its own limits (0 to 9)', "xs", "1, -3", true, { min: 0, max: 9 });
  stops('"xs" holds 2.5 in the code, but it takes whole numbers only', "xs", "1, 2.5", true, { min: 0, max: 9, whole: true });
  stops('"xs" has 2 values in the code, outside its own limits (from 3 to 200 values)', "xs", "1, 2", true, { min: 0, max: 9, least: 3 });
  // A comment, or anything else that is not a number, among the values.
  stops('"xs" holds "2 // two" in the code, which is not a number: write only numbers and commas', "xs", "1, 2 // two\n, 3", true, { min: 0, max: 9 });
  stops('"xs" holds "" in the code, which is not a number: write only numbers and commas', "xs", "1, , 3", true, { min: 0, max: 9 });
});
