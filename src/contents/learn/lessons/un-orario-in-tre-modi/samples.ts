// The three schools, and the three ways at work on them: each one is a search that goes on a little at a time, so that a
// demo can show it, count it and stop it. Pure (tests/unit/lesson-un-orario-in-tre-modi.test.ts).
import { type Answer, daySets, gapsIn, insist, insisting, type Request, type School, timetable, weekOf } from "../../../../scripts/learn/kit/constraints/timetable.ts";
import { type Domains, type Problem, remove, run, type Step } from "../../../../scripts/learn/kit/constraints/solver.ts";
import { bestOf, draws, evolve, type Problem as Living, type Random, shuffled } from "../../../../scripts/learn/kit/genetic.ts";
import { solve } from "../../../../scripts/learn/kit/prolog/engine.ts";
import { readProgram, readQuestion } from "../../../../scripts/learn/kit/prolog/parse.ts";
import file from "./data/scuole.json" with { type: "json" };
import { clashes, collide, factsOf, goalsOf, hardest, keep, lessonsOf, type Names, people, SIZE } from "./model.ts";

export const SCHOOLS = { small: file.small as School, medium: file.medium as School, large: file.large as School };
export type SchoolName = keyof typeof SCHOOLS;
export const idsOf = (name: SchoolName) => file[name].subjects.map(({ id }) => id);

/** In the small school Italian stays at home on Monday and maths on Wednesday. */
export const SMALL_REQUESTS: Request[] = [{ subject: 0, day: 0 }, { subject: 1, day: 2 }];
/** The requests of the demo on the timetable that may not exist. */
export const CASES = {
  small: { school: "small", requests: [{ subject: 0, day: 0 }, { subject: 1, day: 0 }] },
  friday: { school: "medium", requests: [{ subject: 0, day: 0 }, { subject: 1, day: 4 }] },
  monday: { school: "medium", requests: [{ subject: 0, day: 0 }, { subject: 1, day: 0 }] },
  room: { school: "medium", requests: [{ subject: 2, day: 0 }, { subject: 2, day: 1 }, { subject: 3, day: 0 }, { subject: 3, day: 1 }] },
} satisfies Record<string, { school: SchoolName; requests: Request[] }>;
export type CaseName = keyof typeof CASES;

export const WAYS = ["prolog", "constraints", "genetic"] as const;
export type Way = (typeof WAYS)[number];
/** Where a search has got to. Each way counts something else: steps, attempts, strings given a mark. */
export interface Progress {
  work: number;
  /** The timetable so far, class after class: -1 is an hour still empty. */
  genes: number[];
  /** The place just tried: an hour of `genes`; for the constraints, from the last hour on, the days of a subject. */
  tried?: number;
  /** The place just tried leaves some box without values. */
  shut?: boolean;
  /** The genetic algorithm's: the lowest cost so far. */
  best?: number;
  /** found: here it is. none: every road is closed, there is none. */
  end?: "found" | "none";
  /** The old timetable was no help: this one was made from scratch. */
  gaveUp?: boolean;
}
/** Names for the programs that are only run. */
export const PLAIN: Names = { hour: "ora", days: ["lun", "mar", "mer", "gio", "ven"], subjects: ["Ita", "Mat", "Sci", "Tec", "Ing"], day: "G" };
const lettersOf = (school: School): Names => ({ ...PLAIN, subjects: school.subjects.map((_, s) => `M${"abcdefgh"[s]}`) });

/** Prolog on the program as the text shows it. With a draw, the lines of the hours are in another order. */
export function* byProlog(school: School, requests: readonly Request[], random?: Random): Generator<Progress> {
  const names = lettersOf(school), week = school.days * school.hours, slots = random && shuffled(week, random), goals = goalsOf(school, requests, names), lessons = lessonsOf(school);
  const program = readProgram(factsOf(school, names, slots).join("\n")).clauses, place = slots ?? Array.from({ length: week }, (_, i) => i);
  // (The goals that place a lesson, among all of them.)
  const placed = new Map<number, number>();
  goals.reduce((at, some, i) => (placed.set(at, i), at + some.length), 0);
  let work = 0;
  const at: number[] = [], genesNow = () => {
    const genes = Array<number>(school.classes * week).fill(-1);
    for (const [i, slot] of at.entries()) genes[lessons[i].group * week + slot] = lessons[i].subject;
    return genes;
  };
  for (const { kind, depth, line, answer } of solve(program, readQuestion(goals.flat().join(", ")), Infinity)) {
    if (kind === "over") return yield { work, genes: genesNow(), end: "none" };
    if (kind !== "used" && kind !== "closed") continue;
    work++;
    const lesson = kind === "used" ? placed.get(depth - 1) : undefined;
    let tried: number | undefined;
    if (lesson !== undefined) {
      at.length = lesson;
      at.push(place[line!]);
      tried = lessons[lesson].group * week + place[line!];
    }
    yield { work, get genes() { return genesNow(); }, tried, ...(answer ? { end: "found" as const } : {}) };
    if (answer) return;
  }
}

