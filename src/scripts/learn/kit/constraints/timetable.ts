// The school timetable as boxes, values and rules on pairs, for the solver beside this file. Two kinds of boxes: every hour of
// every class, whose value is a subject; and every subject of every class, whose value is the set of days it is taught on.
// Pure (tests/unit/lesson-problemi-con-vincoli.test.ts).
import { type Problem, search, type Step } from "./solver.ts";

export interface School {
  classes: number;
  days: number;
  /** Hours in a day: a class has a lesson in each of them. */
  hours: number;
  /** One teacher each, for all the classes. `hours` in a week, never two on the same day; `room`: one class at a time. */
  subjects: readonly { hours: number; room?: string }[];
}
/** A teacher asks to stay at home on a day. */
export interface Request {
  subject: number;
  day: number;
}

/** All the ways to choose `n` of the days. */
export function daySets(days: number, n: number, from = 0): number[][] {
  if (n === 0) return [[]];
  return Array.from({ length: days - from }, (_, i) => from + i).flatMap((day) => daySets(days, n - 1, day + 1).map((rest) => [day, ...rest]));
}

export function timetable({ classes, days, hours, subjects }: School, requests: readonly Request[] = []): Problem {
  const isFree = (subject: number, day: number) => requests.some((request) => request.subject === subject && request.day === day);
  const sets = subjects.map((subject, s) => daySets(days, subject.hours).filter((set) => !set.some((day) => isFree(s, day))));
  const all = subjects.map((_, s) => s), week = days * hours;
  // The hours first, class by class and day by day; then the subjects' days, class by class.
  const hourBoxes = Array.from({ length: classes * week }, (_, box) => ({ group: Math.floor(box / week), slot: box % week, day: Math.floor((box % week) / hours) }));
  const dayBoxes = Array.from({ length: classes * subjects.length }, (_, i) => ({ group: Math.floor(i / subjects.length), subject: i % subjects.length }));
  const first = hourBoxes.length, isHour = (box: number) => box < first;

  /** Two hours that can clash: the same class on the same day, or two classes at the same time. */
  const tied = (a: number, b: number) => (hourBoxes[a].group === hourBoxes[b].group ? hourBoxes[a].day === hourBoxes[b].day : hourBoxes[a].slot === hourBoxes[b].slot);
  const boxes = Array.from({ length: first + dayBoxes.length }, (_, box) => box);
  return {
    domains: boxes.map((box) => (isHour(box) ? all.filter((s) => !isFree(s, hourBoxes[box].day)) : sets[dayBoxes[box - first].subject].map((_, i) => i))),
    near: boxes.map((a) => boxes.filter((b) => {
      if (a === b || (!isHour(a) && !isHour(b))) return false;
      if (isHour(a) && isHour(b)) return tied(a, b);
      return isHour(a) ? hourBoxes[a].group === dayBoxes[b - first].group : hourBoxes[b].group === dayBoxes[a - first].group;
    })),
    agree(box, value, other, its) {
      if (isHour(box) && isHour(other)) {
        const room = subjects[value].room, together = hourBoxes[box].slot === hourBoxes[other].slot;
        return value !== its && !(together && room !== undefined && room === subjects[its].room);
      }
      // An hour and the days of a subject: the subject is there only on one of its days.
      const [hour, taught, days, set] = isHour(box) ? [box, value, other, its] : [other, its, box, value], { subject } = dayBoxes[days - first];
      return taught !== subject || sets[subject][set].includes(hourBoxes[hour].day);
    },
  };
}
/** From a solution, the subject of each hour: [class][day][hour]. */
export const weekOf = ({ classes, days, hours }: School, solution: readonly number[]): number[][][] =>
  Array.from({ length: classes }, (_, c) => Array.from({ length: days }, (_, d) => solution.slice((c * days + d) * hours, (c * days + d + 1) * hours)));

/** Numbers from 0 to 1, always the same for a seed (mulberry32). */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(values: readonly number[], next: () => number): number[] {
  const all = [...values];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

export interface Answer {
  solution: number[] | null;
  attempts: number;
  /** False: it gave up, so "no solution" is not proved. */
  over: boolean;
}
/** How patient to be at each start: 1, 1, 2, 1, 1, 2, 4… Many short ones, a long one now and then (Luby, Sinclair and Zuckerman, 1993). */
export function patience(start: number): number {
  const block = 2 ** Math.floor(Math.log2(start + 1));
  return block === start + 1 ? block / 2 : patience(start + 1 - block);
}
/**
 * The attempts one at a time. After `first` of them without an answer it starts again with the values in another order;
 * `patience` says for how long. It ends with a solution, or when every road is closed: then there is none.
 * `by` is the search done at each start.
 */
export function* insisting(problem: Problem, first = 100, seed = 1, by: (problem: Problem) => Generator<Step> = search): Generator<Step> {
  const next = random(seed);
  let domains = problem.domains;
  for (let start = 1; ; start++) {
    let left = first * patience(start);
    for (const step of by({ ...problem, domains })) {
      yield step;
      if (step.solved) return;
      if (--left === 0) break;
    }
    if (left) return;
    domains = problem.domains.map((values) => shuffled(values, next));
  }
}
/** The same up to the answer, or for `most` attempts. */
export function insist(problem: Problem, first?: number, most = 10_000, seed?: number): Answer {
  let attempts = 0;
  for (const { left, solved } of insisting(problem, first, seed)) {
    if (solved) return { solution: left!.map(([value]) => value), attempts, over: true };
    if (++attempts >= most) return { solution: null, attempts, over: false };
  }
  return { solution: null, attempts, over: true };
}
/**
 * Requests that cannot go together, none of them to spare: each is taken away in turn, and stays out if the others still
 * leave no timetable. Null if there is a timetable, or if the solver gave up.
 */
export function clash(school: School, requests: readonly Request[], most?: number): Request[] | null {
  const isImpossible = (some: readonly Request[]) => {
    const { solution, over } = insist(timetable(school, some), undefined, most);
    return over && !solution;
  };
  if (!isImpossible(requests)) return null;
  let left = [...requests];
  for (const request of requests) {
    const without = left.filter((other) => other !== request);
    if (isImpossible(without)) left = without;
  }
  return left;
}
/** Hours in which a teacher waits between two lessons of the same day. */
export function gapsIn(school: School, week: readonly (readonly (readonly number[])[])[]): number {
  let gaps = 0;
  for (let s = 0; s < school.subjects.length; s++) for (let d = 0; d < school.days; d++) {
    const busy = Array.from({ length: school.hours }, (_, h) => h).filter((h) => week.some((days) => days[d][h] === s));
    if (busy.length) gaps += busy.at(-1)! - busy[0] + 1 - busy.length;
  }
  return gaps;
}
