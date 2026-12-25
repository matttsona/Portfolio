// The lesson "I sistemi esperti": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { a, b, combine, forward, prove, type Rule } from "../../src/contents/learn/lessons/sistemi-esperti/model.ts";
import { askable, type Base, BASES, believed, CHARGES, consult, factorOf, grow, lay, LINES, numberOf, PARCELS, pairs, SKY, TRIAL, twoSites } from "../../src/contents/learn/lessons/sistemi-esperti/samples.ts";

const close = (value: number, wanted: number, within = 1e-9) => assert.ok(Math.abs(value - wanted) <= within, `${value} is not ${wanted} ± ${within}`);
const BREAD: Base = BASES.bread, BIKE: Base = BASES.bike;
/** The rules used, by number, and the facts known at the end. */
function forwards({ rules }: Base, facts: string[]) {
  const steps = [...forward(rules, facts)];
  return { rounds: steps.length, used: steps.slice(0, -1).map(({ ready }) => numberOf(rules, ready[0])), first: steps[0].ready.map((rule) => numberOf(rules, rule)), known: steps.at(-1)!.known };
}
const facts = askable(BIKE);
/** Every way of answering the questions on the bicycle. */
const ALL = Array.from({ length: 2 ** facts.length }, (_, way) => Object.fromEntries(facts.map((fact, i) => [fact, Boolean((way >> i) & 1)])));

test("forwards: every rule once at most, the same facts in any order", () => {
  for (const base of [BREAD, BIKE]) for (const start of base.cases) {
    const { rounds, used, known } = forwards(base, start);
    assert.ok(rounds <= base.rules.length + 1);
    assert.equal(new Set(used).size, used.length);
    assert.deepEqual(forwards({ ...base, rules: base.rules.toReversed() }, start).known.toSorted(), known.toSorted());
  }
  assert.deepEqual(forwards(BREAD, BREAD.cases[0]), { rounds: 4, used: [2, 3, 6], first: [2, 6], known: ["flat-dough", "boiling", "sticky", "dead", "restart", "flour"] });
  for (const order of [[1, 2, 5], [1, 5, 2], [5, 1, 2]]) assert.equal(lay(BREAD, BREAD.cases[0], order).length, 6);
  // Rule 3 before rule 2 adds nothing.
  assert.equal(lay(BREAD, BREAD.cases[0], [2]).length, 3);
  // The two pieces of advice that do not go together.
  const { known } = forwards(BREAD, BREAD.cases[1]);
  assert.deepEqual(BREAD.cases[1], ["flat-dough", "cold", "expired"]);
  assert.ok(known.includes("restart") && known.includes("wait"));
  // "Yeast not dead" as one more condition of rule 4, a fact somebody has to say: they no longer meet, whatever killed the yeast.
  const mended = { ...BREAD, rules: BREAD.rules.map((rule) => (rule.then === "slow" ? { ...rule, when: [...rule.when, "alive"] } : rule)) };
  for (const killer of ["expired", "boiling"]) {
    const { known } = forwards(mended, ["flat-dough", "cold", killer]);
    assert.ok(known.includes("restart") && !known.includes("wait"));
  }
  assert.ok(forwards(mended, ["flat-dough", "cold", "alive"]).known.includes("wait"));
});

test("backwards finds a piece of advice exactly when forwards does, and asks less", () => {
  const asked = ALL.map((answers) => {
    const { advice, asked, question } = consult(BIKE, answers), known = forwards(BIKE, facts.filter((fact) => answers[fact])).known;
    assert.equal(question, undefined);
    assert.equal(advice, BIKE.advice.find((goal) => known.includes(goal)));
    return asked.length;
  });
  assert.deepEqual([facts.length, ALL.length, Math.min(...asked), Math.max(...asked), (asked.reduce((x, y) => x + y) / asked.length).toFixed(1)], [8, 256, 2, 7, "3.2"]);
  const silent = consult(BIKE, Object.fromEntries(facts.map((fact) => [fact, false])));
  assert.deepEqual([silent.asked.length, silent.advice], [4, undefined]);
  const gears = consult(BIKE, { flat: false, slip: true, often: true });
  assert.deepEqual([gears.asked.length, gears.advice, gears.how.map((rule) => numberOf(BIKE.rules, rule))], [3, "gears", [4, 5]]);
  // A punctured tube and a chain that squeals: nothing is asked about the chain.
  const both = consult(BIKE, { flat: true, pumped: true, squeal: true });
  assert.deepEqual([both.advice, both.asked.includes("squeal")], ["patch", false]);
  // Rules in a circle: backwards never ends, forwards does.
  const circle: Rule[] = [{ when: ["a"], then: "b" }, { when: ["b"], then: "a" }];
  assert.throws(() => prove("a", circle, () => false), RangeError);
  assert.equal([...forward(circle, ["a"])].length, 2);
});

