// The lesson "Logica proposizionale e tavole di verità": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import random from "../../src/contents/learn/lessons/logica-proposizionale/data/random.json" with { type: "json" };
import { column, fitting, MOST_SIGNS, read, rows, value, working, written } from "../../src/contents/learn/lessons/logica-proposizionale/formula.ts";
import { clauses, simplify, solve, split, type Step } from "../../src/contents/learn/lessons/logica-proposizionale/model.ts";
import { ARGUMENTS, type Argument, backs, CARDS, CASES, draw, DRAWN, endOf, fits, follows, holds, ISLANDERS, LAMPS, linesOf, needed, outcome, picked, point, RATIOS, SIZES, STUDY } from "../../src/contents/learn/lessons/logica-proposizionale/samples.ts";

const LESSON = resolve(import.meta.dirname, "../../src/contents/learn/lessons/logica-proposizionale");
const all = (text: string) => column(read(text)!);
const signs = (values: readonly boolean[], [yes, no] = ["V", "F"]) => values.map((value) => (value ? yes : no)).join("");
/** Do these clauses hold with these letters true? */
const met = (list: number[][], values: readonly boolean[]) => list.every((clause) => clause.some((letter) => values[Math.abs(letter) - 1] === letter > 0));
/** Every way of giving a value to n letters. */
const ways = (n: number) => Array.from({ length: 2 ** n }, (_, i) => Array.from({ length: n }, (_, k) => !((i >> k) & 1)));
function stepsOf(list: number[][]): { steps: Step[]; found: number[] | null } {
  const steps: Step[] = [], run = solve(list);
  let step = run.next();
  for (; !step.done; step = run.next()) steps.push(step.value);
  return { steps, found: step.value };
}

test("formulas: read by their signs, worked out row by row", () => {
  assert.deepEqual(["P∧Q", "P∨Q", "P→Q", "P↔Q", "¬P"].map((text) => signs(all(text))), ["VFFF", "VVVF", "VFVV", "VFFV", "FV"]);
  // What binds first: not, and, or, if, if and only if.
  for (const [plain, bracketed] of [["¬P∨Q", "(¬P)∨Q"], ["P∨Q∧R", "P∨(Q∧R)"], ["P∨Q→R", "(P∨Q)→R"], ["P→Q↔R", "(P→Q)↔R"], ["P→Q→R", "P→(Q→R)"]]) assert.deepEqual(read(plain), read(bracketed), plain);
  assert.notDeepEqual(all("¬P∨Q"), all("¬(P∨Q)"));
  for (const wrong of ["", "P∧", "(P", "P)", "PQ", "∧P", "¬", "()", "X"]) assert.equal(read(wrong), null, wrong);
  const steps = working(read("¬(P∧Q)")!, { P: false, Q: false }).map((part) => written(part, ["V", "F"]));
  assert.deepEqual(steps, ["¬(F ∧ F)", "¬F", "V"]);
});

test("the buttons can only write formulas that can be finished", () => {
  // From every beginning of a few signs, the first way on that closes: never stuck, never over the limit.
  const seen = new Set<string>();
  const walk = (text: string, deep: number) => {
    if (seen.has(text)) return;
    seen.add(text);
    let end = text;
    for (let i = 0; read(end) === null; i++) {
      assert.ok(i < MOST_SIGNS, `stuck on ${text}`);
      const next = fitting(end);
      assert.ok(next.length, `nothing fits after ${end}`);
      end += next.includes(")") ? ")" : next[0];
    }
    assert.ok(end.length <= MOST_SIGNS, end);
    if (deep) for (const sign of fitting(text)) walk(text + sign, deep - 1);
  };
  walk("", 5);
  walk("(((((P", 4);
  assert.ok(seen.size > 1000);
});

