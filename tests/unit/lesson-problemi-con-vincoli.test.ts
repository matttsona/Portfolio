// The lesson "Problemi con vincoli": its calculations, and the numbers in its two texts against the code.
// The attempts were also counted by a second solver, written apart in Python; the timetables by OR-Tools.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import school from "../../src/contents/learn/lessons/problemi-con-vincoli/data/orario.json" with { type: "json" };
import { type Domains, type Problem, remove, run, search, sudoku } from "../../src/contents/learn/lessons/problemi-con-vincoli/model.ts";
import { attemptsOf, clashing, clues, colouring, EASY, fitting, HARD, isUnique, ITALY, randomMaps, removalsOf, SMALL, STRATEGIES } from "../../src/contents/learn/lessons/problemi-con-vincoli/samples.ts";
import { clash, daySets, gapsIn, insist, patience, type Request, timetable, weekOf } from "../../src/contents/learn/lessons/problemi-con-vincoli/timetable.ts";
// The counts that take too long for a test, made by the script beside them (counts-problemi-con-vincoli.ts).
import counts from "./counts-problemi-con-vincoli.json" with { type: "json" };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/problemi-con-vincoli/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
/** Whole numbers as each text writes them: Italian leaves four digits together. */
const it = (n: number) => (n < 10_000 ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, "."));
const en = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const total = (left: Domains) => left.reduce((sum, values) => sum + values.length, 0);
const attemptsIn = (problem: Problem) => STRATEGIES.map((how) => run(problem, how).attempts);

/** Rows, columns and squares, each number once: checked without the solver. */
function isSolved(boxes: readonly number[], clues: readonly number[]): boolean {
  const side = Math.sqrt(boxes.length), block = Math.sqrt(side), lines = Array.from({ length: side }, (_, i) => i);
  const groups = lines.flatMap((i) => [lines.map((j) => i * side + j), lines.map((j) => j * side + i), lines.map((j) => (Math.floor(i / block) * block + Math.floor(j / block)) * side + (i % block) * block + (j % block))]);
  return clues.every((value, box) => !value || boxes[box] === value) && groups.every((group) => new Set(group.map((box) => boxes[box])).size === side && group.every((box) => boxes[box] >= 1 && boxes[box] <= side));
}

test("the small sudoku: 29 attempts in order, 16 of them on two wrong roads, none after the removals", () => {
  assert.equal(SMALL, clues);
  assert.deepEqual(fitting(SMALL, 1), [1, 3]);
  assert.deepEqual(fitting(SMALL, 7), [4]);
  const attempts = attemptsOf(SMALL), last = attempts.at(-1)!;
  assert.deepEqual([attempts.length, last.road + 1, SMALL.filter((value) => !value).length, 4 ** 12], [29, 6, 12, 16_777_216]);
  assert.ok(isSolved(last.boxes, SMALL) && isUnique(SMALL));
  assert.deepEqual(last.boxes.slice(0, 4), [4, 1, 3, 2]);
  // The roads that begin with 1 and with 3: eight attempts each, and every one closes at row 2, column 4.
  const right = attempts.findIndex(({ box, value }) => box === 0 && value === 4), wrong = attempts.slice(0, right);
  assert.deepEqual([right, wrong.findIndex(({ box, value }) => box === 0 && value === 3)], [16, 8]);
  assert.deepEqual(wrong.filter(({ fits }) => !fits.length).map(({ next }) => next), [7, 7, 7, 7]);
  assert.equal(SMALL.slice(0, 7).filter((value) => !value).length, 5);
  assert.deepEqual(attemptsIn(sudoku(SMALL)), [29, 0, 12, 0]);
  said(["La prima riga è 4, 1, 3, 2", "Bastano 29 tentativi per 12 caselle", `4¹² = ${it(4 ** 12)}`, "spreca 16 tentativi", "riga 2, colonna 4, cinque caselle più avanti"],
    ["The first row is 4, 1, 3, 2", "It takes 29 attempts for 12 boxes", `4¹² = ${en(4 ** 12)}`, "wastes 16 attempts", "row 2, column 4, five boxes further on"]);
});

