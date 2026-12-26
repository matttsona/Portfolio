// How many steps the little Prolog of the kit takes on a school's program, counted without doing them its way: hundreds of
// times faster, for the searches that last minutes. The unit test compares the two.
import { collide, lessonsOf } from "../../src/contents/learn/lessons/un-orario-in-tre-modi/model.ts";
import type { Request, School } from "../../src/scripts/learn/kit/constraints/timetable.ts";
import { draws, shuffled } from "../../src/scripts/learn/kit/genetic.ts";

export function countProlog(school: School, requests: readonly Request[], most: number, seed?: number): { work: number; found: boolean; over: boolean } {
  const week = school.days * school.hours, slots = Array.from({ length: week }, (_, i) => i), order = seed === undefined ? slots : shuffled(week, draws(seed));
  const lessons = lessonsOf(school), dayOf = slots.map((slot) => Math.floor(slot / school.hours)), at = lessons.map(() => 0), tried = lessons.map(() => 0);
  const barred = lessons.map(({ subject }) => requests.filter((request) => request.subject === subject).map(({ day }) => day));
  const apart = lessons.map((lesson, i) => lessons.slice(0, i).flatMap((other, j) => ((other.group === lesson.group ? other.subject !== lesson.subject : collide(school, other.subject, lesson.subject)) ? [j] : [])));
  /** One step for each check, up to the first that fails. */
  let work = 0;
  const fits = (i: number, slot: number) => {
    if (lessons[i].nth && (work++, dayOf[at[i - 1]] >= dayOf[slot])) return false;
    for (const day of barred[i]) if ((work++, day === dayOf[slot])) return false;
    for (const j of apart[i]) if ((work++, at[j] === slot)) return false;
    return true;
  };
  for (let i = 0; i >= 0;) {
    if (work >= most) return { work: most, found: false, over: false };
    if (tried[i] === week) {
      tried[i--] = 0;
      continue;
    }
    const slot = order[tried[i]++];
    work++;
    if (!fits(i, slot)) continue;
    at[i] = slot;
    if (++i === lessons.length) return { work, found: work <= most, over: true };
  }
  return { work, found: false, over: true };
}