/** The values of every box in an order drawn at random. */
export const mixed = (problem: Problem, random: Random): Problem => ({ ...problem, domains: problem.domains.map((values) => shuffled(values.length, random).map((i) => values[i])) });
/**
 * The search of "Problemi con vincoli" with another choice of the box: the one that has been left empty often comes first.
 * `failed` says how many times each one was, and outlives the search: whoever starts again passes it on.
 */
function* recalling(problem: Problem, domains: Domains, failed: number[], path: readonly number[] = []): Generator<Step> {
  const box = hardest(domains, failed);
  if (box < 0) return yield { path, left: domains, solved: true };
  for (const value of domains[box]) {
    let empty = -1;
    const left = remove(problem, domains.with(box, [value]), [box], true, (_, now) => (empty = now.findIndex((values) => !values.length))), now = [...path, box];
    if (!left) failed[empty]++;
    yield { path: now, left, solved: false };
    if (left) yield* recalling(problem, left, failed, now);
  }
}
/** A search that remembers, to be started again and again. */
function remembering(boxes: number): (problem: Problem) => Generator<Step> {
  const failed = Array<number>(boxes).fill(0);
  return function* (problem) {
    const left = remove(problem, problem.domains, problem.domains.map((_, box) => box));
    if (left) yield* recalling(problem, left, failed);
  };
}
/** The solver of "Problemi con vincoli". With a seed, the values are in another order; `recalls`: it remembers where it went wrong. */
export const byConstraints = (school: School, requests: readonly Request[], seed?: number, recalls = false) => solving(school, timetable(school, requests), seed, recalls);
/** (The first boxes of the problem are the hours of the school.) */
function* solving(school: School, problem: Problem, seed?: number, recalls = false): Generator<Progress> {
  const hours = school.classes * school.days * school.hours;
  let work = 0, genes = Array<number>(hours).fill(-1);
  for (const { path, left, solved } of insisting(seed === undefined ? problem : mixed(problem, draws(seed)), undefined, seed, recalls ? remembering(problem.domains.length) : undefined)) {
    if (!solved) work++;
    // (After a dead end, the hours stay as they were before it.)
    if (left) genes = Array.from({ length: hours }, (_, box) => (left[box].length === 1 ? left[box][0] : -1));
    yield solved ? { work, genes, end: "found" } : { work, genes, tried: path.at(-1), shut: !left };
    if (solved) return;
  }
  yield { work, genes: Array<number>(hours).fill(-1), end: "none" };
}

/** Generation after generation. The first costs `SIZE` marks, the others one less: the best passes as it is. */
export function* living(problem: Living, random: Random): Generator<Progress & { best: number; people: { genes: number[]; cost: number }[] }> {
  let work = SIZE;
  for (const now of evolve(problem, SIZE, random)) {
    const { genes, cost } = bestOf(now);
    yield { work, genes, best: cost, people: now, ...(cost ? {} : { end: "found" as const }) };
    work += SIZE - 1;
  }
}
export function* byGenetic(school: School, requests: readonly Request[], seed: number): Generator<Progress> {
  const random = draws(seed);
  for (const step of living(people(school, (genes) => clashes(school, genes, requests), random), random)) {
    yield step;
    if (step.end) return;
  }
}
export function searchBy(way: Way, school: School, requests: readonly Request[], seed: number, recalls = false): Generator<Progress> {
  return way === "prolog" ? byProlog(school, requests, draws(seed)) : way === "constraints" ? byConstraints(school, requests, seed, recalls) : byGenetic(school, requests, seed);
}
/** The search as the demo shows it, step by step: of Prolog's steps, only those that place a lesson. */
export function* walk(way: Way, seed: number): Generator<Progress> {
  yield { work: 0, genes: Array<number>(12).fill(-1) };
  for (const { work, genes, tried, shut, best, end } of searchBy(way, SCHOOLS.small, SMALL_REQUESTS, seed)) {
    if (way !== "prolog" || tried !== undefined || end) yield { work, genes, tried, shut, best, end };
  }
}
/** On to the end, or for `most` units of work. Without an end nothing is known. */
export function runTo(search: Generator<Progress>, most: number): Progress {
  let last: Progress | undefined;
  for (const step of search) {
    // (The genetic algorithm goes a generation at a time: one that does not fit is not counted.)
    if (step.work > most) break;
    last = step;
    if (step.end || step.work === most) break;
  }
  return last!;
}