test("the removals: 52 values become 16, and a wrong number is found out once seven boxes have removed something", () => {
  const steps = removalsOf(SMALL);
  assert.deepEqual([total(steps[0].left), total(steps.at(-1)!.left)], [52, 16]);
  assert.ok(isSolved(steps.at(-1)!.left.map(([value]) => value), SMALL));
  for (const value of [1, 3]) {
    const tried = removalsOf(SMALL, { box: 0, value });
    assert.deepEqual([tried.length - 1, tried.at(-1)!.empty], [7, 7]);
    // Nine are looked at: two find nothing to remove, and the demo does not show them.
    const problem = sudoku(SMALL), domains = problem.domains.with(0, [value]);
    let looked = 0;
    remove(problem, domains, domains.flatMap((values, box) => (values.length === 1 ? [box] : [])), true, () => looked++);
    assert.equal(looked, 9);
  }
  said(["con 52 valori e si arriva a 16", "quando sette caselle hanno tolto qualcosa alle vicine", "Prima servivano otto tentativi"], ["with 52 values and end with 16", "once seven boxes have taken something from their neighbours", "Before, it took eight attempts"]);
  // Without the 3 the removals stop with something still to choose.
  const fewer = removalsOf(SMALL.with(SMALL.indexOf(3), 0)).at(-1)!;
  assert.ok(total(fewer.left) > 16 && fewer.empty === -1);
});

test("the removals on other rules, and what they cannot see", () => {
  const three = [1, 2, 3], rising: Problem = { domains: [three, three, three], near: [[1], [0, 2], [1]], agree: (box, value, other, its) => (box < other ? value < its : value > its) };
  for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) assert.deepEqual(remove(rising, rising.domains, order), [[1], [2], [3]]);
  // Three regions that all touch, two colours: every domain stays whole, and there is no solution.
  const knot = colouring(2, [[1, 2], [0, 2], [0, 1]]);
  assert.deepEqual(remove(knot, knot.domains, [0, 1, 2]), knot.domains);
  assert.equal(run(knot).solution, null);
  // Two boxes of a row with 1 and 2 only: the others keep them.
  const row = colouring(4, [[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]]);
  assert.deepEqual(remove(row, [[1, 2], [1, 2], [1, 2, 3, 4], [1, 2, 3, 4]], [0, 1, 2, 3])![2], [1, 2, 3, 4]);
  // More than one value left and yet a single solution.
  assert.ok(total(removalsOf(HARD).at(-1)!.left) > 81 && isUnique(HARD));
});

test("the two large sudokus: one solution each, and the attempts of the four ways", () => {
  for (const boxes of [EASY, HARD]) {
    assert.deepEqual(clashing(boxes), []);
    assert.equal(isUnique(boxes), true);
    assert.ok(isSolved(run(sudoku(boxes)).solution!, boxes));
  }
  const easy = attemptsIn(sudoku(EASY)), hard = attemptsIn(sudoku(HARD)), given = (boxes: number[]) => boxes.filter(Boolean).length;
  assert.deepEqual([easy, hard], [[794, 0, 51, 0], [276_363, 512, 595, 131]]);
  assert.deepEqual([given(EASY), given(HARD), 81 - given(HARD)], [30, 24, 57]);
  said([`${hard[3]} tentativi. In ordine e senza catena sono ${it(hard[0])}.`, "a catena, i tentativi sono zero", "30 indizi il facile, 24 il difficile", "può avere 57 caselle vuote"],
    [`${hard[3]} attempts. In order and without the chain they are ${en(hard[0])}.`, "with the chain, the attempts are zero", "30 clues the easy one, 24 the hard one", "can have 57 empty boxes"]);
  // Fewer attempts are not less work: how many times two values are compared.
  const [, chain, fewest] = STRATEGIES.map((how, i) => {
    const problem = sudoku(HARD);
    let compared = 0;
    if (i) run({ ...problem, agree: (...pair) => (compared++, problem.agree(...pair)) }, how);
    return compared;
  });
  said([`${hard[1]} contro ${hard[2]}. Però chiama \`agree\` ${it(chain)} volte contro ${it(fewest)}`], [`${hard[1]} against ${hard[2]}. But it calls \`agree\` ${en(chain)} times against ${en(fewest)}`]);
});