test("certainty factors: the order of the clues does not count, and with 1 − 1/λ they are Bayes' theorem", () => {
  for (const [x, y] of [[0.6, 0.5], [0.6, -0.5], [-0.6, -0.5], [0.9, -0.2]]) close(combine(x, y), combine(y, x));
  assert.deepEqual([a, b], [0.6, 0.5]);
  close(combine(a, b), 0.8);
  close(combine(0.6, -0.5), 0.2);
  close(combine(-0.6, -0.5), -0.8);
  close(combine(0.5, 0.5), 0.75);
  close(combine(0.75, 0.5), 0.875);
  // As it was before: for and against apart, subtracted at the end.
  close(0.999 - 0.8, 0.199);
  assert.ok(combine(0.999, -0.8) > 0.99);
  const one = factorOf(SKY.hit / SKY.alarm), prior = SKY.rainy / SKY.days;
  assert.equal(one, 0.875);
  close(believed(combine(one, one), prior), twoSites(0).share);
  close(believed(one, prior), twoSites(100).share);
  for (const [l, m] of [[8, 8], [3, 1.5], [20, 2]]) close(combine(factorOf(l), factorOf(m)), factorOf(l * m));
  // MYCIN's first definition, the share of the doubt that a clue removes: on these same days the sum does not match.
  const removed = (share: number) => (share - prior) / (1 - prior), alone = removed(twoSites(100).share);
  const [first, sum, real] = [alone, combine(alone, alone), removed(twoSites(0).share)].map((value) => value.toFixed(3));
  assert.equal((100 * (twoSites(100).share - prior)).toFixed(1), "46.7");
  said([`da 20% a 66.7%: toglie 46.7 punti su 80, cioè ${first}. Con due siti indipendenti la formula dà ${sum}, ma il dubbio tolto davvero è ${real}`],
    [`from 20% to 66.7%: it removes 46.7 points out of 80, or ${first}. With two independent sites the formula gives ${sum}, but the doubt really removed is ${real}`]);
});

test("the charges: a rule more, and the parcels it changes", () => {
  const steps = [...grow()];
  assert.deepEqual([PARCELS.length, new Set(PARCELS.map((parcel) => JSON.stringify(parcel))).size, CHARGES.length], [96, 96, 8]);
  assert.deepEqual(steps.map(({ changed }) => changed.length), [0, 48, 32, 32, 48, 48, 36, 48]);
  const { worst } = steps[6];
  assert.deepEqual([worst!.parcel.zone, worst!.from, worst!.to], ["abroad", 15, 0]);
  for (const { rules, pairs: count, clashes } of steps) assert.ok(count === pairs(rules) && clashes <= count);
  let counted = 0;
  for (let i = 0; i < 20; i++) for (let j = 0; j < i; j++) counted++;
  assert.deepEqual([pairs(20), pairs(10), counted], [190, 45, 190]);
});

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/sistemi-esperti/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept|En)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
/** The Italian text has the comma where the English one has the point, and the other way round. */
const turn = (phrase: string) => phrase.replace(/(\d)([.,])(?=\d)/g, (_, digit, sign) => digit + (sign === "." ? "," : "."));
function said(it: string[], en = it): void {
  for (const [locale, phrases] of [["it", it.map(turn)], ["en", en]] as const) {
    const text = textOf(locale);
    for (const phrase of phrases) assert.ok(text.includes(phrase), `${locale}.mdx does not say "${phrase}"`);
  }
}
const round = (value: number, digits = 1) => value.toFixed(digits);

