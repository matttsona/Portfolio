// The lesson "Logica del primo ordine e risoluzione": the prover against every small world, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve as path } from "node:path";
import { test } from "node:test";
import kangaroo from "../../src/contents/learn/lessons/logica-del-primo-ordine/data/kangaroo.json" with { type: "json" };
import { apart as lettered, type Formula, inwards, named, open, read, split, toClauses, withoutArrows, write, writeClause } from "../../src/contents/learn/lessons/logica-del-primo-ordine/formula.ts";
import { type Clause, filled, keyOf, merge, type Order, prove, resolve, size, type Term, unify, variablesOf } from "../../src/contents/learn/lessons/logica-del-primo-ordine/model.ts";
import { clauseOf, FEW, FORMULAS, given, judged, PEOPLE, placed, played, type Problem, PROBLEMS, search, seen, seers, SENTENCES, START } from "../../src/contents/learn/lessons/logica-del-primo-ordine/samples.ts";

const LESSON = path(import.meta.dirname, "../../src/contents/learn/lessons/logica-del-primo-ordine");

/** A world of n things: what each name stands for (0 … n−1), and which things make each predicate true. */
interface World {
  n: number;
  names: Record<string, (args: number[]) => number>;
  holds: (name: string, args: number[]) => boolean;
}
type Values = Record<string, number>;
const thing = (term: Term, world: World, values: Values): number => (typeof term === "string" ? values[term] : world.names[term.name](term.args.map((arg) => thing(arg, world, values))));
const atom = (term: Term, world: World, values: Values) => {
  if (typeof term === "string") throw new Error("Not a predicate");
  return world.holds(term.name, term.args.map((arg) => thing(arg, world, values)));
};
const things = ({ n }: { n: number }) => Array.from({ length: n }, (_, i) => i);
function truth(formula: Formula, world: World, values: Values = {}): boolean {
  switch (formula.sign) {
    case "atom": return atom(formula.atom, world, values);
    case "¬": return !truth(formula.of, world, values);
    case "∧": return truth(formula.left, world, values) && truth(formula.right, world, values);
    case "∨": return truth(formula.left, world, values) || truth(formula.right, world, values);
    case "→": return !truth(formula.left, world, values) || truth(formula.right, world, values);
    case "∀": return things(world).every((one) => truth(formula.of, world, { ...values, [formula.name]: one }));
    case "∃": return things(world).some((one) => truth(formula.of, world, { ...values, [formula.name]: one }));
  }
}
/** Is a clause true whatever its variables stand for? */
function always(clause: Clause, world: World): boolean {
  const walk = ([name, ...others]: string[], values: Values): boolean => (name === undefined
    ? clause.some((literal) => atom(literal.atom, world, values) !== literal.not)
    : things(world).every((one) => walk(others, { ...values, [name]: one })));
  return walk(variablesOf(clause), {});
}
/** The bits of a number, n of them. */
const bits = (number: number, n: number) => Array.from({ length: n }, (_, i) => !!((number >> i) & 1));
/** Every world of n things for these predicates (name: how many arguments), with these names. */
function* worlds(n: number, predicates: Record<string, number>, names: World["names"] = {}): Generator<World> {
  const from: Record<string, number> = {};
  let all = 0;
  for (const [name, args] of Object.entries(predicates)) from[name] = all, all += n ** args;
  for (let which = 0; which < 2 ** all; which++) {
    const table = bits(which, all);
    yield { n, names, holds: (name, args) => table[from[name] + args.reduce((sum, arg) => sum * n + arg, 0)] };
  }
}
/** The things each function from n things to n things gives, one table after the other. */
const functions = (n: number) => Array.from({ length: n ** n }, (_, which) => Array.from({ length: n }, (_, i) => Math.floor(which / n ** i) % n));
/** A draw that is always the same. */
function dice(seed: number) {
  let state = seed + 1;
  return (n: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return (state >>> 16) % n;
  };
}
function run(start: Clause[], order: Order, most: number) {
  const lines = [];
  let waiting = 0;
  for (const step of prove(start, order, most)) {
    lines.push(...step.made);
    waiting = step.waiting;
    // (Clauses that only grow: no use going on, and slow.)
    if (step.made.some(({ clause }) => clause.length > 8)) break;
  }
  return { lines, empty: lines.some(({ clause }) => !clause.length), waiting };
}

