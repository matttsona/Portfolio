// The timetable said in the two ways this lesson adds: as goals for Prolog, and as strings with a mark for the genetic
// algorithm. (As boxes and values it is in the kit, from "Problemi con vincoli".) The demos run these functions and the
// text shows them, region by region. Pure (tests/unit/lesson-un-orario-in-tre-modi.test.ts).
import type { Domains } from "../../../../scripts/learn/kit/constraints/solver.ts";
import type { Request, School } from "../../../../scripts/learn/kit/constraints/timetable.ts";
import { cutCross, type Problem, type Random, shuffled, upTo } from "../../../../scripts/learn/kit/genetic.ts";

/** One hour of teaching to be placed: the class, the subject, and which of the week's hours of that subject it is. */
export interface Lesson {
  group: number;
  subject: number;
  nth: number;
}
/** Every lesson, class by class: the order Prolog places them in. */
export const lessonsOf = ({ classes, subjects }: School): Lesson[] =>
  Array.from({ length: classes }, (_, group) => subjects.flatMap(({ hours }, subject) => Array.from({ length: hours }, (_, nth) => ({ group, subject, nth })))).flat();

/** The two subjects cannot be taught at the same time, in two classes: one teacher, or one room. */
export const collide = ({ subjects }: School, a: number, b: number) => a === b || (subjects[a].room !== undefined && subjects[a].room === subjects[b].room);

/** The names a Prolog program is written with, in the reader's language. */
export interface Names {
  /** The predicate: `ora(lun1, 1)`. */
  hour: string;
  days: readonly string[];
  subjects: readonly string[];
  /** Put before a lesson's variable, it is the day of that lesson. */
  day: string;
}
/** `slots`: the hours of the week in the order of the lines. */
export const factsOf = ({ days, hours }: School, names: Names, slots: readonly number[] = Array.from({ length: days * hours }, (_, i) => i)): string[] =>
  slots.map((slot) => `${names.hour}(${names.days[Math.floor(slot / hours)]}${(slot % hours) + 1}, ${Math.floor(slot / hours) + 1}).`);
/** The question: for each lesson, "give it an hour", and at once the checks against the lessons before it. */
export function goalsOf(school: School, requests: readonly Request[], names: Names): string[][] {
  const lessons = lessonsOf(school), nameOf = ({ group, subject, nth }: Lesson) => `${names.subjects[subject]}${"ABCDE"[group]}${nth + 1}`, dayOf = (lesson: Lesson) => names.day + nameOf(lesson);
  return lessons.map((lesson, i) => [
    `${names.hour}(${nameOf(lesson)}, ${dayOf(lesson)})`,
    // The hours of one subject on different days; in order, or the same timetable would come back with two of them swapped.
    ...(lesson.nth ? [`${dayOf(lessons[i - 1])} < ${dayOf(lesson)}`] : []),
    ...requests.filter(({ subject }) => subject === lesson.subject).map(({ day }) => `${dayOf(lesson)} \\= ${day + 1}`),
    ...lessons.slice(0, i).filter((other) => (other.group === lesson.group ? other.subject !== lesson.subject : collide(school, other.subject, lesson.subject))).map((other) => `${nameOf(other)} \\= ${nameOf(lesson)}`),
  ]);
}

// #region clashes
export function clashes(school: School, genes: readonly number[], requests: readonly Request[] = []) {
  const week = school.days * school.hours;
  let total = 0;
  for (let i = 0; i < genes.length; i++) {
    const day = Math.floor((i % week) / school.hours);
    for (const { subject, day: off } of requests)
      if (genes[i] === subject && day === off) total++;
    for (let j = i + 1; j % school.hours !== 0; j++)
      if (genes[i] === genes[j]) total++;
    for (let j = i + week; j < genes.length; j += week)
      if (collide(school, genes[i], genes[j])) total++;
  }
  return total;
}
// #endregion

/** How many strings, and how often a child has two hours swapped: the settings that did best on other draws (1001 and on). */
export const SIZE = 30, CHANCE = 0.9;

// #region people
export function people(school: School, cost: (genes: number[]) => number, random: Random): Problem {
  const { classes, days, hours, subjects } = school, week = days * hours;
  const stock = subjects.flatMap((subject, s) => Array<number>(subject.hours).fill(s));
  const all = Array.from({ length: classes }, (_, c) => c);
  return {
    cost,
    create: () => all.flatMap(() => shuffled(week, random).map((i) => stock[i])),
    cross: (a, b) => cutCross(a, b, week * upTo(classes + 1, random)),
    mutate(genes) {
      if (random() >= CHANCE) return genes;
      const start = week * upTo(classes, random);
      const i = start + upTo(week, random), j = start + upTo(week, random);
      return genes.with(i, genes[j]).with(j, genes[i]);
    },
  };
}
// #endregion

// #region hardest
export function hardest(domains: Domains, failed: readonly number[]) {
  let box = -1, least = Infinity;
  for (const [i, values] of domains.entries()) {
    const mark = values.length / (1 + failed[i]);
    if (values.length === 1 || mark >= least) continue;
    box = i;
    least = mark;
  }
  return box;
}
// #endregion

// #region keep
export function keep(domains: number[][], old: readonly number[]) {
  return domains.map((values, box) => {
    const before = old[box];
    if (!values.includes(before)) return values;
    return [before, ...values.filter((value) => value !== before)];
  });
}
// #endregion
