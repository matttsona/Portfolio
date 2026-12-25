// tests/unit/lesson-regole.test.ts
// The lesson "Fatti e regole": its little Prolog against a simpler calculation and against what Prolog is documented to
// do, its penguins against a plain count, and the numbers and programs in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { answersOf, isTrue, solve, unify, write, writeClause } from "../../src/contents/learn/lessons/fatti-e-regole/model.ts";
import { readProgram, readQuestion, readTerm, ReadError } from "../../src/contents/learn/lessons/fatti-e-regole/parse.ts";
import { EXCEPTIONS, fresh, known, rounds, rulesWith, saysOf, type Penguin } from "../../src/contents/learn/lessons/fatti-e-regole/penguins.ts";
import { anyDistance, FACTS, fromLanguage, inLanguage, TWO_STEPS } from "../../src/contents/learn/lessons/fatti-e-regole/program.ts";

const folder = resolve(import.meta.dirname, "../../src/contents/learn/lessons/fatti-e-regole");
const ask = (program: string, question: string, limit?: number) => {
  const { answers, end } = answersOf(readProgram(program).clauses, readQuestion(question), limit);
  return { end, answers: answers.map((answer) => answer.map(([name, value]) => `${name} = ${write(value)}`).join(", ")) };
};

// ---- The simpler calculation: arrows followed with plain loops, in the order of the lines ----
const ARROWS = FACTS.split("\n").map((line) => /\((\w+), (\w+)\)/.exec(line)!.slice(1) as [string, string]);
const twoSteps = (arrows = ARROWS) => arrows.flatMap(([x, y]) => arrows.filter(([from]) => from === y).map(([, z]) => [x, z]));
/** Everywhere the water of `x` gets, nearest first. */
function down(x: string): string[] {
  const next = ARROWS.find(([from]) => from === x)?.[1];
  return next ? [next, ...down(next)] : [];
}
const names = [...new Set(ARROWS.flat())];

test("the facts and the rule of two steps give the same answers, in the same order", () => {
  assert.deepEqual(ask(FACTS, "sfocia(X, Y)").answers, ARROWS.map(([x, y]) => `X = ${x}, Y = ${y}`));
  assert.deepEqual(ask(TWO_STEPS, "arriva(X, Z)").answers, twoSteps().map(([x, z]) => `X = ${x}, Z = ${z}`));
  for (const a of names) for (const b of names) {
    assert.equal(ask(TWO_STEPS, `arriva(${a}, ${b})`).answers.length > 0, twoSteps().some(([x, z]) => x === a && z === b), `${a} ${b}`);
  }
});

test("the recursive rule reaches what the plain walk reaches, in both orders that end", () => {
  for (const first of ["base", "again"] as const) for (const from of names) {
    const { end, answers } = ask(anyDistance(first), `arriva(${from}, Z)`);
    assert.equal(end, "over");
    // (Base first: the nearest comes first. The other way round: the furthest.)
    assert.deepEqual(answers, (first === "base" ? down(from) : down(from).reverse()).map((place) => `Z = ${place}`));
  }
  // Which come first when the start is free: those of the first line of the rule, then those of the second.
  const all = ask(anyDistance(), "arriva(X, adriatico)").answers;
  const direct = ARROWS.filter(([, y]) => y === "adriatico").map(([x]) => x), longer = ARROWS.filter(([, y]) => down(y).includes("adriatico")).map(([x]) => x);
  assert.deepEqual(all, [...direct, ...longer].map((x) => `X = ${x}`));
});

test("with the rule's own goal first, the search does not end: with an answer, or with none", () => {
  for (const limit of [24, 200, 500]) {
    const [late, never] = [anyDistance("base", "far"), anyDistance("again", "far")].map((program) => ask(program, "arriva(brembo, adriatico)", limit));
    assert.deepEqual([late.end, late.answers.length, never.end, never.answers.length], ["limit", 1, "limit", 0]);
  }
});