test("the prover is right on every small set of clauses, in both orders", () => {
  // Without functions it is enough to look at the worlds made of the names alone: here two, k and m.
  const names = { k: () => 0, m: () => 1 }, every = [...worlds(2, { P: 1, R: 2 }, names)];
  assert.equal(every.length, 64);
  let follows = 0, ended = 0;
  for (let seed = 0; seed < 300; seed++) {
    const roll = dice(seed), one = () => ["x", "y", "k", "m"][roll(4)];
    const start = Array.from({ length: 2 + roll(5) }, () => clauseOf(Array.from({ length: 1 + roll(3) }, () => `${roll(2) ? "¬" : ""}${roll(2) ? `P(${one()})` : `R(${one()}, ${one()})`}`).join(" ∨ ")));
    const clash = !every.some((world) => start.every((clause) => always(clause, world)));
    for (const order of ["short", "old"] as const) {
      const { lines, empty, waiting } = run(start, order, order === "short" ? 40 : 12);
      if (empty) assert.ok(clash, `${seed}: the empty clause, and yet there is a world`);
      else if (!waiting) assert.ok(!clash, `${seed}: ended, and yet there is no world`), ended++;
      if (clash && order === "short") assert.ok(empty, `${seed}: a proof not found`), follows++;
      // Every line is true in every world where the clauses given are.
      if (seed < 60) for (const world of every) if (start.every((clause) => always(clause, world))) for (const { clause } of lines) assert.ok(always(clause, world), `${seed}: ${writeClause(clause)}`);
    }
  }
  assert.ok(follows > 50 && ended > 50, `${follows} ${ended}`);
});

/** The same clause, with other names for the variables and in another order? Tried one literal at a time, in every way. */
function twins(one: Clause, other: Clause): boolean {
  const same = (a: Term, b: Term, there: Record<string, string>): Record<string, string> | null => {
    if (typeof a === "string" || typeof b === "string") {
      if (typeof a !== typeof b) return null;
      const [from, to] = [a as string, b as string];
      if (from in there) return there[from] === to ? there : null;
      return Object.values(there).includes(to) ? null : { ...there, [from]: to };
    }
    if (a.name !== b.name || a.args.length !== b.args.length) return null;
    return a.args.reduce<Record<string, string> | null>((found, arg, i) => found && same(arg, b.args[i], found), there);
  };
  const walk = ([first, ...left]: Clause, others: Clause, there: Record<string, string>): boolean => !first || others.some((literal) => {
    const next = literal.not === first.not ? same(first.atom, literal.atom, there) : null;
    return !!next && walk(left, others.filter((rest) => rest !== literal), next);
  });
  return one.length === other.length && walk(one, other, {});
}

test("no search holds the same clause twice, whatever its variables are called and in whatever order it comes", () => {
  assert.ok(twins(clauseOf("P(x) ∨ R(x, y)"), clauseOf("R(y, x) ∨ P(y)")) && !twins(clauseOf("P(x) ∨ R(x, y)"), clauseOf("P(x) ∨ R(y, x)")));
  for (const problem of Object.keys(PROBLEMS) as Problem[]) for (const order of ["short", "old"] as const) {
    const { lines } = search(problem, order, problem === "row" ? (order === "short" ? 60 : 12) : 100);
    lines.forEach(({ clause }, i) => {
      const twin = lines.slice(0, i).findIndex((old) => twins(old.clause, clause));
      assert.ok(twin < 0, `${problem}, ${order}: line ${i + 1} is line ${twin + 1} again: ${writeClause(clause)}`);
    });
  }
  // The key says the same as the comparison, on clauses that share every literal's shape.
  const four = "¬R(x, y) ∨ ¬R(y, z) ∨ ¬R(z, u) ∨ R(x, u)".split(" ∨ "), ring = clauseOf("¬R(y, z) ∨ R(u, x) ∨ ¬R(z, x) ∨ ¬R(u, y)");
  assert.equal(twins(clauseOf(four.join(" ∨ ")), ring), keyOf(clauseOf(four.join(" ∨ "))) === keyOf(ring));
  for (let seed = 0; seed < 400; seed++) {
    const roll = dice(seed), one = () => ["x", "y", "z", "u"][roll(4)], draw = () => clauseOf(Array.from({ length: 4 }, () => `R(${one()}, ${one()})`).join(" ∨ "));
    const [a, b] = [draw(), draw()], turned = [...a].sort(() => roll(3) - 1);
    assert.equal(keyOf(a) === keyOf(b), twins(a, b), `${writeClause(a)} and ${writeClause(b)}`);
    assert.equal(keyOf(a), keyOf(turned), writeClause(a));
  }
});

