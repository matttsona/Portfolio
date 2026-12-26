// The counts of the lesson "Un orario in tre modi" that take too long for a unit test. Run it after a change of its model.ts
// or samples.ts, or of the three engines in the kit: node tests/unit/counts-un-orario-in-tre-modi.ts (about half an hour,
// most of it for the impossible question: 95 billion steps).
// It writes the JSON beside it, and prints how long each way took.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { clashes } from "../../src/contents/learn/lessons/un-orario-in-tre-modi/model.ts";
import { again, byConstraints, byGenetic, CASES, changedFrom, evolved, gapless, gapsOf, living, mended, mixed, runTo, SCHOOLS, SMALL_REQUESTS, type SchoolName, wishful } from "../../src/contents/learn/lessons/un-orario-in-tre-modi/samples.ts";
import { insist, type Request, timetable } from "../../src/scripts/learn/kit/constraints/timetable.ts";
import { draws } from "../../src/scripts/learn/kit/genetic.ts";
import { countProlog } from "./prolog-steps.ts";

const LIMITS = { prolog: 1_000_000, constraints: 200_000, genetic: 1_000_000 };
const { medium } = SCHOOLS, seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
/** How many draws found it, and the work of those that did: the least, the one in the middle, the most. */
function summed(all: { work: number; found: boolean }[]) {
  const works = all.filter(({ found }) => found).map(({ work }) => work).sort((a, b) => a - b);
  return { draws: all.length, found: works.length, least: works[0] ?? null, middle: works[Math.floor(works.length / 2)] ?? null, most: works.at(-1) ?? null, first: all.slice(0, 5).map(({ work, found }) => (found ? work : null)) };
}
const race = Object.fromEntries((["small", "medium", "large"] as SchoolName[]).map((name) => {
  const school = SCHOOLS[name], requests = name === "small" ? SMALL_REQUESTS : [], many = seeds(name === "large" ? 100 : 200);
  const timed = (way: string, act: (seed: number) => { work: number; found: boolean }) => {
    const start = performance.now(), all = many.map(act), work = all.reduce((sum, one) => sum + one.work, 0);
    console.log(name, way, `${Math.round(work / (performance.now() - start))} in a millisecond`);
    return summed(all);
  };
  return [name, {
    prolog: timed("prolog, counted", (seed) => countProlog(school, requests, LIMITS.prolog, seed)),
    constraints: timed("constraints", (seed) => { const { work, end } = runTo(byConstraints(school, requests, seed), LIMITS.constraints); return { work, found: end === "found" }; }),
    recalling: timed("constraints that remember", (seed) => { const { work, end, genes } = runTo(byConstraints(school, requests, seed, true), LIMITS.constraints); return { work, found: end === "found" && !clashes(school, genes, requests) }; }),
    genetic: timed("genetic", (seed) => { const { work, end } = runTo(byGenetic(school, requests, seed), LIMITS.genetic); return { work, found: end === "found" }; }),
  }];
}));

const cases = Object.fromEntries(Object.entries(CASES).map(([name, { school, requests }]) => {
  const { work, end } = runTo(byConstraints(SCHOOLS[school], requests), LIMITS.constraints), all = seeds(200).map((seed) => runTo(byGenetic(SCHOOLS[school], requests, seed), 20_000));
  const recalling = runTo(byConstraints(SCHOOLS[school], requests, undefined, true), LIMITS.constraints);
  return [name, { prolog: countProlog(SCHOOLS[school], requests, 100_000_000), constraints: { work, end: end ?? null }, recalling: { work: recalling.work, end: recalling.end ?? null }, genetic: { found: all.filter(({ end }) => end).length, left: Array.from({ length: 6 }, (_, k) => all.filter(({ best }) => best === k).length) } }];
}));

const every: Request[] = Array.from({ length: 25 }, (_, i) => ({ subject: Math.floor(i / 5), day: i % 5 }));
/** Prolog with one request, the lines in order. */
const alone = every.map((request) => countProlog(medium, [request], LIMITS.prolog)).map(({ work, found }) => (found ? work : null));
const italianMonday = countProlog(medium, [every[0]], 2_000_000_000).work;
const monday = countProlog(medium, CASES.monday.requests, Infinity);
/** Prolog on the medium school again: from 200 draws to the next 200 the one in the middle moves a lot. */
const many = seeds(20_000).map((seed) => countProlog(medium, [], Infinity, seed));
const batches = Array.from({ length: 100 }, (_, i) => summed(many.slice(200 * i, 200 * (i + 1))).middle!);
/** Values compared in an attempt, on average, for each draw. */
const compared = (name: SchoolName, draw: number) => {
  const problem = mixed(timetable(SCHOOLS[name]), draws(draw));
  let asked = 0;
  const { attempts } = insist({ ...problem, agree: (...all) => (asked++, problem.agree(...all)) }, 100, 2000, draw);
  return asked / attempts;
};

const wishes = [0, 1, 2, 5, 10].map((weight) => {
  const all = seeds(200).map((seed) => { const random = draws(seed); return runTo(living(wishful(medium, weight, random), random), 5000).genes; }), valid = all.filter((genes) => !clashes(medium, genes));
  return { weight, valid: valid.length, none: valid.filter((genes) => !gapsOf(medium, genes)).length, clashes: all.reduce((sum, genes) => sum + clashes(medium, genes), 0) / 200, gaps: all.reduce((sum, genes) => sum + gapsOf(medium, genes), 0) / 200 };
});
const rule = gapless(medium), asRule = summed(seeds(200).map((seed) => { const { attempts, solution } = insist(mixed(rule, draws(seed)), 100, LIMITS.constraints, seed); return { work: attempts, found: !!solution }; }));
const unasked = seeds(200).map((seed) => gapsOf(medium, runTo(byConstraints(medium, [], seed), LIMITS.constraints).genes));

const repairs = every.map((request) => {
  const evolvedAll = seeds(20).map((seed) => runTo(evolved(request, seed), 20_000).genes);
  return { again: changedFrom(again(request).solution!).length, mended: changedFrom(mended(request).solution!).length, evolved: evolvedAll.map((genes) => (clashes(medium, genes, [request]) ? null : changedFrom(genes).length)) };
});
writeFileSync(resolve(import.meta.dirname, "counts-un-orario-in-tre-modi.json"), `${JSON.stringify({ limits: LIMITS, race, cases, alone, italianMonday, monday, many: { ...summed(many), batches: { least: Math.min(...batches), most: Math.max(...batches) } }, compared: Object.fromEntries((["medium", "large"] as const).map((name) => [name, Math.round(seeds(200).reduce((sum, draw) => sum + compared(name, draw), 0) / 200)])), wishes, asRule, unasked: { none: unasked.filter((gaps) => !gaps).length, mean: unasked.reduce((sum, gaps) => sum + gaps, 0) / 200, least: Math.min(...unasked), most: Math.max(...unasked) }, repairs }, null, 1)}\n`);
