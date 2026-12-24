// The course as a map: its lessons, what ties one to another, the words each of them gives. Nothing is written by hand:
// it all comes from the catalogue, so a new lesson finds its own place. No Astro runtime: also run by `node --test`
// and by scripts/learn-map.mjs.
import type { Catalogue, Lesson, Term } from "./catalogue.ts";
import { placeNodes, TALL, WIDE, type Place } from "./graph-layout.ts";
import type { CourseId, LessonId, Localized } from "./schema.ts";

/** How many inks and how many shapes a course's mark can have (CourseMark.astro). */
export const INKS = 6, SHAPES = 6;

export interface MapCourse {
  id: CourseId;
  title: Localized;
  /** Its mark. No two courses have the same ink and the same shape; the first ones share neither. */
  ink: number;
  shape: number;
  lessons: number;
}
export interface MapWord extends Term {
  /** The other lessons that name it, in the order of the courses. */
  usedBy: LessonId[];
}
export interface MapNode {
  lesson: Lesson;
  course: MapCourse;
  words: MapWord[];
  /** Where its mark is, on each of the two maps: the name hangs under it. */
  wide: Place;
  tall: Place;
}
/** Two lessons with something in common. `from` comes first in the courses. */
export interface MapLink {
  from: LessonId;
  to: LessonId;
  /** The one of the two to read before the other. */
  needed: LessonId | null;
  /** The older method of the two, when one grew out of it. */
  ancestor: LessonId | null;
  /** The words one of them explains and the other uses. */
  words: { id: string; name: Localized }[];
  /** How much they have in common. */
  weight: number;
  /** Shown also when neither lesson is chosen: all the links together would be a tangle. */
  main: boolean;
}
export interface LearnGraph {
  courses: MapCourse[];
  nodes: MapNode[];
  links: MapLink[];
  /** The same lessons twice: for a wide stage, and for that of a phone. */
  wide: { width: number; height: number };
  tall: { width: number; height: number };
}

/** px: the mark is this far above the middle of a lesson's room. */
const RISE = 26;
/** As much as so many words in common. */
const NEEDED = 2, GREW = 3;
/** Every lesson keeps its closest ties in sight, this many (a single word in common only if it has no other); the rest come with the lesson. */
const KEPT = 2;

export function buildGraph({ courses, concept }: Pick<Catalogue, "courses" | "concept">): LearnGraph {
  const lessons = courses.flatMap((course) => course.lessons), order = new Map(lessons.map(({ id }, i) => [id, i]));
  const links = new Map<string, MapLink>();
  const between = (a: LessonId, b: LessonId): MapLink | null => {
    if (a === b || !order.has(a) || !order.has(b)) return null;
    const [from, to] = order.get(a)! < order.get(b)! ? [a, b] : [b, a], key = `${from} ${to}`;
    if (!links.has(key)) links.set(key, { from, to, needed: null, ancestor: null, words: [], weight: 0, main: false });
    return links.get(key)!;
  };
  for (const lesson of lessons) {
    for (const { id } of lesson.needs) {
      const link = between(lesson.id, id);
      if (link) link.needed = id;
    }
    const ancestor = lesson.evolution.previous, grew = ancestor && between(lesson.id, ancestor.id);
    if (grew) grew.ancestor = ancestor.id;
    for (const id of lesson.uses) {
      const { name, home } = concept(id), link = home && between(lesson.id, home.id);
      if (link) link.words.push({ id, name });
    }
  }
  const all = [...links.values()];
  for (const link of all) link.weight = link.words.length + (link.needed ? NEEDED : 0) + (link.ancestor ? GREW : 0);
  all.sort((a, b) => b.weight - a.weight || order.get(a.from)! - order.get(b.from)! || order.get(a.to)! - order.get(b.to)!);
  for (const { id } of lessons) all.filter(({ from, to }) => from === id || to === id).slice(0, KEPT).forEach((link, i) => (link.main ||= i === 0 || link.weight > 1));
  for (const link of all) if (link.ancestor) link.main = true;

  const marked = courses.map(({ id, title, position, lessons }): MapCourse => ({ id, title, ...markOf(position), lessons: lessons.length }));
  const groups = lessons.map(({ course }) => courses.findIndex(({ id }) => id === course.id)), ties = all.map(({ from, to, weight, main }) => ({ from: order.get(from)!, to: order.get(to)!, weight, main }));
  const [wide, tall] = [WIDE, TALL].map((proportion) => placeNodes(groups, ties, proportion)).map(({ places, ...size }) => ({ size, marks: places.map(({ x, y }) => ({ x, y: y - RISE })) }));
  const nodes = lessons.map((lesson, i): MapNode => ({
    lesson,
    course: marked.find(({ id }) => id === lesson.course.id)!,
    words: lesson.terms.map((term) => ({ ...term, usedBy: usersOf(term.id, lesson, lessons).map(({ id }) => id) })),
    wide: wide.marks[i],
    tall: tall.marks[i],
  }));
  return { courses: marked, nodes, links: all, wide: wide.size, tall: tall.size };
}

/** The lessons that name a word another one explains, in the order of the courses. (A word that is no concept stays in its lesson.) */
export const usersOf = (term: string, home: Lesson, lessons: readonly Lesson[]) => (home.explains.includes(term) ? lessons.filter(({ uses }) => uses.includes(term)) : []);

/** By its position in the program, not in the list: a course that comes before does not repaint the others. */
export function markOf(position: number): { ink: number; shape: number } {
  const i = Math.max(0, Math.floor(position) - 1), round = Math.floor(i / INKS);
  return { ink: i % INKS, shape: (i + round) % SHAPES };
}