test("in the texts: the rules and the questions", () => {
  const { rounds } = forwards(BREAD, BREAD.cases[0]), checks = `${rounds} giri × ${BREAD.rules.length} regole = ${rounds * BREAD.rules.length} controlli`;
  said(["Sono la 2, la 3 e la 6, e da tre fatti arrivi a sei", checks, "Le domande possibili sono 8", "tutte le 256 combinazioni di sì e no: se ne fanno da 2 a 7, in media 3.2", "Bastano quattro «no»", "succede spesso: tre domande"],
    ["They are numbers 2, 3 and 6, and they take you from three facts to six", `${rounds} rounds × ${BREAD.rules.length} rules = ${rounds * BREAD.rules.length} checks`, "There are 8 possible questions", "all 256 combinations of yes and no: it asks from 2 to 7, and 3.2 on average", "Four “no” answers are enough", "happens often: three questions"]);
});

test("in the texts: the clues", () => {
  const { days, rainy, hit, alarm } = SKY, cells = (copied: number) => { const { rainy, dry, share } = twoSites(copied); return `| ${round(rainy, 0)} | ${round(dry, 0)} | ${round(100 * share)}% |`; };
  const one = factorOf(hit / alarm);
  close(rainy * hit, 160);
  said([`dove piove ${rainy} giorni su ${days}`, `«pioggia» ${100 * hit} volte su 100`, `per sbaglio ${100 * alarm} volte su 100`, `| Un sito solo ${cells(100)}`, `| Due, ognuno per conto suo ${cells(0)}`, `| Due, ma il secondo copia ${cells(100)}`, `L'indizio di un sito vale ${one}, due fanno ${round(combine(one, one), 3)}`, `vuol dire ${round(100 * twoSites(0).share)}%`, "crede 94.1% dove è vero 66.7%", "0.75 + 0.5 × 0.25 = 0.875"],
    [`where it rains on ${rainy} days out of ${days}`, `“rain” ${100 * hit} times out of 100`, `by mistake ${100 * alarm} times out of 100`, `| One site alone ${cells(100)}`, `| Two, each on its own ${cells(0)}`, `| Two, but the second copies ${cells(100)}`, `One site's clue is worth ${one}, two make ${round(combine(one, one), 3)}`, `that means ${round(100 * twoSites(0).share)}%`, "believes 94.1% where 66.7% is true", "0.75 + 0.5 × 0.25 = 0.875"]);
});

test("in the texts: the MYCIN trial", () => {
  const liked = LINES.filter(({ who }) => who.startsWith("faculty")).map(({ liked }) => liked), mean = liked.reduce((x, y) => x + y) / liked.length, program = LINES.findIndex(({ who }) => who === "mycin");
  assert.deepEqual([liked.length, LINES.length, Math.min(...liked), Math.max(...liked), "ABCDEFGHIJ"[program]], [5, 10, 34, 50, "E"]);
  const { liked: marks } = LINES[program], all = TRIAL.judgements, share = 100 * marks / all;
  assert.ok(LINES.every(({ who, liked }) => who === "mycin" || liked < marks));
  said([`È la riga E: ${marks} giudizi «accettabile» su ${all}, il ${share}%`, `fra 34 e 50, in media ${round(mean)}, il ${round(100 * mean / all)}%`, "è a 50: due giudizi di distanza"],
    [`It is line E: ${marks} “acceptable” verdicts out of ${all}, ${share}%`, `between 34 and 50, ${round(mean)} on average, or ${round(100 * mean / all)}%`, "is at 50: two verdicts away"]);
});

test("in the texts: the thousandth rule", () => {
  const [before, after] = [772, 6200], group = (n: number) => n.toLocaleString("en"), changed = after / 2;
  assert.equal(Math.round(after / before), 8);
  assert.ok(pairs(after) / pairs(before) > 64.5 && pairs(after) / pairs(before) < 65);
  assert.ok(changed / 250 > 12 && changed / 250 < 13);
  said([`| 1980 | ${before} | ${group(pairs(before))} |`, `| 1987 | ${after} | ${group(pairs(after))} |`, "sono 8 volte tante, le coppie quasi 65", `Sono circa ${changed}, più di 12 per ogni giorno di lavoro, se ne conti 250`, "Cambia 36 pacchi", "20 × 19 : 2 = 190. Con 10 regole erano 45", `la demo: ${PARCELS.length} pacchi`],
    [`| 1980 | ${before} | ${group(pairs(before))} |`, `| 1987 | ${group(after)} | ${group(pairs(after))} |`, "8 times as many rules, and almost 65 times as many pairs", `That is about ${group(changed)}, more than 12 for each working day if you count 250`, "It changes 36 parcels", "20 × 19 ÷ 2 = 190. With 10 rules there were 45", `the demo does: ${PARCELS.length} parcels`]);
});
