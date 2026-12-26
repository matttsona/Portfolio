// The lesson "Lo stesso orario in tre modi": its three ways, and the numbers in its two texts against the code. The counts
// that take minutes are in counts-un-orario-in-tre-modi.json, written by the program beside it: here a part is done again.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import before from "../../src/contents/learn/lessons/problemi-con-vincoli/data/orario.json" with { type: "json" };
import minima from "../../src/contents/learn/lessons/un-orario-in-tre-modi/data/minimi.json" with { type: "json" };
import { CHANCE, clashes, factsOf, goalsOf, hardest, keep, lessonsOf, people, SIZE } from "../../src/contents/learn/lessons/un-orario-in-tre-modi/model.ts";
import { again, byConstraints, byGenetic, byProlog, CASES, changedFrom, evolved, faultsIn, FIRST, gapsOf, HOURS, mended, mixed, PLAIN, repairing, ruleIn, runTo, SCHOOLS, SMALL_REQUESTS, walk, WEIGHT, wishing } from "../../src/contents/learn/lessons/un-orario-in-tre-modi/samples.ts";
import { NAMES } from "../../src/contents/learn/lessons/un-orario-in-tre-modi/words.ts";
import { insist, timetable } from "../../src/scripts/learn/kit/constraints/timetable.ts";
import { draws } from "../../src/scripts/learn/kit/genetic.ts";
import counts from "./counts-un-orario-in-tre-modi.json" with { type: "json" };
import { countProlog } from "./prolog-steps.ts";