test("Italy: four patterns are enough, three are not, because of four regions", () => {
  assert.deepEqual([ITALY.regions.length, ITALY.borders.length], [20, 31]);
  assert.equal(run(colouring(3)).solution, null);
  const { solution, attempts } = run(colouring(4));
  assert.equal(attempts, 19);
  assert.ok(ITALY.borders.every(([a, b]) => solution![a] !== solution![b]));
  const touch = (a: number, b: number) => ITALY.borders.some(([c, d]) => (a === c && b === d) || (a === d && b === c)), all = ITALY.regions.map((_, i) => i);
  const knots = all.flatMap((a) => all.filter((b) => b > a).flatMap((b) => all.filter((c) => c > b).flatMap((c) => all.filter((d) => d > c).map((d) => [a, b, c, d])))).filter((four) => four.every((a) => four.every((b) => a === b || touch(a, b))));
  assert.deepEqual(knots.map((four) => four.map((i) => ITALY.regions[i].name)), [["Toscana", "Umbria", "Marche", "Lazio"]]);
  assert.deepEqual(all.filter((a) => !all.some((b) => touch(a, b))).map((i) => ITALY.regions[i].name), ["Sicilia", "Sardegna"]);
});

test("how many fillings", () => {
  assert.deepEqual([(4 ** 20 / 1e9).toFixed(0), String(9n ** 57n).length, (9 ** 57 / 1e54).toFixed(2)], ["1100", 55, "2.47"]);
  const times = 9 ** 57 / 1.33e50;
  assert.ok(times > 18_000 && times < 20_000);
  said(["circa 1.100 miliardi", "circa 2,5 × 10⁵⁴", "quasi ventimila volte meno", "3 × 3 × 3 × 3 = 81"], ["about 1,100 billion", "about 2.5 × 10⁵⁴", "almost twenty thousand times fewer", "3 × 3 × 3 × 3 = 81"]);
  const pairs = sudoku(HARD).near.reduce((sum, near) => sum + near.length, 0) / 2;
  assert.deepEqual([pairs, pairs * 9 ** 3, 57 * 81 * 9], [810, 590_490, 41_553]);
  said(["81 × 20 / 2 = 810", it(pairs * 729), `57 × 81 × 9 = ${it(41_553)}`], ["81 × 20 / 2 = 810", en(pairs * 729), `57 × 81 × 9 = ${en(41_553)}`]);
});

/** The rules of the school, checked on the week itself. */
function isGood(week: number[][][], requests: readonly Request[]): boolean {
  const { subjects, classes, days, hours } = school;
  for (let d = 0; d < days; d++) {
    for (let c = 0; c < classes; c++) if (new Set(week[c][d]).size < hours) return false;
    for (let h = 0; h < hours; h++) {
      const now = week.map((group) => group[d][h]);
      if (new Set(now).size < classes || now.filter((s) => "room" in subjects[s]).length > 1) return false;
      if (now.some((subject) => requests.some((request) => request.subject === subject && request.day === d))) return false;
    }
  }
  return week.every((group) => subjects.every(({ hours: n }, s) => group.flat().filter((subject) => subject === s).length === n));
}