test("the island: one case out of eight", () => {
  assert.equal(CASES.length, 8);
  const right = CASES.filter((island) => ISLANDERS.every((who) => fits(who, island)));
  assert.deepEqual(right, [{ a: false, b: true, c: true }]);
  // The three formulas of the text, with P, Q and R for A, B and C, and the seven clauses, say the same on every row.
  const formulas = ["P↔(¬Q∧¬R)", "Q↔¬P", "R↔(¬P∨¬Q)"].map((text) => read(text)!), list = split(clauses);
  for (const { a, b, c } of CASES) {
    const row = { P: a, Q: b, R: c }, island = { a, b, c };
    ISLANDERS.forEach((who, i) => assert.equal(value(formulas[i], row), fits(who, island)));
    assert.equal(met(list, [a, b, c]), ISLANDERS.every((who) => fits(who, island)));
  }
  for (const [text, follow] of [["¬P", true], ["Q", true], ["R", true], ["P", false]] as const) assert.equal(follows(formulas, read(text)!, ["P", "Q", "R"]), follow);
  assert.equal(new Set(list.map((clause) => String(clause))).size, 7);
});

test("the switches, the cards and the four arguments", () => {
  assert.deepEqual([[true, true], [true, false], [false, true], [false, false]].map(([p, q]) => LAMPS.one(p, q)), all("(P∨Q)∧¬(P∧Q)"));
  assert.deepEqual(all("¬(P∧Q)"), all("¬P∨¬Q"));
  assert.deepEqual(all("¬(P∨Q)"), all("¬P∧¬Q"));
  assert.deepEqual(CARDS.filter(needed), ["p", "notQ"]);
  assert.deepEqual(backs("q").map(({ holds }) => holds), [true, true]);
  assert.deepEqual((Object.keys(ARGUMENTS) as Argument[]).filter(holds), ["ponens", "tollens"]);
  for (const argument of ["consequent", "antecedent"] as const) {
    assert.deepEqual(linesOf(argument).filter(({ rule, premise, conclusion }) => rule && premise && !conclusion).map(({ row }) => row), [{ P: false, Q: true }]);
    // With "if and only if" in place of "if", they would hold.
    const [premise, conclusion] = ARGUMENTS[argument].map((text) => read(text)!);
    assert.ok(follows([read("P↔Q")!, premise], conclusion, ["P", "Q"]));
  }
  const row = (text: string) => rows(["P", "Q"]).map((values) => value(read(text)!, values));
  assert.deepEqual(row("¬Q→¬P"), row("P→Q"));
  assert.deepEqual(row("¬P→¬Q"), row("Q→P"));
  assert.notDeepEqual(row("Q→P"), row("P→Q"));
  for (const text of ["¬P∨Q", "¬(P∧¬Q)"]) assert.deepEqual(row(text), row("P→Q"));
  assert.ok(all("P∨¬P").every(Boolean) && !all("P∧¬P").some(Boolean));
});

test("the solver: right on every small set of clauses, never more roads than rows, never a letter twice", () => {
  for (let which = 0; which < 400; which++) {
    const n = 3 + (which % 6), list = draw(n, 1 + (which % 40), which), { steps, found } = stepsOf(list), { found: any, roads } = outcome(list);
    assert.equal(any, ways(n).some((values) => met(list, values)));
    assert.equal(found !== null, any);
    if (found) assert.ok(list.every((clause) => clause.some((letter) => found.includes(letter))));
    assert.equal(roads, steps.filter(endOf).length);
    assert.ok(roads <= 2 ** n);
    for (const { given } of steps) assert.equal(new Set(given.map(Math.abs)).size, given.length);
  }
  assert.deepEqual(simplify([[1, 2], [-1, 3], [2]], 1), [[3], [2]]);
  // The clauses that nobody can satisfy, as the exercise writes them.
  for (const flat of [[1, 2, 0, 1, -2, 0, -1, 2, 0, -1, -2, 0], [1, 0, -1, 2, 0, -2, 0]]) assert.equal(stepsOf(split(flat)).found, null);
});