/** Something wrong in a timetable: twice on a day, a teacher or the laboratory in two classes, a lesson on a day at home. */
export interface Fault {
  kind: "day" | "teacher" | "room" | "home";
  /** The hours it is about: the first, and the other one if there is one. */
  at: number[];
}
/** The clashes one by one, for the demos that point at them; hours still empty (-1) are passed over. */
export function faultsIn(school: School, genes: readonly number[], requests: readonly Request[] = []): Fault[] {
  const { days, hours } = school, week = days * hours;
  return genes.flatMap((subject, i): Fault[] => {
    if (subject < 0) return [];
    const day = Math.floor((i % week) / hours), later = genes.map((_, j) => j).filter((j) => j > i && genes[j] >= 0);
    return [
      ...requests.filter((request) => request.subject === subject && request.day === day).map((): Fault => ({ kind: "home", at: [i] })),
      ...later.filter((j) => Math.floor(i / hours) === Math.floor(j / hours) && genes[j] === subject).map((j): Fault => ({ kind: "day", at: [i, j] })),
      ...later.filter((j) => i % week === j % week && collide(school, subject, genes[j])).map((j): Fault => ({ kind: genes[j] === subject ? "teacher" : "room", at: [i, j] })),
    ];
  });
}

/** How a rule is written: a Prolog goal of its kind, how many there are, and how many pairs, values or boxes it is for the constraints. */
export function ruleIn(school: School, requests: readonly Request[], rule: Fault["kind"] | "hours", goals: string[][]): { example: string; goals: number; boxes: number } {
  const lessons = lessonsOf(school), { classes, days, hours, subjects } = school, pairs = (n: number) => (n * (n - 1)) / 2;
  // (In each lesson's goals: the hour, the order of the days, the days at home, then the lessons it is kept apart from.)
  const kindOf = (goal: string, i: number, at: number) => {
    if (!at) return "hours";
    if (goal.includes("<")) return "day";
    if (/\d$/.test(goal) && /= \d$/.test(goal)) return "home";
    const other = lessons.find((_, j) => j < i && goal.startsWith(`${nameIn(goals[j][0])} `))!;
    return other.group === lessons[i].group ? "class" : other.subject === lessons[i].subject ? "teacher" : "room";
  };
  const nameIn = (goal: string) => goal.slice(goal.indexOf("(") + 1, goal.indexOf(","));
  const all = goals.flatMap((some, i) => some.filter((goal, at) => kindOf(goal, i, at) === rule));
  const together = days * hours * pairs(classes);
  const boxes = { teacher: together, room: together, day: classes * days * pairs(hours), home: requests.length * classes * hours, hours: classes * subjects.length }[rule];
  return { example: all[0], goals: all.length, boxes };
}

/** Hours in which a teacher waits, in a timetable written as a string. */
export const gapsOf = (school: School, genes: readonly number[]) => gapsIn(school, weekOf(school, genes));
/** The wish in the mark: a clash costs `weight` gap hours. */
export const wishful = (school: School, weight: number, random: Random): Living => people(school, (genes) => weight * clashes(school, genes) + gapsOf(school, genes), random);

/**
 * The wish as a rule: no gap hours at all. A box more for each teacher and day, whose value says which class is taught in
 * each hour (-1: none); those with a hole are left out. It agrees with an hour of a class if they tell the same story.
 */