test("the timetable: the attempts, all the requests alone and in pairs", () => {
  const problem = timetable(school);
  assert.deepEqual([problem.domains.length, daySets(5, 3).length], [60, 10]);
  const [order, chain, fewest, both] = STRATEGIES.map((how, i) => run(problem, how, i ? Infinity : 100_000));
  // In order: no answer here, nor at the 2,000,000 the text tells (that long only in the script).
  assert.deepEqual([order.solution, order.over, counts.inOrder], [null, false, { attempts: 2_000_000, over: false }]);
  assert.deepEqual([chain.attempts, fewest.attempts, both.attempts], [51_786, 290, 96]);
  const found = insist(problem), week = weekOf(school, found.solution!);
  assert.deepEqual([found.attempts, gapsIn(school, week)], [96, 2]);
  assert.ok(isGood(week, []));
  said([`| A catena | 512 | 21 | ${it(chain.attempts)} |`, "| Meno valori | 595 | 105 | 290 |", "| Tutte e due | 131 | 21 | 96 |", "| In ordine | 276.363 | 333 | oltre 2.000.000 |", "quello senza richieste ha 2 ore buche"],
    [`| Chain | 512 | 21 | ${en(chain.attempts)} |`, "| Fewest first | 595 | 105 | 290 |", "| Both | 131 | 21 | 96 |", "| In order | 276,363 | 333 | over 2,000,000 |", "the one with no requests has 2 gap hours"]);
  assert.deepEqual(attemptsIn(colouring(3)), [333, 21, 105, 21]);

  const all: Request[] = school.subjects.flatMap((_, subject) => [0, 1, 2, 3, 4].map((day) => ({ subject, day })));
  for (const request of all) assert.ok(isGood(weekOf(school, insist(timetable(school, [request])).solution!), [request]));
  const pairs = all.flatMap((a, i) => all.slice(i + 1).map((b) => [a, b])), never = pairs.filter((pair) => {
    const { solution, over } = insist(timetable(school, pair));
    assert.ok(over);
    if (solution) assert.ok(isGood(weekOf(school, solution), pair));
    return !solution;
  });
  assert.deepEqual([all.length, pairs.length, never.length], [25, 300, 35]);
  // Of two teachers: any two of Italian, maths and English, off on the same day.
  const two = never.filter(([a, b]) => a.subject !== b.subject);
  assert.equal(two.length, 15);
  assert.ok(two.every(([a, b]) => a.day === b.day && [a, b].every(({ subject }) => [0, 1, 4].includes(subject))));
  said(["tutte e 25", "Delle 300 coppie, 35 sono impossibili", "limite di 10.000 tentativi"], ["all 25", "Of the 300 pairs, 35 are impossible", "limit of 10,000 attempts"]);
  // A third request that has nothing to do with it stays out.
  const monday = [{ subject: 0, day: 0 }, { subject: 1, day: 0 }];
  assert.deepEqual(clash(school, [{ subject: 2, day: 2 }, ...monday]), monday);
  assert.equal(clash(school, [monday[0]]), null);
});

test("starting again: many short searches, a long one now and then, and a limit that is said", () => {
  assert.deepEqual(Array.from({ length: 15 }, (_, i) => patience(i + 1)), [1, 1, 2, 1, 1, 2, 4, 1, 1, 2, 1, 1, 2, 4, 8]);
  said(["dopo 100 tentativi senza risposta ricomincia", "Le attese seguenti sono 100, 200, 100, 100, 200, 400"], ["after 100 attempts without an answer it starts again", "The next waits are 100, 200, 100, 100, 200, 400"]);
  // The groups of requests that once needed luck; every set of three and of four is in the script.
  const [, , , three, four] = counts.requests, setOf = (names: string[]) => names.map((name): Request => ({ subject: +name[0], day: +name[1] }));
  for (const names of [["01", "30", "32"], ["01", "32", "33"], ["03", "31", "34"], ["04", "32", "33"]]) assert.ok(isGood(weekOf(school, insist(timetable(school, setOf(names))).solution!), setOf(names)));
  assert.deepEqual([three.sets, three.impossible, three.unknown.length], [2300, 700, 0]);
  assert.deepEqual([four.sets, four.impossible, four.unknown.length], [12_650, 6500, 16]);
  // (Which of these 16 have a timetable was asked of OR-Tools: 6, and it finds 6510 of the 12,650 impossible.)
  for (const names of four.unknown) assert.deepEqual(insist(timetable(school, setOf(names.split(" ")))), { solution: null, attempts: 10_000, over: false });
  said(["Fino a tre richieste la macchina dà sempre una risposta", `succede con ${four.unknown.length} gruppi su ${it(four.sets)}`, "per 6 di quei 16 un orario c'è"], ["Up to three requests the machine always has an answer", `it happens with ${four.unknown.length} groups out of ${en(four.sets)}`, "for 6 of those 16 there is a timetable"]);
});