test("Horn clauses: with the forced values done, all the other letters false", () => {
  let tried = 0;
  for (let which = 0; which < 600; which++) {
    // (At most one letter without a "not": the later ones are turned.)
    const list = draw(6, 4 + (which % 9), which).map((clause, i) => clause.slice(0, 1 + ((which + i) % 3)).map((letter, k) => (k ? -Math.abs(letter) : letter)));
    let left = list;
    const given: number[] = [];
    for (let single = left.find(({ length }) => length === 1); single && left.every(({ length }) => length); single = left.find(({ length }) => length === 1)) {
      given.push(single[0]);
      left = simplify(left, single[0]);
    }
    const values = Array.from({ length: 6 }, (_, i) => given.includes(i + 1)), any = ways(6).some((way) => met(list, way));
    assert.equal(left.every(({ length }) => length), any);
    if (any) tried++, assert.ok(met(list, values));
  }
  assert.ok(tried > 50 && tried < 600, `${tried}`);
});

test("the curves: what the demo shows is what the solver does", () => {
  assert.deepEqual([random.drawn, SIZES.map(String), RATIOS.length, RATIOS[0], RATIOS.at(-1)], [DRAWN, Object.keys(random.curves), 36, 1, 8]);
  const at = (ratio: number) => RATIOS.findIndex((other) => Math.abs(other - ratio) < 1e-9);
  // All of the small ones, and three points of the large ones.
  for (const [size, points] of [[10, RATIOS], [20, [1, 3, 4.6, 6, 8]], [40, [2, 4.4]]] as const) {
    const { satisfied, roads } = random.curves[`${size}`];
    for (const ratio of points) assert.deepEqual(point(size, ratio), { satisfied: satisfied[at(ratio)], roads: roads[at(ratio)] }, `${size} letters, ${ratio}`);
  }
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(LESSON, `${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'");
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
/** The rows of the table whose head starts like this, without the signs of the table. */
function tableOf(locale: string, head: string): string[][] {
  const lines = readFileSync(resolve(LESSON, `${locale}.mdx`), "utf-8").split("\n"), from = lines.findIndex((line) => line.startsWith(head));
  assert.ok(from >= 0, `${locale}: ${head}`);
  const end = lines.findIndex((line, i) => i > from && !line.startsWith("|"));
  return lines.slice(from + 2, end).map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
}

test("in the texts: the two tables of values", () => {
  for (const [locale, values, [no, yes], cards, island] of [["it", ["V", "F"], ["no", "sì"], "| P | Q | `P → Q` |", "| A | B | C | Torna A?"], ["en", ["T", "F"], ["no", "yes"], "| P | Q | `P → Q` |", "| A | B | C | Does A fit?"]] as const) {
    const sign = (is: boolean) => values[is ? 0 : 1], rule = read("P→Q")!;
    assert.deepEqual(tableOf(locale, cards).map((row) => row.slice(0, 3)), rows(["P", "Q"]).map((row) => [row.P, row.Q, value(rule, row)].map(sign)));
    assert.deepEqual(tableOf(locale, island), CASES.map((one) => [...ISLANDERS.map((who) => sign(one[who])), ...ISLANDERS.map((who) => (fits(who, one) ? yes : no))]));
  }
});

test("in the texts: the cards of Wason", () => {
  const { people, versions: { letters, journeys } } = STUDY, both = picked(["p", "q"]), alone = picked(["p"]), right = picked(CARDS.filter(needed));
  assert.deepEqual([people, both, alone, right], [128, 59, 42, 5]);
  assert.equal(STUDY.picked.reduce((sum, one) => sum + one.people, STUDY.others), people);
  said([`su ${people} studenti ${both} girarono le carte che qui sono D e 3, e ${alone} solo la D. La risposta giusta la diedero in ${right}.`, `la risolsero ${journeys.right} persone su ${journeys.people}, contro ${letters.right} su ${letters.people}`],
    [`out of ${people} students ${both} turned over what here are D and 3, and ${alone} only the D. Five gave the right answer.`, `${journeys.right} people out of ${journeys.people} solved it, against ${letters.right} out of ${letters.people}`]);
});

test("in the texts: the rows, and the time they take", () => {
  const seconds = (n: number) => 2 ** n / 1e6, day = 86_400, year = 365.25 * day;
  assert.equal(Math.round(seconds(20)), 1);
  assert.ok(seconds(40) / day > 12.5 && seconds(40) / day < 13);
  assert.ok(seconds(60) / year > 36_000 && seconds(60) / year < 37_000);
  assert.deepEqual([Math.round(2 ** 40 / 1e11), Math.round(2 ** 60 / 1e17)], [11, 12]);
  said([`| 20 | ${(2 ** 20).toLocaleString("it-IT")} | 1 secondo |`, "| 40 | circa 1100 miliardi | quasi 13 giorni |", "| 60 | oltre 1 miliardo di miliardi | più di 36.000 anni |", `con 20 lettere sono ${(2 ** 20).toLocaleString("it-IT")} righe`, `answer={${2 ** 6}}`],
    [`| 20 | ${(2 ** 20).toLocaleString("en-GB")} | 1 second |`, "| 40 | about 1,100 billion | almost 13 days |", "| 60 | over 1 billion billion | more than 36,000 years |", `with 20 letters there are ${(2 ** 20).toLocaleString("en-GB")} rows`, `answer={${2 ** 6}}`]);
});

test("in the texts: the solver on the island", () => {
  const list = split(clauses), { steps, found } = stepsOf(list), { roads } = outcome(list), copies = Math.max(...steps.map(({ given }) => given.length + 1));
  assert.deepEqual([list.length, roads, copies, [...found!].sort((a, b) => Math.abs(a) - Math.abs(b))], [7, 2, 4, [-1, 2, 3]]);
  // The first road: A true, then B and C false, and "B or C" is left empty.
  const dead = steps.find((step) => endOf(step) === "dead")!;
  assert.deepEqual(dead.given, [1, -2, -3]);
  assert.deepEqual(steps.map(({ why }) => why), ["start", "guess", "forced", "forced", "other", "forced", "forced"]);
  said([`al massimo ${copies} copie, la prima di ${list.length} clausole`],
    [`at most ${copies} copies, the first with ${list.length} clauses`]);
  // The Python of the lesson has the same clauses, in the same order.
  const python = `clauses = [${list.map((clause) => `[${clause.join(", ")}]`).join(", ")}]`;
  said([python], [python]);
});

test("in the texts: from the false rows of the island's three sentences to its clauses", () => {
  // A clause for each false row, that forbids it: the letter as it is not on that row.
  const rowsOf = ISLANDERS.map((who) => CASES.filter((one) => !fits(who, one)).map((one) => ISLANDERS.map((name, i) => (one[name] ? -(i + 1) : i + 1))));
  // (B's sentence says nothing of C: its table has A and B alone.)
  rowsOf[1] = rowsOf[1].filter((clause) => clause[2] > 0).map((clause) => clause.slice(0, 2));
  assert.deepEqual(rowsOf.map(({ length }) => length), [4, 2, 4]);
  // Shortened: two clauses that differ in the sign of one letter alone become one, without it.
  const shorten = (list: number[][]): number[][] => {
    const joined = new Set<number[]>(), next = new Map<string, number[]>();
    for (const one of list) for (const other of list) {
      const turned = one.filter((letter) => !other.includes(letter));
      if (one.length !== other.length || turned.length !== 1 || !other.includes(-turned[0])) continue;
      for (const clause of [one, other]) joined.add(clause);
      const short = one.filter((letter) => letter !== turned[0]);
      next.set(String(short), short);
    }
    return [...list.filter((clause) => !joined.has(clause)), ...(next.size ? shorten([...next.values()]) : [])];
  };
  assert.deepEqual(shorten([[-1, -2, 3], [-1, -2, -3]]), [[-1, -2]]);
  const short = rowsOf.flatMap(shorten), left = new Set(short.map(String));
  assert.deepEqual([rowsOf.flat().length, short.length, left.size], [10, 8, 7]);
  assert.deepEqual([...left].sort(), split(clauses).map(String).sort());
  said(["vengono 10 clausole", "`¬A ∨ ¬B ∨ C` e `¬A ∨ ¬B ∨ ¬C` insieme dicono `¬A ∨ ¬B`", "tolta una ripetizione, ne restano 7."], ["give 10 clauses", "`¬A ∨ ¬B ∨ C` and `¬A ∨ ¬B ∨ ¬C` together say `¬A ∨ ¬B`", "one repetition removed, 7 are left."]);
});

test("in the texts: ten brackets, as clauses", () => {
  // (P1 and Q1) or (P2 and Q2)… : a literal from each bracket, in all the ways; with a new letter each, three clauses and one more.
  const plain = (n: number) => ways(n).map((way) => way.map((first, i) => (first ? 2 * i + 1 : 2 * i + 2)));
  const named = (n: number) => [...Array.from({ length: n }, (_, i) => [[-(2 * n + i + 1), 2 * i + 1], [-(2 * n + i + 1), 2 * i + 2], [2 * n + i + 1, -(2 * i + 1), -(2 * i + 2)]]).flat(), Array.from({ length: n }, (_, i) => 2 * n + i + 1)];
  for (const values of ways(6)) {
    const whole = [0, 1, 2].some((i) => values[2 * i] && values[2 * i + 1]);
    assert.equal(met(plain(3), values), whole);
    assert.equal(ways(3).some((names) => met(named(3), [...values, ...names])), whole);
  }
  assert.deepEqual([plain(10).length, plain(10)[0].length, named(10).length], [1024, 10, 31]);
  said(["2¹⁰ = 1024 clausole da 10 letterali", "3 × 10 + 1 = 31 clausole"], ["2¹⁰ = 1024 clauses of 10 literals", "3 × 10 + 1 = 31 clauses"]);
});

test("in the texts: the formulas drawn by chance", () => {
  const { satisfied, roads } = random.curves["40"], at = (ratio: number) => RATIOS.findIndex((other) => Math.abs(other - ratio) < 1e-9), top = Math.max(...roads);
  assert.deepEqual(RATIOS.filter((_, i) => roads[i] === top).map((ratio) => ratio.toFixed(1)), ["4.6", "4.8"]);
  // The number of clauses at which one formula in two has a solution: the nearest point of the curve.
  const half = RATIOS.reduce((best, ratio) => (Math.abs(satisfied[at(ratio)] - DRAWN / 2) < Math.abs(satisfied[at(best)] - DRAWN / 2) ? ratio : best));
  assert.equal(half.toFixed(1), "4.4");
  said([`A 4,6 o a 4,8 clausole per lettera: metà delle formule chiede almeno ${top} strade. Con 2 clausole per lettera la mediana è ${roads[at(2)]} strada, con 8 è ${roads[at(8)]}.`, "una formula su due: qui 4,4 clausole per lettera", `risolto ${DRAWN} formule`],
    [`At 4.6 or 4.8 clauses per letter: half of the formulas take at least ${top} roads. With 2 clauses per letter the median is ${roads[at(2)]} road, with 8 it is ${roads[at(8)]}.`, "one formula in two has a solution: here 4.4 clauses per letter", `solved ${DRAWN} formulas`]);
  // With 10 letters the median climbs and never comes down; the passage is less sharp than with 40.
  const small = random.curves["10"];
  assert.deepEqual([Math.max(...small.roads), small.roads.at(-1), small.roads.every((n, i) => !i || n >= small.roads[i - 1])], [5, 5, true]);
  const wide = (curve: number[]) => curve.filter((n) => n < 0.9 * DRAWN && n > 0.1 * DRAWN).length;
  assert.ok(wide(small.satisfied) > wide(satisfied));
  said(["la mediana sale a 5 strade e fino a 8 non ridiscende"], ["the median climbs to 5 roads and up to 8 does not come down"]);
});

test("in the texts: every formula with P, Q and R is well made", () => {
  for (const locale of ["it", "en"]) {
    const found = [...textOf(locale).matchAll(/`([PQR¬∧∨→↔() ]+)`/g)].map(([, text]) => text).filter((text) => text.trim());
    assert.ok(found.length > 15);
    for (const text of found) assert.ok(read(text) !== null || /^[¬∧∨→↔]$/.test(text), `${locale}: ${text}`);
  }
});