export function gapless(school: School): Problem {
  const { classes, days, hours, subjects } = school, base = timetable(school), first = base.domains.length, week = days * hours, taught = classes * week;
  const plans: number[][] = [];
  const add = (plan: number[]) => {
    if (plan.length === hours) {
      const busy = plan.flatMap((group, h) => (group < 0 ? [] : [h]));
      if (!busy.length || busy.at(-1)! - busy[0] + 1 === busy.length) plans.push(plan);
      return;
    }
    for (let group = -1; group < classes; group++) if (group < 0 || !plan.includes(group)) add([...plan, group]);
  };
  add([]);
  const dayOf = (box: number) => Math.floor((box % week) / hours), extra = subjects.flatMap((_, subject) => Array.from({ length: days }, (_, day) => ({ subject, day })));
  return {
    domains: [...base.domains, ...extra.map(() => plans.map((_, i) => i))],
    near: [
      ...base.near.map((near, box) => (box < taught ? [...near, ...extra.flatMap(({ day }, i) => (day === dayOf(box) ? [first + i] : []))] : near)),
      ...extra.map(({ day }) => Array.from({ length: taught }, (_, box) => box).filter((box) => dayOf(box) === day)),
    ],
    agree(box, value, other, its) {
      if (box < first && other < first) return base.agree(box, value, other, its);
      const [hour, subject, plan, group] = box < first ? [box, value, other - first, plans[its][box % hours]] : [other, its, box - first, plans[value][other % hours]];
      return (subject === extra[plan].subject) === (group === Math.floor(hour / week));
    },
  };
}

export type Wish = "none" | "rule" | "score";
/** The medium school with fewer gap hours: not asked for, as a rule, or in the mark. */
export function wishing(how: Wish, weight: number, seed: number): Generator<Progress> {
  const { medium } = SCHOOLS, random = draws(seed);
  return how === "score" ? living(wishful(medium, weight, random), random) : solving(medium, how === "rule" ? gapless(medium) : timetable(medium), seed);
}

/** The timetable everybody has already: the first one the solver finds for the medium school, with no requests. */
export const FIRST = insist(timetable(SCHOOLS.medium)).solution!;
export const HOURS = 45;
export const OLD = FIRST.slice(0, HOURS);
export const changedFrom = (genes: readonly number[]) => genes.slice(0, HOURS).flatMap((subject, i) => (subject === OLD[i] ? [] : [i]));
/** From scratch, with one more request. */
export const again = (request: Request) => insist(timetable(SCHOOLS.medium, [request]));
/** The same solver, which tries first of all what was there before. After 1000 attempts it gives that up, and says so. */
export function mended(request: Request): Answer & { gaveUp: boolean } {
  const { days, subjects } = SCHOOLS.medium, problem = timetable(SCHOOLS.medium, [request]);
  // (The days of a subject are numbered among those still possible: for the teacher at home, the nearest to the old ones.)
  const old = FIRST.map((value, box) => {
    const subject = (box - HOURS) % subjects.length;
    if (box < HOURS || subject !== request.subject) return value;
    const all = daySets(days, subjects[subject].hours), before = all[value], shared = (set: number[]) => set.filter((day) => before.includes(day)).length;
    const now = all.filter((set) => !set.includes(request.day));
    return now.reduce((best, set, i) => (shared(set) > shared(now[best]) ? i : best), 0);
  });
  const kept = run({ ...problem, domains: keep(problem.domains, old) }, undefined, 1000);
  return kept.over ? { ...kept, gaveUp: false } : { ...again(request), gaveUp: true };
}
export type Repair = "again" | "mended" | "evolved";
/** The three repairs as searches, like the others. */
export function* repairing(how: Repair, request: Request, seed: number): Generator<Progress> {
  if (how === "evolved") return yield* evolved(request, seed);
  const { solution, attempts, gaveUp } = how === "again" ? { ...again(request), gaveUp: false } : mended(request);
  yield { work: attempts, genes: solution!.slice(0, HOURS), end: "found", gaveUp };
}
/** What a clash costs, in hours changed, when the old timetable evolves. */
export const WEIGHT = 8;
export function* evolved(request: Request, seed: number, weight = WEIGHT): Generator<Progress> {
  const random = draws(seed), school = SCHOOLS.medium, cost = (genes: number[]) => weight * clashes(school, genes, [request]) + changedFrom(genes).length;
  yield* living({ ...people(school, cost, random), create: () => OLD }, random);
}