test("what the SWI-Prolog manual says: unification, not, comparisons, a predicate nobody wrote", () => {
  const same = (a: string, b: string) => unify(readTerm(a), readTerm(b)) !== null;
  assert.ok(same("f(X, po)", "f(adda, po)") && same("X", "Y") && same("data(X, mese(m))", "data(giorno(23), Y)"));
  assert.ok(!same("f(X, X)", "f(a, b)") && !same("f(a)", "g(a)") && !same("f(a)", "f(a, b)") && !same("a", "b"));
  // As unify_with_occurs_check/2; here the lesson differs from the default, and says so.
  assert.ok(!same("X", "giorno(X)") && !same("f(X, Y)", "f(g(Y), g(X))"));
  const birds = "uccello(merlo).\nuccello(pinguino).\nuccello(struzzo).\nnon_vola(pinguino).\nvola(X) :- uccello(X), \\+ non_vola(X).";
  assert.deepEqual(ask(birds, "vola(X)").answers, ["X = merlo", "X = struzzo"]);
  assert.deepEqual([ask(FACTS, "sfocia(oglio, po)").end, ask(FACTS, "sfoccia(adda, po)").end, ask(FACTS, "sfocia(X, po), X >= 2").end], ["over", "unknown", "unready"]);
  assert.deepEqual(ask("a(1).\na(2).\na(3).", "a(X), X >= 2, \\+ X >= 3").answers, ["X = 2"]);
  assert.deepEqual(ask(`${FACTS}\nincontra(X, Y) :- sfocia(X, Z), sfocia(Y, Z), X \\= Y.`, "incontra(brembo, X)").answers, ["X = serio"]);
  // Compared too early, two free variables always match, and \= fails.
  assert.deepEqual(ask(`${FACTS}\nincontra(X, Y) :- X \\= Y, sfocia(X, Z), sfocia(Y, Z).`, "incontra(X, Y)").answers, []);
});

test("each mistake is told with its line", () => {
  const mistake = (text: string) => {
    try {
      readProgram(text);
    } catch (error) {
      if (error instanceof ReadError) return `${error.code} ${error.line}`;
      throw error;
    }
    return "none";
  };
  for (const [text, expected] of [
    ["a(b)\nc(d).", "stop 1"], ["a(b).\nc(d)", "stop 2"], ["a(b).\nSfocia(a, b).", "capital 2"], ["a(b c).", "comma 1"], ["a (b).", "space 1"], ["a(b.", "bracket 1"], ["a(b)).", "bracket 1"],
    ["a('B').", "sign 1"], ["a(f(x)).", "nested 1"], ["a(X) :- b(X) c(X).", "comma 1"], ["a(X) :- X.", "goal 1"], ["?- a(b).", "asking 1"], ["", "empty 1"], ["% nothing", "empty 1"], ["a(,b).", "term 1"], ["a(b). % yes\n\nc(X) :-\n  a(X).", "none"],
  ]) assert.equal(mistake(text), expected, text);
  assert.deepEqual(readProgram("a(b).\n\n% two\nc(X) :-\n  a(X).").lines, [1, 4]);
});

test("a program is the same in both languages, and comes back as it was", () => {
  for (const program of [TWO_STEPS, anyDistance(), rulesWith(EXCEPTIONS)]) {
    assert.equal(fromLanguage(inLanguage(program, "en"), "en"), program);
    assert.equal(readProgram(program).clauses.map(writeClause).join("\n"), program);
  }
});