const { small, medium, large } = SCHOOLS;
const raw = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/un-orario-in-tre-modi/${locale}.mdx`), "utf-8");
const textOf = (locale: string) => raw(locale).replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
const it = (n: number) => (n < 10_000 ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, "."));
const en = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const sum = (all: readonly number[]) => all.reduce((total, one) => total + one, 0);
const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1));
const stringsOf = ({ days, hours, subjects }: typeof small) => factorial(days * hours) / subjects.reduce((all, subject) => all * factorial(subject.hours), 1);
/** The settings of the race: the small school has its two requests, the others none. */
const RACE = [["small", SMALL_REQUESTS], ["medium", []], ["large", []]] as const;

test("the schools: the medium one is that of the lesson before", () => {
  const { classes, days, hours, subjects } = medium;
  assert.deepEqual({ classes, days, hours, subjects }, { classes: before.classes, days: before.days, hours: before.hours, subjects: before.subjects });
  for (const { days, hours, subjects } of [small, medium, large]) assert.equal(sum(subjects.map((subject) => subject.hours)), days * hours);
  assert.deepEqual([large.classes, large.days, large.hours, large.subjects.length], [5, 5, 5, 8]);
  said(["cinque classi, cinque giorni di cinque ore e otto materie"], ["five classes, five days of five hours and eight subjects"]);
});

test("the small school: 32 timetables among 32,400 strings, and the one of the exercise", () => {
  assert.equal(stringsOf(small) ** 2, 32_400);
  assert.equal(stringsOf(medium), 94_594_500);
  assert.ok(94_594_500 ** 3 > 800_000e18);
  const rows: number[][] = [], fill = (row: number[], left: number[]) => (row.length === 6 ? void rows.push(row) : left.forEach((n, s) => n && fill([...row, s], left.with(s, n - 1))));
  fill([], small.subjects.map(({ hours }) => hours));
  assert.equal(rows.length, 180);
  const good = rows.flatMap((a) => rows.map((b) => [...a, ...b])).filter((genes) => !clashes(small, genes, SMALL_REQUESTS));
  assert.equal(good.length, 32);
  assert.ok(good.some((genes) => genes.join() === [1, 2, 0, 1, 0, 3, 2, 1, 1, 0, 3, 0].join()));
  said(["Gli orari giusti sono 32", "180 × 180 = 32.400. Solo 32 sono", "94.594.500 × 94.594.500 × 94.594.500: più di 800.000 miliardi di miliardi", "1A: matematica, scienze, italiano, matematica, italiano, tecnologia. 1B: scienze, matematica, matematica, italiano, tecnologia, italiano"],
    ["There are 32 correct timetables", "180 × 180 = 32,400. Only 32 have", "94,594,500 × 94,594,500 × 94,594,500: more than 800,000 billion billion", "1A: maths, science, Italian, maths, Italian, technology. 1B: science, maths, maths, Italian, technology, Italian"]);
});

test("the Prolog program of the texts is the one that runs", () => {
  for (const locale of ["it", "en"] as const) {
    const goals = goalsOf(small, SMALL_REQUESTS, NAMES[locale]), text = raw(locale);
    assert.ok(text.includes(`${factsOf(small, NAMES[locale]).join("\n")}\n\n?- ${goals.slice(0, 3).map((some) => some.join(", ")).join(",\n   ")}, …`));
    const kinds = (["teacher", "room", "day", "home", "hours"] as const).map((kind) => ruleIn(small, SMALL_REQUESTS, kind, goals).goals);
    assert.deepEqual([goals.flat().length, kinds, goals.flat().length - sum(kinds)], [62, [10, 2, 4, 8, 12], 26]);
  }
  said(["Gli obiettivi sono 62", "Sono 26 obiettivi"], ["There are 62 goals", "in the same hour: 26 goals"]);
});

test("the clashes, counted by the lesson's code and one by one", () => {
  const random = draws(9);
  for (const school of [small, medium, large]) for (let k = 0; k < 60; k++) {
    const requests = k % 2 ? [{ subject: 0, day: 0 }, { subject: 3, day: 2 }] : [], genes = people(school, () => 0, random).create();
    assert.equal(clashes(school, genes, requests), faultsIn(school, genes, requests).length);
  }
  // A child still has the right hours of every subject, class by class.
  const { create, cross, mutate } = people(medium, () => 0, random), sorted = (genes: number[]) => [0, 15, 30].map((from) => genes.slice(from, from + 15).sort().join());
  for (let k = 0; k < 200; k++) assert.deepEqual(sorted(mutate(cross(create(), create()))), sorted(create()));
  assert.deepEqual([SIZE, CHANCE], [30, 0.9]);
  said(["`CHANCE` è 0,9", "La popolazione è di 30 stringhe", "30 + 4 × 29 = 146"], ["`CHANCE` is 0.9", "The population has 30 strings", "30 + 4 × 29 = 146"]);
});

test("the three ways step by step, and what a step of each costs", () => {
  for (const way of ["prolog", "constraints", "genetic"] as const) for (const seed of seeds(20)) {
    const last = [...walk(way, seed)].at(-1)!;
    assert.equal(last.end, "found");
    assert.equal(clashes(small, last.genes, SMALL_REQUESTS), 0);
  }
  assert.equal([...walk("genetic", 3)].at(-1)!.work, 146);
  // (On average over 200 draws; the first ones again.)
  assert.deepEqual(counts.compared, { medium: 199, large: 562 });
  let asked = 0, attempts = 0;
  for (const seed of seeds(20)) {
    const problem = mixed(timetable(medium), draws(seed));
    attempts += insist({ ...problem, agree: (...all) => (asked++, problem.agree(...all)) }, 100, 2000, seed).attempts;
  }
  assert.ok(Math.abs(asked / attempts - 200) < 20);
  // The pairs a string is looked at for: two hours of a day, two classes at an hour.
  const pairs = 3 * 5 * 3 + 15 * 3;
  assert.equal(pairs, 90);
  said(["ne chiede in media circa 200. Una prova ne chiede 90", "circa 200 confronti contro 90", `con 1741 prove, ${it(1741 * pairs)} confronti`], ["takes about 200 on average. A try takes 90", "about 200 comparisons against 90", `with 1,741 tries, ${en(1741 * pairs)} comparisons`]);
});

test("Prolog's steps counted quickly are those of the engine", () => {
  const engine = (school: typeof small, requests: readonly { subject: number; day: number }[], seed?: number) => runTo(byProlog(school, requests, seed === undefined ? undefined : draws(seed)), 20_000);
  for (const [school, requests, seed] of [[small, SMALL_REQUESTS, undefined], [small, SMALL_REQUESTS, 1], [small, SMALL_REQUESTS, 2], [small, CASES.small.requests, undefined], [medium, [], 3], [medium, [], 5]] as const) {
    const { work, end } = engine(school, requests, seed), quick = countProlog(school, requests, 20_000, seed);
    assert.deepEqual([work, end === "found"], [quick.work, quick.found]);
  }
  assert.equal(goalsOf(medium, [], PLAIN).flat().length, 510);
});

test("the race: the table of the texts, and its first draws done again", () => {
  assert.deepEqual(counts.limits, { prolog: 1_000_000, constraints: 200_000, genetic: 1_000_000 });
  for (const [name, requests] of RACE) {
    const school = SCHOOLS[name], { prolog, constraints, genetic } = counts.race[name];
    if (name !== "large") {
      assert.deepEqual(seeds(5).map((seed) => countProlog(school, requests, 1_000_000, seed).work), prolog.first);
      assert.deepEqual(seeds(5).map((seed) => runTo(byConstraints(school, requests, seed), 200_000).work), constraints.first);
    }
    assert.deepEqual(seeds(5).map((seed) => runTo(byGenetic(school, requests, seed), 1_000_000).work), genetic.first);
  }
  // Prolog on the medium school: many more draws, because 200 are not enough for its median.
  const { many } = counts;
  assert.deepEqual([many.draws, many.found, many.middle, many.batches.least, many.batches.most], [20_000, 20_000, 35_577, 11_798, 132_129]);
  assert.deepEqual(many.first, counts.race.medium.prolog.first);
  const row = (write: (n: number) => string, name: "small" | "medium") => (["prolog", "constraints", "genetic"] as const).map((way) => {
    const { draws, found, least, middle, most } = counts.race[name][way];
    assert.deepEqual([draws, found], [200, 200]);
    if (name === "medium" && way === "prolog") return `${write(many.middle!)}<br />${write(many.least!)}–${write(many.most!)}`;
    return `${write(middle!)}<br />${write(least!)}–${write(most!)}`;
  }).join(" | ");
  const { prolog, constraints, genetic } = counts.race.large;
  assert.deepEqual([prolog.found, constraints.found, genetic.found, genetic.draws], [0, 11, 100, 100]);
  const last = (write: (n: number) => string) => `${write(genetic.middle!)}<br />${write(genetic.least!)}–${write(genetic.most!)} |`;
  said([`| Piccola | ${row(it, "small")} |`, `| Media | ${row(it, "medium")} |`, `| Grande | trovato 0 su 100 | trovato 11 su 100 | ${last(it)}`, "in 20.000 sorteggi nostri va da 3203 a 444.840 passi, più di cento volte tanto", "i sorteggi sono 20.000", "la mediana va da 11.798 a 132.129", "144 tentativi per i vincoli, 1741 prove"],
    [`| Small | ${row(en, "small")} |`, `| Medium | ${row(en, "medium")} |`, `| Large | found 0 in 100 | found 11 in 100 | ${last(en)}`, "in 20,000 draws of ours it goes from 3,203 to 444,840 steps, over a hundred times as many", "got 20,000 draws", "the median goes from 11,798 to 132,129", "144 attempts for the constraints, 1,741 tries"]);
  const { small: little, medium: middle } = counts.race;
  assert.deepEqual([Math.round(many.middle! / little.prolog.middle!), middle.constraints.middle! / little.constraints.middle!, Math.floor(many.most! / many.least!)], [185, 36, 138]);
  said(["Prolog fa circa 185 volte più passi", "36 volte più tentativi", "di più di cento volte"], ["Prolog takes about 185 times as many steps", "36 times as many attempts", "over a hundred times."]);
});

test("the constraints that remember: another box first, and the ranking of the large school changes", () => {
  assert.deepEqual([hardest([[1], [1, 2], [1, 2, 3, 4]], [0, 0, 0]), hardest([[1], [1, 2], [1, 2, 3, 4]], [9, 0, 2]), hardest([[1], [2]], [5, 0])], [1, 2, -1]);
  const { small: little, medium: middle, large: big } = counts.race, summary = ({ draws, found, least, middle, most }: typeof big.recalling) => [draws, found, middle, least, most];
  assert.deepEqual(summary(big.recalling), [100, 100, 2532, 773, 23_353]);
  assert.deepEqual([summary(middle.recalling), summary(little.recalling)], [[200, 200, 139, 32, 672], [200, 200, 4, 4, 5]]);
  for (const [name, requests] of RACE) assert.deepEqual(seeds(5).map((seed) => {
    const { work, genes, end } = runTo(byConstraints(SCHOOLS[name], requests, seed, true), 200_000);
    assert.deepEqual([end, clashes(SCHOOLS[name], genes, requests)], ["found", 0]);
    return work;
  }), counts.race[name].recalling.first);
  // It proves the same things, and is stopped by the laboratory too.
  const { small: none, friday, monday, room } = counts.cases;
  assert.deepEqual([none.recalling, friday.recalling, monday.recalling, room.recalling], [{ work: 0, end: "none" }, { work: 38, end: "found" }, { work: 3, end: "none" }, { work: 200_000, end: null }]);
  said(["trovano l'orario 100 volte su 100. La mediana è 2532 tentativi (da 773 a 23.353)", "neanche con la memoria"], ["find the timetable 100 times out of 100. The median is 2,532 attempts (773 to 23,353)", "even with the memory"]);
});

test("the four questions: who proves, who finds, who does not know", () => {
  const { small: little, friday, monday, room } = counts.cases, all = (left: number[]) => sum(left);
  for (const [name, { school, requests }] of Object.entries(CASES)) {
    const { work, end } = counts.cases[name as keyof typeof CASES].constraints;
    if (name === "room") continue;
    const now = runTo(byConstraints(SCHOOLS[school], requests), 200_000);
    assert.deepEqual([now.work, now.end], [work, end]);
  }
  assert.deepEqual([little.constraints, friday.constraints, monday.constraints, room.constraints], [{ work: 0, end: "none" }, { work: 39, end: "found" }, { work: 3, end: "none" }, { work: 200_000, end: null }]);
  assert.deepEqual([little.prolog, friday.prolog.work, friday.prolog.found, counts.monday], [{ work: 1612, found: false, over: true }, 17_383_616, true, { work: 94_885_285_341, found: false, over: true }]);
  assert.deepEqual([friday.genetic.found, friday.genetic.left, all(friday.genetic.left)], [63, [63, 82, 45, 10, 0, 0], 200]);
  assert.deepEqual([monday.genetic.left, little.genetic.left], [[0, 0, 0, 179, 21, 0], [0, 0, 200, 0, 0, 0]]);
  // In the demo the first draws of the genetic algorithm do as its counts say.
  assert.ok(seeds(12).some((seed) => runTo(byGenetic(medium, CASES.friday.requests, seed), 20_000).end));
  assert.ok(seeds(5).every((seed) => [3, 4].includes(runTo(byGenetic(medium, CASES.monday.requests, seed), 20_000).best!)));
  said(["in 3 tentativi", "a 3 o 4 scontri e resta lì, in tutti i nostri 200 sorteggi", "lo trova 63 volte su 200. Le altre 137", "in 1612 passi", "dopo 17.383.616 passi", "dopo 200.000 tentativi non lo sa ancora", "82 sorteggi su 200 si sono fermati proprio a uno scontro", "dopo quasi 95 miliardi di passi", "fanno 12 ore, e in tre giorni ce ne sono 9"],
    ["in 3 attempts", "to 3 or 4 clashes and stays there, in all of our 200 draws", "finds it 63 times out of 200. The other 137", "in 1,612 steps", "after 17,383,616 steps", "After 200,000 attempts our solver still does not know", "82 draws out of 200 stopped at exactly one clash", "after nearly 95 billion steps", "make 12 hours, and three days have 9"]);
  const lab = (school: typeof small) => school.classes * sum(school.subjects.filter(({ room }) => room).map(({ hours }) => hours));
  assert.deepEqual([lab(medium), 3 * medium.hours, lab(large), large.days * large.hours, 4 * large.hours, 3 * large.hours], [12, 9, 20, 25, 20, 15]);
});

test("gap hours: not asked, as a rule, in the cost", () => {
  const { wishes, asRule, unasked } = counts;
  assert.deepEqual([unasked.none, unasked.least, unasked.most, asRule.found, asRule.middle], [2, 0, 6, 200, 137]);
  assert.deepEqual(wishes.map(({ weight, valid, none }) => [weight, valid, none]), [[0, 0, 0], [1, 127, 117], [2, 186, 131], [5, 194, 118], [10, 195, 114]]);
  const end = (how: "none" | "rule" | "score", weight: number, seed: number) => runTo(wishing(how, weight, seed), how === "score" ? 5000 : 20_000).genes, both = (genes: number[]) => [clashes(medium, genes), gapsOf(medium, genes)];
  assert.deepEqual(both(end("score", 1, 1)), [0, 0]);
  for (const seed of seeds(20)) {
    assert.deepEqual(both(end("rule", 0, seed)), [0, 0]);
    assert.equal(both(end("none", 0, seed))[0], 0);
    assert.ok(both(end("score", 0, seed))[0] > 0);
  }
  const lines = { it: "Gli orari senza scontri sono 127 con il peso 1, 186 con 2, 194 con 5 e 195 con 10.", en: "Over 200 draws, the timetables with no clashes are 127 with weight 1, 186 with 2, 194 with 5 and 195 with 10." };
  said([lines.it, "fra 114 e 131", "vanno da 0 a 6, e sono zero solo 2 volte su 200", "200 su 200, con una mediana di 137 tentativi"], [lines.en, "between 114 and 131", "go from 0 to 6, and they are zero only 2 times out of 200", "200 out of 200, with a median of 137 attempts"]);
});

test("the change at the last moment: how many hours move, against the least", () => {
  const every = Array.from({ length: 25 }, (_, i) => ({ subject: Math.floor(i / 5), day: i % 5 })), least = minima.least.flat(), moved = { again: 0, mended: 0 };
  assert.equal(clashes(medium, FIRST.slice(0, HOURS)), 0);
  every.forEach((request, i) => {
    const { again: scratch, mended: old, evolved: lives } = counts.repairs[i], now = [again(request), mended(request)].map(({ solution }) => solution!.slice(0, HOURS));
    for (const genes of now) assert.equal(clashes(medium, genes, [request]), 0);
    assert.deepEqual(now.map((genes) => changedFrom(genes).length), [scratch, old]);
    assert.ok([scratch, old, ...lives.filter((n) => n !== null)].every((n) => n >= least[i]));
    moved.again += scratch;
    moved.mended += old;
  });
  const lives = counts.repairs.flatMap(({ evolved }, i) => evolved.map((n) => (n === null ? null : n - least[i]))), valid = lives.filter((n) => n !== null);
  assert.deepEqual([Math.round(moved.again / 25), Math.round(moved.mended / 25), sum(least) / 25, counts.repairs.filter(({ mended }, i) => mended === least[i]).length], [19, 11, 4.84, 8]);
  assert.deepEqual([valid.length, lives.length, Math.round((10 * sum(valid)) / valid.length) / 10, counts.repairs[2].evolved.filter((n) => n !== null).length], [345, 500, 0.3, 0]);
  assert.deepEqual([least[15], least[20], least[11], counts.repairs[11].again, WEIGHT], [0, 0, 0, 19, 8]);
  // The demo opens where the old timetable helps most, and says so when it does not: 5 requests of the 25.
  assert.deepEqual([changedFrom(again(every[8]).solution!).length, changedFrom(mended(every[8]).solution!).length, least[8]], [16, 2, 2]);
  assert.deepEqual([every.filter((request) => mended(request).gaveUp).length, mended(every[0]).gaveUp, mended(every[8]).gaveUp], [5, true, false]);
  // Where clashes are left its sentence says how many hours a correct one changes: always more than one.
  every.forEach((_, i) => counts.repairs[i].evolved.includes(null) && assert.ok(least[i] > 1));
  // (What the demo runs is what was counted.)
  assert.equal(changedFrom(runTo(repairing("evolved", every[0], 1), 20_000).genes).length, counts.repairs[0].evolved[0]);
  assert.equal(changedFrom(runTo(evolved(every[11], 1), 20_000).genes).length, 0);
  assert.deepEqual(keep([[0, 1, 2], [0, 2]], [2, 1]), [[2, 0, 1], [0, 2]]);
  said(["cambia 19 ore su 45, «Prima il vecchio» 11", "è 4,8", "lo raggiunge 8 volte su 25", "in media 0,3 ore in più. Ma riesce 345 volte su 500", "italiano a casa mercoledì, 0 su 20", "scienze martedì cambia 19 ore"],
    ["changes 19 hours out of 45, “Old first” 11", "is 4.8", "reaches it 8 times out of 25", "0.3 hours more on average. But it succeeds 345 times out of 500", "Italian at home on Wednesday, 0 out of 20", "changes 19 hours for science on Tuesday"]);
});

test("the sheet: the worst cases, the memory, and Prolog with the subjects in another order", () => {
  const values = sum(timetable(medium).domains.map(({ length }) => length)), boxes = timetable(medium).domains.length;
  assert.deepEqual([lessonsOf(medium).length, boxes, values, 2 * SIZE * HOURS], [45, 60, 345, 2700]);
  const orders = (all: number[]): number[][] => (all.length < 2 ? [all] : all.flatMap((one, i) => orders(all.toSpliced(i, 1)).map((rest) => [one, ...rest])));
  const work = orders([0, 1, 2, 3, 4]).map((order) => countProlog({ ...medium, subjects: order.map((s) => medium.subjects[s]) }, [], 2_000_000)).map(({ work, found }) => (assert.ok(found), work));
  assert.deepEqual([Math.min(...work), Math.max(...work)], [5680, 715_867]);
  said([`${boxes} caselle × ${values} valori = ${it(boxes * values)} numeri`, "2700 numeri", "15⁴⁵", "Prolog va da 5680 a 715.867 passi"], [`${boxes} boxes × ${values} values = ${en(boxes * values)} numbers`, "2,700 numbers", "15⁴⁵", "Prolog goes from 5,680 to 715,867 steps"]);
});

test("the two texts have the same parts and the same Python", () => {
  const parts = (locale: string, sign: RegExp) => [...raw(locale).matchAll(sign)].map((found) => found[1]);
  for (const sign of [/<Demo id="([^"]+)"/g, /<Exercise\s+id="([^"]+)"/g, /<CodePanel demo="[^"]+" [^>]*region="([^"]+)"/g, /answer=\{([^}]+)\}/g, /^(#{2,3}) /gm, /<Library [^>]*url="([^"]+)"/g, /```python\n([^`]+)```/g]) {
    assert.ok(parts("it", sign).length);
    assert.deepEqual(parts("it", sign), parts("en", sign));
  }
  assert.ok(raw("it").includes("# shut on Monday and Tuesday INFEASIBLE\n# fewest gap hours OPTIMAL 0.0\n```"));
});
