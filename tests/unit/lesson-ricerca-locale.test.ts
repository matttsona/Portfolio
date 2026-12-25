// The lesson "Ricerca locale e algoritmi genetici": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import race from "../../src/contents/learn/lessons/ricerca-locale/data/race.json" with { type: "json" };
import { accept, anneal, bestOf, changeOf, cutCross, descend, draws, evolve, lengthOf, movesOf, orderCross, shuffled, turn, upTo } from "../../src/contents/learn/lessons/ricerca-locale/model.ts";
import { type Method, run } from "../../src/contents/learn/lessons/ricerca-locale/race.ts";
import { ALPHABET, attacks, BEST, BEST_110, cool, DEEPEST, descents, FRAMES, GENERATIONS, isPit, KM, live, MAPS, NAMES, nextMove, PARENTS, PLACES, plain, queens, SEA, settle, sink } from "../../src/contents/learn/lessons/ricerca-locale/samples.ts";

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const raw = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/ricerca-locale/${locale}.mdx`), "utf-8");
const textOf = (locale: string) => raw(locale).replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
/** Whole numbers as each text writes them: Italian leaves four digits together. */
const it = (n: number | bigint) => (n < 10_000 ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, "."));
const en = (n: number | bigint) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const middle = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];
const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const count = <T>(all: readonly T[], yes: (one: T) => boolean) => all.filter(yes).length;

/** The shortest round trips, from two exact methods outside this repository: Held and Karp's table (20 cities), and
 * whole-number programming with a cut for every loop left apart (20 and 110). Here: that they are as long as said. */
const SHORTEST = {
  few: [0, 9, 5, 11, 14, 2, 6, 12, 4, 15, 13, 7, 3, 8, 16, 1, 10, 17, 19, 18],
  many: [0, 20, 32, 78, 90, 24, 80, 56, 107, 28, 25, 30, 47, 18, 92, 55, 9, 95, 3, 10, 36, 76, 86, 8, 60, 23, 12, 21, 43, 38, 46, 84, 109, 94, 82, 44, 26, 71, 93, 6, 33, 52, 2, 70, 83, 37, 79, 85, 34, 15, 58, 81, 67, 53, 106, 108, 65, 103, 98, 99, 40, 101, 75, 11, 16, 97, 91, 48, 13, 17, 29, 72, 50, 68, 57, 59, 27, 102, 104, 4, 14, 61, 105, 1, 7, 100, 31, 42, 88, 39, 45, 54, 49, 73, 51, 74, 77, 35, 89, 5, 69, 41, 63, 87, 62, 64, 22, 19, 96, 66],
};

test("the sea floor: six pits, the deepest reached from 9 places", () => {
  const places = SEA.map((_, x) => x);
  assert.deepEqual([SEA.length, count(places, isPit), DEEPEST, SEA[DEEPEST], count(places, (x) => sink(x) === DEEPEST)], [48, 6, 15, 224, 9]);
  assert.ok(PLACES.every((x) => !isPit(x)));
  said(["a 1500 metri dalla riva, profondo 224 m. Le fosse sono sei", "da 9 punti di partenza su 48. Dagli altri 39"], ["1500 metres from the shore, 224 m deep. There are six pits", "from 9 starting places out of 48. From the other 39"]);
});

test("how many trips, and the shortest", () => {
  const factorial = (n: number): bigint => (n < 2 ? 1n : BigInt(n) * factorial(n - 1)), trips = (n: number) => factorial(n - 1) / 2n;
  assert.deepEqual([5, 6, 10].map((n) => Number(trips(n))), [12, 60, 181_440]);
  const years = Number(trips(20)) / 1e6 / (365.25 * 86400), box = 2 ** 19 * 19, forty = 2 ** 39 * 39;
  assert.ok(years > 1900 && years < 2000 && forty > 21_000e9 && forty < 22_000e9);
  for (const map of ["few", "many"] as const) {
    const { km, best } = MAPS[map];
    assert.deepEqual([...SHORTEST[map]].sort((a, b) => a - b), km.map((_, i) => i));
    assert.equal(lengthOf(SHORTEST[map], km), best);
    assert.equal(settle(SHORTEST[map], km).moves, 0);
  }
  said([`19!/2 = ${it(trips(20))}`, "più di 1900 anni", `calcolato il più corto: ${BEST} km`, `Le caselle sono 2¹⁹ × 19 = ${it(box)}`, "più di 21.000 miliardi", `il giro più corto, ${BEST_110} km`],
    [`19!/2 = ${en(trips(20))}`, "more than 1900 years", `worked out the shortest: ${BEST} km`, `The boxes are 2¹⁹ × 19 = ${en(box)}`, "more than 21,000 billion", `the shortest trip, ${BEST_110} km`]);
});

test("turning a stretch: the change is the whole difference, for all 170 moves", () => {
  const moves = movesOf(20), start = lengthOf(ALPHABET, KM);
  assert.deepEqual([moves.length, movesOf(110).length, start], [170, 5885, 8955]);
  for (const [i, j] of moves) assert.equal(changeOf(ALPHABET, i, j, KM), lengthOf(turn(ALPHABET, i, j), KM) - start);
  const good = moves.filter(([i, j]) => start + changeOf(ALPHABET, i, j, KM) < 8000).map(([i, j]) => [NAMES.it[i], NAMES.it[j], start + changeOf(ALPHABET, i, j, KM)]);
  assert.deepEqual(good, [["Bari", "Milano", 7741], ["Bologna", "Catanzaro", 7995]]);
  said(["Misura 8955 km", "due su 170: girare da Bari a Milano, che porta il giro a 7741 km, e da Bologna a Catanzaro, 7995 km", "170 con 20 città, 5885 con 110", `${it(KM.length ** 2)} con 20 città, ${it(MAPS.many.km.length ** 2)} con 110`, "l'elenco delle mosse: 170, o 5885"],
    ["The trip measures 8955 km", "Two moves out of 170 manage it: turning round from Bari to Milan, which brings the trip to 7741 km, and from Bologna to Catanzaro, 7995 km", "170 with 20 cities, 5885 with 110", `${en(KM.length ** 2)} with 20 cities, ${en(MAPS.many.km.length ** 2)} with 110`, "the list of moves: 170, or 5885"]);
});

test("the descent from the alphabetical trip, by the machine's button and by the lesson's code", () => {
  const { trip, length, moves, tries } = settle(ALPHABET);
  assert.deepEqual([length, moves, tries, length - BEST], [3505, 33, 528, 61]);
  let now = ALPHABET, from = 0, made = 0;
  for (let next = nextMove(now, from); next; next = nextMove(now, from)) [now, from, made] = [turn(now, ...next.move), next.next, made + 1];
  assert.deepEqual([now, made], [trip, moves]);
  assert.equal([...descend(trip, KM)].length, 170);
  said(["dopo 33 mosse e 528 prove, a 3505 km: 61 più del giro migliore", "61 km sopra il giro più corto"], ["after 33 moves and 528 tries, at 3505 km: 61 more than the best trip", "61 km above the shortest trip"]);
});

test("two hundred descents", () => {
  const all = seeds(200).map((seed) => settle(shuffled(20, draws(seed)))), ends = all.map(({ length }) => length);
  assert.deepEqual(ends, descents());
  const hits = count(ends, (end) => end === BEST), mean = Math.round(all.reduce((sum, { tries }) => sum + tries, 0) / 200);
  assert.deepEqual([hits, Math.max(...ends), mean, 0.72 ** 2, 0.72 ** 10].map((n) => Math.round(n * 100) / 100), [56, 4000, 584, 0.52, 0.04]);
  said(["56 discese su 200. La peggiore si ferma a 4000 km. In media ne servono 584 prove", "0,72 × 0,72 = 0,52"], ["Of 200 descents, 56 reach the shortest trip. The worst stops at 4000 km. On average each one takes 584 tries", "0.72 × 0.72 = 0.52"]);
});

test("accepting, and cooling", () => {
  const random = draws(5), yes = (change: number, T: number) => count(seeds(20_000), () => accept(change, T, random)) / 20_000;
  assert.ok(Math.abs(yes(100, 50) - Math.exp(-2)) < 0.01);
  assert.deepEqual([yes(-1, 1), yes(0, 1)], [1, 1]);
  const near = seeds(100).map((k) => k * 5).filter((T) => Math.abs(Math.exp(-100 / T) - 0.5) <= 0.02);
  assert.deepEqual(near, [140, 145, 150]);
  const often = [50, 100, 500].map((T) => Math.round(100 * Math.exp(-100 / T)));
  assert.deepEqual(often, [14, 37, 82]);
  said([`Con T = 50 si accetta ${often[0]} volte su 100. Con T = 100 sono ${often[1]}, con T = 500 sono ${often[2]}.`], [`With T = 50 it is accepted ${often[0]} times out of 100. With T = 100 it is ${often[1]}, with T = 500 it is ${often[2]}.`]);
  const steps = [...anneal(ALPHABET, KM, draws(1), 500, 5, 2000)];
  assert.equal(Math.round(steps[1000].temperature * 1e6) / 1e6, 50);
  for (const { trip, length } of [steps[10], steps[1999]]) assert.equal(length, lengthOf(trip, KM));
  const hits = (tries: number) => count(seeds(200), (seed) => {
    const random = draws(seed);
    let best = Infinity;
    for (const { length } of anneal(shuffled(20, random), KM, random, 500, 5, tries)) best = Math.min(best, length);
    return best === BEST;
  });
  assert.deepEqual([500, 2000, 20_000].map(hits), [1, 65, 173]);
  said(["| 500 | 1 |", "| 2000 | 65 |", "| 20.000 | 173 |", "con 500 prove il giro più corto esce 1 volta su 200"], ["| 500 | 1 |", "| 2000 | 65 |", "| 20,000 | 173 |", "with 500 tries the shortest trip comes out once in 200 draws"]);
});

test("the cooling the demo shows: 61 frames, and 110 cities under 6100 km only with many tries", () => {
  const ends = (hot: number, tries: number) => seeds(20).map((seed) => [...cool({ map: "many", hot, cold: 5, tries, seed })].at(-1)!.best);
  assert.equal([...cool({ map: "few", hot: 500, cold: 5, tries: 2000, seed: 1 })].length, FRAMES + 1);
  assert.ok(Math.min(...ends(500, 2000)) > 13_000);
  assert.deepEqual([[500, 50_000], [100, 50_000], [500, 100_000], [500, 200_000]].map(([hot, tries]) => count(ends(hot, tries), (end) => end < 6100)), [0, 4, 9, 16]);
  said(["Con 2000 prove si resta sopra i 13.000 km. Con 100.000 ci riescono 9 sorteggi su 20, con 200.000 sono 16", "con 50.000 prove, da 500 non ci riesce nessuno, da 100 ci riescono in 4"], ["With 2000 tries you stay above 13,000 km. With 100,000, 9 draws out of 20 manage it, with 200,000 there are 16", "with 50,000 tries none manages it from 500, 4 do from 100"]);
});

test("Hajek's guarantee costs more than looking at every trip", () => {
  const tries = Math.exp(40), trips = 60_822_550_204_416_000;
  assert.ok(tries > trips);
  assert.deepEqual([Math.round(tries / 1e15), Math.round(trips / 1e15)], [235, 61]);
  said(["circa 235 milioni di miliardi", "61 milioni di miliardi"], ["about 235 million billion", "61 million billion"]);
});

test("eight queens: 92 solutions, and how often the genetic algorithm finds one", () => {
  let solutions = 0;
  const place = (genes: number[]) => {
    if (attacks(genes)) return;
    if (genes.length === 8) return void solutions++;
    for (let row = 1; row <= 8; row++) place([...genes, row]);
  };
  place([]);
  const lives = seeds(200).map((seed) => {
    const random = draws(seed);
    let generation = 0;
    for (const people of evolve(queens(random), 8, random)) if (bestOf(people).cost === 0 || generation++ === GENERATIONS) return bestOf(people).cost;
  });
  const solved = count(lives, (cost) => cost === 0), shown = [...live(10)];
  assert.deepEqual([solutions, solved, shown.at(-1)!.generation, bestOf(shown.at(-1)!.people).cost, count(shown, ({ kind }) => kind === "child")], [92, 80, 15, 0, 7]);
  // What the demo tells of a child is how it was made.
  for (const { child, people } of shown) if (child) {
    const crossed = cutCross(people[child.a].genes, people[child.b].genes, child.cut);
    assert.deepEqual([child.crossed, child.genes], [crossed, child.spot < 0 ? crossed : crossed.with(child.spot, child.genes[child.spot])]);
  }
  assert.equal(cutCross([..."24748552"].map(Number), [..."15736815"].map(Number), 3).join(""), "24736815");
  said([`8⁸ = ${it(8 ** 8)}, e solo 92`, "Con il sorteggio 10 bastano 15 generazioni", "su 200 sorteggi, entro 300 generazioni solo 80", "120 sorteggi su 200"], [`8⁸ = ${en(8 ** 8)} strings, and only 92`, "With draw 10, 15 generations are enough", "out of 200 draws, 80 had found a solution within 300", "120 draws out of 200"]);
});

test("crossing two trips: always a trip with the order kept, only at the fifth city without", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].filter((cut) => !plain(cut).twice.length), [5]);
  assert.deepEqual([[...PARENTS[0].slice(0, 5)].sort(), [...PARENTS[1].slice(0, 5)].sort()], [[..."ABCDE"], [..."ABCDE"]]);
  const random = draws(3);
  for (let k = 0; k < 200; k++) {
    const a = shuffled(20, random), b = shuffled(20, random), cut = 1 + upTo(19, random), child = orderCross(a, b, cut);
    assert.deepEqual([child.slice(0, cut), new Set(child).size], [a.slice(0, cut), 20]);
    assert.deepEqual(child.slice(cut), b.filter((city) => child.indexOf(city) >= cut));
  }
});

test("the race: the kept results are the code's, and the text's", () => {
  // (All the small ones; of the million tries only the first draw: the rest takes minutes. The script that made them: this same `run`.)
  const methods = ["restarts", "annealing", "genetic"] as const satisfies readonly Method[];
  for (const [name, tries] of [["quick", 2000], ["calm", 10_000]] as const) for (const method of methods) assert.deepEqual(race[name][method], seeds(200).map((seed) => run(method, KM, tries, seed)), `${name} ${method}`);
  for (const method of methods) assert.equal(run(method, MAPS.many.km, 1_000_000, 1), race.many[method][0], method);
  const hits = (name: "quick" | "calm") => methods.map((method) => count(race[name][method], (length) => length === BEST));
  assert.deepEqual([hits("quick"), hits("calm")], [[122, 96, 1], [200, 166, 74]]);
  const spread = methods.map((method) => [Math.min(...race.many[method]), Math.max(...race.many[method])]);
  assert.deepEqual([methods.map((method) => race.many[method].length), spread], [[30, 30, 30], [[5921, 6084], [5848, 5923], [5921, 6610]]]);
  const [down, cooled, bred] = methods.map((method) => middle(race.many[method]));
  assert.ok(cooled < down && down < bred);
  said(["122 volte su 200, la ricottura 96, il genetico 1. Con 10.000 prove sono 200, 166 e 74", "In 30 sorteggi da un milione di prove il giro più corto, 5841 km, non lo trova nessuno. La ricottura finisce fra 5848 e 5923 km, le discese fra 5921 e 6084. Il genetico va da 5921 a 6610"],
    ["122 times out of 200, annealing 96, the genetic algorithm 1. With 10,000 tries it is 200, 166 and 74", "In 30 draws of a million tries nobody finds the shortest trip, 5841 km. Annealing ends between 5848 and 5923 km, the descents between 5921 and 6084. The genetic algorithm goes from 5921 to 6610"]);
});

test("both texts have the same exercises, demos and sections", () => {
  const parts = (locale: string, sign: RegExp) => [...raw(locale).matchAll(sign)].map(([, id]) => id);
  for (const sign of [/<Exercise\s+id="([^"]+)"/g, /<Demo id="([^"]+)"/g, /region="([^"]+)"/g, /\{ id: "([^"]+)"/g, /answer=\{([\d.-]+)\}/g, /<Term id="([^"]+)"/g, /<Concept id="([^"]+)"/g, /<LessonTitle id="([^"]+)"/g]) assert.deepEqual(parts("it", sign), parts("en", sign));
  assert.equal(parts("it", /^(## )/gm).length, parts("en", /^(## )/gm).length);
});