test("without `merge` a proof can be missed, and a variable never holds itself", () => {
  const [one, other] = ["P(x) ∨ P(y)", "¬P(x) ∨ ¬P(y)"].map(clauseOf);
  assert.deepEqual(merge(one).map((clause) => writeClause(clause)), ["P(x)"]);
  // All that the rule alone can make of them has two literals.
  const all = [one, other];
  for (let i = 0; i < all.length; i++) for (let k = 0; k <= i; k++) for (const [a, b] of [[i, k], [k, i]]) for (const clause of resolve(all[a], all[b])) {
    assert.equal(clause.length, 2);
    if (!all.some((old) => keyOf(old) === keyOf(clause))) all.push(clause);
  }
  assert.ok(run([one, other], "short", 20).empty && run([one, other], "old", 20).empty);
  assert.equal(unify("x", { name: "f", args: ["x"] }), null);
  const pair: [Term, Term] = [{ name: "f", args: ["x", { name: "k", args: [] }] }, { name: "f", args: [{ name: "g", args: ["y"] }, "y"] }], known = unify(...pair)!;
  assert.deepEqual(filled(pair[0], known), filled(pair[1], known));
});

test("to clauses: the first steps keep the value, the fourth keeps whether there is a world", () => {
  const texts = [...Object.values(FORMULAS).map((formula) => write(formula)), "¬∀x (Circle(x) → ∃y RightOf(y, x))", "∀x ∃y RightOf(x, y)", "∃y ∀x RightOf(x, y)", "∀x (Circle(x) → Filled(x)) → ∃x (Circle(x) ∧ Filled(x))"];
  for (const text of texts) {
    const start = read(text), plain = lettered(inwards(withoutArrows(start))), skolem = named(plain), clauses = split(open(skolem));
    assert.equal(write(read(write(start))), write(start));
    const used = Object.fromEntries(Object.entries({ Circle: 1, Square: 1, Filled: 1, RightOf: 2 }).filter(([name]) => text.includes(name)));
    for (const n of [1, 2]) for (const world of worlds(n, used)) {
      const value = truth(start, world);
      for (const step of [withoutArrows(start), inwards(withoutArrows(start)), plain]) assert.equal(truth(step, world), value, `${text}: ${write(step)}`);
      // Some choice of k, m and f makes the clauses true just when the formula is true.
      let any = false;
      for (const f of functions(n)) for (const k of things({ n })) for (const m of things({ n })) {
        const here: World = { ...world, names: { k: () => k, m: () => m, f: ([x]) => f[x] } }, all = clauses.every((clause) => always(clause, here));
        assert.equal(truth(skolem, here), all, text);
        any ||= all;
      }
      assert.equal(any, value, text);
    }
  }
  const last = (name: keyof typeof FORMULAS) => [...toClauses(FORMULAS[name])].at(-1)!.lines.map((line) => write(line));
  assert.deepEqual(last("square"), PROBLEMS.filled.slice(3, 5).map((clause) => writeClause(clause)));
  assert.deepEqual(last("none"), ["¬Filled(x)"]);
  assert.deepEqual([...toClauses(read("∀x ∃y Sees(x, y)"))].at(-1)!.lines.map((line) => write(line)), ["Sees(x, f(x))"]);
  assert.deepEqual([...toClauses(FORMULAS.if)].map(({ change }) => change), ["start", "arrows", "inwards", "apart", "named", "split"]);
});