test("the same school described in another way: a box for each lesson, with its hour", () => {
  const { classes, days, hours, subjects } = school;
  const lessons = Array.from({ length: classes }, (_, group) => subjects.flatMap(({ hours: n, room }, subject) => Array.from({ length: n }, () => ({ group, subject, room })))).flat();
  const slots = Array.from({ length: days * hours }, (_, slot) => slot), dayOf = (slot: number) => Math.floor(slot / hours);
  const problem: Problem = {
    domains: lessons.map(() => slots),
    near: lessons.map((a, i) => lessons.flatMap((b, j) => (i !== j && (a.group === b.group || a.subject === b.subject || (a.room !== undefined && a.room === b.room)) ? [j] : []))),
    agree: (a, slot, b, its) => (lessons[a].group === lessons[b].group && lessons[a].subject === lessons[b].subject ? dayOf(slot) !== dayOf(its) : slot !== its),
  };
  const { attempts, solution } = run(problem);
  assert.ok(solution);
  said([`chiede ${it(attempts)} tentativi invece di 96`], [`takes ${en(attempts)} attempts instead of 96`]);
});

test("maps at random: easy, hard, easy", () => {
  // (The row of 4.4 takes ten seconds: here its first twenty draws, in the script all of them.)
  assert.deepEqual(randomMaps(100, 4.4, 20), counts.random.first20);
  const found = [2, 4.4, 6, 8].map((borders) => (borders === 4.4 ? counts.random.all : randomMaps(100, borders)));
  assert.deepEqual(found.map(({ yes, median }) => [yes, median]), [[200, 91], [109, 849], [0, 141], [0, 33]]);
  found.forEach(({ yes, median }, i) => said([`| ${["2", "4,4", "6", "8"][i]} | ${yes} su 200 | ${median} |`], [`| ${["2", "4.4", "6", "8"][i]} | ${yes} out of 200 | ${median} |`]));
});

test("a search that is stopped says so, and one that ends has looked at every road", () => {
  assert.deepEqual(run(sudoku(HARD), STRATEGIES[0], 1000), { solution: null, attempts: 1000, over: false });
  assert.equal(isUnique(Array(81).fill(0)), false);
  // All the full grids of side 4, by the four ways.
  for (const how of STRATEGIES) assert.equal([...search(sudoku(Array(16).fill(0)), how)].filter(({ solved }) => solved).length, 288);
});

test("both texts have the same exercises, demos and sections", () => {
  const parts = (locale: string, sign: RegExp) => [...readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/problemi-con-vincoli/${locale}.mdx`), "utf-8").matchAll(sign)].map(([, id]) => id);
  for (const sign of [/<Exercise\s+id="([^"]+)"/g, /<Demo id="([^"]+)"/g, /region="([^"]+)"/g, /\{ id: "([^"]+)"/g, /answer=\{(\d+)\}/g, /<(?:Term|Concept) id="([^"]+)"/g]) assert.deepEqual(parts("it", sign), parts("en", sign));
  assert.equal(parts("it", /^(## )/gm).length, parts("en", /^(## )/gm).length);
});