// ---- The texts ----
const textOf = (locale: "it" | "en") => readFileSync(resolve(folder, `${locale}.mdx`), "utf-8").replace(/\r\n/g, "\n");
const blocks = (locale: "it" | "en", language: string) => [...textOf(locale).matchAll(new RegExp(`\`\`\`${language}\\n([\\s\\S]*?)\`\`\``, "g"))].map(([, code]) => code.trim());
function said(it: string[], en: string[]) {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(textOf(locale).includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}

test("the texts: every program shown can be read, and the answers given are the engine's", () => {
  for (const locale of ["it", "en"] as const) {
    for (const code of blocks(locale, "prolog")) assert.doesNotThrow(() => (code.startsWith("?-") ? readQuestion(code) : readProgram(code)), code);
    const file = blocks(locale, "prolog").at(-1)!;
    assert.deepEqual(readProgram(fromLanguage(file, locale)).clauses, readProgram(anyDistance()).clauses);
    const order = ask(anyDistance(), "arriva(X, adriatico)").answers.map((answer) => `\`${answer.slice(4)}\``).join(", ");
    assert.ok(textOf(locale).includes(order), order);
    // clingo gives the same rivers, sorted by itself.
    const python = blocks(locale, "python")[0], sea = locale === "it" ? "al_mare" : "to_sea";
    assert.ok(python.endsWith(`# ${ask(anyDistance(), "arriva(X, adriatico)").answers.map((answer) => `${sea}(${answer.slice(4)})`).sort().join(" ")}`));
  }
  assert.deepEqual(ask(FACTS, "sfocia(X, po)").answers, ["X = adda", "X = ticino"]);
  assert.deepEqual(ask(FACTS, "sfocia(X, adda)").answers, ["X = brembo", "X = serio"]);
  assert.deepEqual(ask(FACTS, "sfocia(X, X)").answers, []);
  assert.deepEqual(ask(TWO_STEPS, "arriva(X, adriatico)").answers, ["X = adda", "X = ticino"]);
  const moved = ["sfocia(ticino, po).", ...TWO_STEPS.split("\n").filter((line) => !line.includes("ticino"))].join("\n");
  assert.deepEqual(ask(moved, "arriva(X, adriatico)").answers, ["X = ticino", "X = adda"]);
  assert.deepEqual(["arriva(adda, po)", "arriva(serio, po)", "arriva(brembo, adriatico)"].map((q) => ask(TWO_STEPS, q).answers.length), [0, 1, 0]);
  const closed = [...solve(readProgram(TWO_STEPS).clauses, readQuestion("arriva(X, adriatico)"))].filter(({ kind }) => kind === "closed");
  assert.equal(closed.length, 4);
  said(['id="closed" kind="number" answer={4}', "Dopo 24 passi", "Dopo 200 passi"], ['id="closed" kind="number" answer={4}', "After 24 steps", "After 200 steps"]);
  assert.ok(isTrue(readProgram(`${FACTS}\nincontra(X, Y) :- sfocia(X, Z), sfocia(Y, Z).`).clauses, readTerm("incontra(brembo, brembo)")));
});

test("the penguins: the rules against a plain count, and the table of the texts", () => {
  const plain = (penguins: Penguin[], says: (x: number) => boolean) => penguins.filter(({ x, papua }) => says(x) !== papua).length;
  const table = [...rounds()];
  table.forEach(({ exceptions, known: before, fresh: after }) => {
    const says = (x: number) => x >= 200 && !exceptions.includes(x);
    assert.deepEqual([before, after], [plain(known, says), plain(fresh, says)]);
  });
  assert.deepEqual([known.length, fresh.length], [179, 95]);
  const learned = [known, fresh].map((penguins) => plain(penguins, (x) => x >= 206));
  const row = (n: number) => `| ${rulesWith(EXCEPTIONS.slice(0, n)).split("\n").length} | ${table[n].known} | ${table[n].fresh} |`;
  said([`200 mm ${row(0)}`, `tre eccezioni ${row(3)}`, `quattro eccezioni ${row(4)}`, `206 mm | 2 | ${learned.join(" | ")} |`, "ci sono anche 6 papua", "201, 203 e 210 mm"],
    [`200 mm ${row(0)}`, `three exceptions ${row(3)}`, `four exceptions ${row(4)}`, `206 mm | 2 | ${learned.join(" | ")} |`, "there are also 6 Gentoos", "201, 203 and 210 mm"]);
  assert.deepEqual([known.filter(({ x, papua }) => x === 208 && papua).length, known.filter(({ x, papua }) => x === 208 && !papua).length], [6, 1]);
  assert.deepEqual(fresh.filter(({ x, papua }) => x >= 200 && !papua && !EXCEPTIONS.includes(x)).map(({ x }) => x).sort(), [201, 203, 210]);
  assert.deepEqual(saysOf(readProgram(`${rulesWith([])}\nadelie(X) :- pinna(X, 202).`).clauses, 202), { papua: true, adelie: true });
});

test("the texts: costs and limits", () => {
  // The goals taken on, each compared with every line of the program.
  const search = (program: string, question: string, limit?: number) => [...solve(readProgram(program).clauses, readQuestion(question), limit)];
  const taken = (steps: ReturnType<typeof search>) => new Map(steps.flatMap(({ kind, goal, node, parent }): [number, string][] => (goal && (kind === "used" || kind === "closed") ? [[kind === "used" ? parent : node, write(goal)]] : [])));
  const goals = taken(search(TWO_STEPS, "arriva(X, adriatico)")).size, lines = TWO_STEPS.split("\n").length;

  // Water that splits in two and joins again: twice as many roads each time.
  const roads = (times: number) => {
    const facts = Array.from({ length: times }, (_, i) => [`sfocia(a${i}, b${i}).`, `sfocia(a${i}, c${i}).`, `sfocia(b${i}, a${i + 1}).`, `sfocia(c${i}, a${i + 1}).`]).flat();
    const program = [...facts, ...anyDistance().split("\n").slice(-2)].join("\n");
    return [...taken(search(program, "arriva(a0, mai)", 1e5)).values()].filter((goal) => goal === `sfocia(a${times}, mai)`).length;
  };
  assert.deepEqual([1, 2, 3, 6].map(roads), [2, 4, 8, 64]);
  // A circle of facts: no end, with the rule in the right order.
  assert.equal(search(`sfocia(a, b).\nsfocia(b, a).\n${anyDistance().split("\n").slice(-2).join("\n")}`, "arriva(a, mai)", 5000).at(-1)!.kind, "limit");

  // The same lines, three questions; and the work done again.
  assert.deepEqual(["arriva(brembo, adriatico)", "arriva(X, adriatico)", "arriva(brembo, X)"].map((question) => ask(anyDistance(), question).answers.length), [1, names.filter((name) => down(name).includes("adriatico")).length, down("brembo").length]);
  const again = [...taken(search(anyDistance(), "arriva(X, adriatico)")).values()].filter((goal) => goal === "arriva(po, adriatico)").length;
  assert.equal(again, 4);

  const table = [...rounds()], [first, last] = [table[0], table.at(-1)!], size = (n: number) => rulesWith(EXCEPTIONS.slice(0, n)).split("\n").length;
  said(
    [`${goals} obiettivi × ${lines} righe = ${goals * lines} confronti`, `per 20 volte, sarebbero ${2 ** 20}`, `da ${size(0)} a ${size(EXCEPTIONS.length)}, e gli errori su quelli nuovi scendono solo da ${first.fresh} a ${last.fresh}`, "dimostra quattro volte", `porta gli errori da ${table.at(-2)!.known} a ${last.known}`],
    [`${goals} goals × ${lines} lines = ${goals * lines} comparisons`, `20 times over, there would be ${2 ** 20}`, `from ${size(0)} to ${size(EXCEPTIONS.length)}, and the errors on the new ones only fall from ${first.fresh} to ${last.fresh}`, "proves four times", `takes the errors from ${table.at(-2)!.known} to ${last.known}`],
  );
});