test("the grid, the four formulas and who sees whom", () => {
  const every = (cells: number[]) => Object.values(SENTENCES).map((sentence) => sentence(placed(cells)).holds);
  assert.deepEqual(every(START), [false, false, false]);
  // The way of the explanation: squares in the first two columns, circles in the third, triangle in the fourth.
  assert.deepEqual(every([0, 6, 3, 1, 10]), [true, true, true]);
  // On a grid of four columns, "every figure has one to its right" is never true.
  assert.ok(!placed(START).every((one) => placed(START).some((other) => other.column > one.column)));
  const circles = FEW.map(({ shape }) => shape === "circle");
  for (let which = 0; which < 16; which++) {
    const full = bits(which, 4);
    assert.equal(judged("all", "if", full).whole, circles.every((circle, i) => !circle || full[i]));
    assert.equal(judged("some", "and", full).whole, circles.some((circle, i) => circle && full[i]));
    // With the square there, "there is" with the arrow is true whatever happens.
    assert.ok(judged("some", "if", full).whole);
    assert.ok(!judged("all", "and", full).whole);
  }
  for (let which = 0; which < 2 ** 16; which++) {
    const sees = bits(which, 16);
    if (seen(sees).some(Boolean)) assert.ok(seers(sees).every(Boolean));
  }
  const alone = PEOPLE.flatMap((_, i) => PEOPLE.map((_, k) => i === k));
  assert.ok(seers(alone).every(Boolean) && !seen(alone).some(Boolean));
});

test("the filled figure: six steps, and not fewer", () => {
  const way = "1-5 2-5 0-6 8-7 3-6 9-10", lines = played("filled", way);
  assert.deepEqual(lines.slice(6).map(({ clause }) => writeClause(clause)), ["¬Circle(x)", "¬Triangle(x)", "Square(x) ∨ Triangle(x)", "Square(x)", "¬Square(x)", "□"]);
  assert.deepEqual(played("socrates", "0-1 2-3").map(({ clause }) => writeClause(clause)).slice(3), ["Mortal(socrates)", "□"]);
  assert.equal(given(lines, 0, 5), null);
  // Every set of lines that a few steps can make: the empty clause comes only at the sixth.
  let sets: Clause[][] = [PROBLEMS.filled], steps = 0;
  for (let over = false; !over; steps++) {
    const next = new Map<string, Clause[]>();
    for (const set of sets) {
      const keys = set.map(keyOf);
      for (let i = 0; i < set.length; i++) for (let k = 0; k < i; k++) for (const clause of resolve(set[i], set[k])) {
        const key = keyOf(clause);
        if (keys.includes(key)) continue;
        over ||= !clause.length;
        next.set([...keys, key].sort().join(), [...set, clause]);
      }
      if (over) break;
    }
    sets = [...next.values()];
  }
  assert.equal(steps, 6);
});

test("the premises left without the triangle, and the row", () => {
  // An empty triangle, alone.
  const lonely: World = { n: 1, names: { f: () => 0 }, holds: (name) => name === "Triangle" };
  assert.ok(PROBLEMS.lacking.every((clause) => always(clause, lonely)));
  assert.ok(!PROBLEMS.filled.every((clause) => always(clause, lonely)));
  // The row: no world of one, two or three things will do.
  for (const n of [1, 2, 3]) for (const f of functions(n)) for (const world of worlds(n, { RightOf: 2 }, { f: ([x]) => f[x] })) assert.ok(!PROBLEMS.row.every((clause) => always(clause, world)));
  // The one with a figure in each column, f(x) being the next: its clauses hold for the first numbers, and so do all the lines made.
  const endless: World = { n: 6, names: { f: ([x]) => x + 1 }, holds: (_, [one, other]) => one > other };
  const { lines } = search("row", "short", 60);
  for (const { clause } of lines) if (variablesOf(clause).length < 5) assert.ok(always(clause, endless), writeClause(clause));
  const half = lines.length / 2, mean = (part: typeof lines) => part.reduce((sum, { clause }) => sum + size(clause), 0) / part.length;
  assert.ok(mean(lines.slice(half)) > mean(lines.slice(0, half)));
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const raw = (locale: string) => readFileSync(path(LESSON, `${locale}.mdx`), "utf-8");
const textOf = (locale: string) => raw(locale).replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'");
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}

test("in the texts: the cases for who sees whom", () => {
  for (const people of [4, 5, 6]) {
    const [it, en] = ["it-IT", "en-GB"].map((locale) => (2 ** people ** 2).toLocaleString(locale));
    said([`| ${people} | ${people ** 2} | ${it} |`], [`| ${people} | ${people ** 2} | ${en} |`]);
  }
  said(["4 × 4 = 16"], ["4 × 4 = 16"]);
});

test("in the texts: what the searches make, and what is needed", () => {
  const of = (problem: Problem, order: Order, most?: number) => {
    const { lines, rounds, waiting, proof } = search(problem, order, most), start = PROBLEMS[problem].length;
    return { made: lines.length - start, rounds, left: waiting.at(-1)!, useful: proof ? [...proof].filter((line) => line >= start).length : null };
  };
  const [figure, figureOld, animal, animalOld] = (["filled", "kangaroo"] as const).flatMap((problem) => (["short", "old"] as const).map((order) => of(problem, order)));
  assert.deepEqual([figure.rounds, figure.made / figureOld.made < 0.5, animalOld.made], [11, true, 3 * animal.made]);
  assert.deepEqual([figure.useful, animal.useful], [figureOld.useful, animalOld.useful]);
  const row = (a: string, b: string, one: typeof figure, other: typeof figure, [made, needed]: string[]) => `| ${a} | ${one.made} ${made}, ${one.useful} ${needed} | ${other.made} ${made}, ${other.useful} ${needed} |${b}`;
  said([row("la più corta", "", figure, animal, ["fatte", "servono"]), row("la più vecchia", "", figureOld, animalOld, ["fatte", "servono"]), `${animalOld.made - animalOld.useful!} su ${animalOld.made}`, "la clausola vuota esce all'undicesimo giro"],
    [row("the shortest", "", figure, animal, ["made", "needed"]), row("the oldest", "", figureOld, animalOld, ["made", "needed"]), `${animalOld.made - animalOld.useful!} out of ${animalOld.made}`, "the empty clause comes out at the eleventh round"]);
  assert.equal(search("filled", "short", 10).proof, null);

  const lacking = of("lacking", "short"), endless = of("row", "short", 60);
  assert.deepEqual([lacking.left, lacking.useful, endless.rounds, endless.useful], [0, null, 60, null]);
  assert.equal((60 * 61) / 2, 1830);
  said([`dopo ${lacking.rounds} giri non resta niente in attesa`, `Dopo 60 giri ne ha fatte ${endless.made}.`, `3 date e ${endless.made} fatte, di cui ${endless.left} ancora in attesa`, "1 + 2 + … + 60 = 1830"],
    [`after ${lacking.rounds} rounds nothing is left waiting`, `After 60 rounds it has made ${endless.made}.`, `3 given and ${endless.made} made, ${endless.left} of them still waiting`, "1 + 2 + … + 60 = 1830"]);
  // The two ones the Deepen counts on: ever longer clauses of one literal.
  const { lines } = search("row", "short", 60);
  assert.ok(lines.some(({ clause }) => writeClause(clause) === "RightOf(f(f(x)), x)"));
});

test("in the texts: Carroll's premises, and the same Python in both", () => {
  assert.deepEqual([kangaroo.clauses.length, kangaroo.denied.length], [10, 2]);
  for (const locale of ["it", "en"]) {
    const list = raw(locale).split(locale === "it" ? "Le dieci premesse di Carroll" : "Carroll’s ten premises")[1].split("</Deepen>")[0];
    assert.equal([...list.matchAll(/^\d+\. /gm)].length, 10);
  }
  const python = (locale: string) => /```python\n([\s\S]*?)```/.exec(raw(locale))![1];
  assert.equal(python("it"), python("en"));
  // In the formulas of the texts every bracket is closed, and every one can be read.
  const signs = (locale: string) => [...textOf(locale).replace(/```.*?```/g, "").matchAll(/`([^`]*)`/g)].map(([, text]) => text).filter((text) => /[∀∃¬∧∨→]/.test(text) && /[A-Z]/.test(text));
  for (const locale of ["it", "en"]) {
    assert.ok(signs(locale).length > 25, locale);
    for (const text of signs(locale)) assert.doesNotThrow(() => read(text), text);
  }
  assert.equal(signs("it").length, signs("en").length);
});
