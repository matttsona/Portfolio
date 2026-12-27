// src/contents/learn/catalogue.ts
// The course as the pages see it. Everything that can be derived is derived here: numbers, neighbours,
// where a lesson is used, redirects. No Astro runtime: also run by `node --test`.
import { addressOf, checkLearn, currentLesson } from "./checks.ts";
import type { ConceptId, CourseId, Intro, LessonData, LessonId, Localized, Made, RawLearn, Source } from "./schema.ts";

/** A link to a lesson. `url` is null when the lesson is planned: show it as "in arrivo", not as a link. */
export interface LessonLink {
  id: LessonId;
  title: Localized;
  url: string | null;
}

/** A word a lesson defines. A concept's words come from concepts/<id>.yaml, the others from its lesson.yaml. */
export interface Term {
  id: string;
  name: Localized;
  definition: Localized;
}

export interface Lesson extends LessonLink {
  short: Localized; // on the map, where the title has no room
  summary: Localized;
  status: "planned" | "draft" | "published";
  course: { id: CourseId; title: Localized; intro: LessonLink | null };
  topic: Localized | null; // the part of the course it is in
  number: number; // position among the course's visible lessons, 1-based
  previous: LessonLink | null;
  next: LessonLink | null;
  needs: LessonLink[];
  usedBy: LessonLink[]; // lessons that need this one or name a concept it explains, in course order
  terms: Term[]; // in the order of the text
  explains: ConceptId[]; // the terms that are concepts: other lessons may name them
  uses: ConceptId[]; // the concepts of other lessons its text names, when they have a home to show
  evolution: { previous: LessonLink | null; next: LessonLink[] };
  // A planned lesson may not have these yet.
  version?: number;
  minutes?: number;
  exercises: number;
  sources: Source[];
  checked?: string; // 2026-12-31
  made?: Made;
}

export interface Course {
  id: CourseId;
  title: Localized;
  description: Localized;
  position: number;
  /** Its lesson 0, on a page of its own. Only the lessons to show, and the groups that have some. */
  intro: (LessonLink & Omit<Intro, "groups"> & { groups: { title: Localized; text: Localized; lessons: { lesson: Lesson; use: Localized }[] }[] }) | null;
  lessons: Lesson[];
  /** Its parts, when it has some: each lesson is in one. Those without lessons are still to come. */
  topics: { title: Localized; lessons: Lesson[] }[];
}

export interface Concept {
  id: ConceptId;
  name: Localized;
  reminder: Localized;
  home: LessonLink | null; // null when the home is a draft, in production
}

export interface Catalogue {
  courses: Course[]; // only the courses with something to show
  lesson(id: LessonId): Lesson; // throws for an id that is unknown, retired or hidden
  concept(id: ConceptId): Concept; // throws for an unknown id
  title(id: LessonId): LessonLink & { course: { id: CourseId; title: Localized } }; // of any lesson a text names; no url for a draft in production
  redirects: { from: string; to: string }[];
  stale(today: string): LessonId[]; // checked over a year before `today` (2026-12-31)
}

export class LearnError extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(`The course has ${problems.length} ${problems.length === 1 ? "problem" : "problems"}:\n${problems.map((line) => `- ${line}`).join("\n")}`);
    this.name = "LearnError";
    this.problems = problems;
  }
}

export const urlOf = (lesson: { id: LessonId; course: { id: CourseId } }) => addressOf(lesson.course.id, lesson.id);

/** `drafts: false` leaves out the drafts and every link to them. */
export function buildCatalogue(raw: RawLearn, options: { drafts: boolean }): Catalogue {
  const { learn, problems } = checkLearn(raw);
  if (problems.length > 0) throw new LearnError(problems);
  const { concepts, lessons: data, uses, terms } = learn;

  const isVisible = ({ status }: LessonData) => status === "planned" || status === "published" || (status === "draft" && options.drafts);
  const sorted = [...learn.courses].sort(([a, { position: p }], [b, { position: q }]) => p - q || (a < b ? -1 : 1));

  const define = (lesson: LessonData, id: string): Term => {
    const concept = concepts.get(id);
    return concept ? { id, name: concept.name, definition: concept.reminder } : { id, ...lesson.terms[id] };
  };

  // First the lessons on their own, then the links between them.
  const lessons = new Map<LessonId, Lesson>();
  const courses = sorted.flatMap(([id, { title, description, position, intro, topics, lessons: ids }]): Course[] => {
    const own: Lesson[] = [], parts = topics.map(({ title }) => ({ title, lessons: [] as Lesson[] }));
    /** The last part that has begun by this lesson. */
    const partOf = (lesson: LessonId) => parts[topics.findLastIndex(({ from }) => from !== undefined && ids.indexOf(from) <= ids.indexOf(lesson))];
    // It opens only where there is something to read.
    const opens = intro && ids.map((lesson) => data.get(lesson)!).some((lesson) => isVisible(lesson) && lesson.status !== "planned");
    // (Not an id a lesson may have: what the reader has seen is kept under it, with that of the lessons.)
    const opening = opens ? { id: `intro:${id}`, title: intro.title, url: `/learn/ai/${id}` } : null;
    for (const lessonId of ids) {
      const lesson = data.get(lessonId)!;
      if (!isVisible(lesson)) continue;
      const course = { id, title, intro: opening };
      own.push({
        id: lessonId,
        title: lesson.title,
        short: lesson.short ?? { it: lesson.title.it.split(": ")[0], en: lesson.title.en.split(": ")[0] },
        summary: lesson.summary,
        status: lesson.status as Lesson["status"],
        url: lesson.status === "planned" ? null : urlOf({ id: lessonId, course }),
        course,
        topic: partOf(lessonId)?.title ?? null,
        number: own.length + 1,
        previous: null,
        next: null,
        needs: [],
        usedBy: [],
        terms: (terms.get(lessonId) ?? []).map((term) => define(lesson, term)),
        explains: (terms.get(lessonId) ?? []).filter((term) => concepts.has(term)),
        uses: [],
        evolution: { previous: null, next: [] },
        version: lesson.version,
        minutes: lesson.minutes,
        exercises: exercisesIn(raw.files, lessonId),
        sources: lesson.sources ?? [],
        checked: lesson.checked,
        made: lesson.made,
      });
    }
    for (const lesson of own) {
      lessons.set(lesson.id, lesson);
      partOf(lesson.id)?.lessons.push(lesson);
    }
    if (own.length === 0) return [];
    const groups = (opens ? intro.groups : [])
      .map((group) => ({ ...group, lessons: own.filter((lesson) => lesson.id in group.lessons).map((lesson) => ({ lesson, use: group.lessons[lesson.id] })) }))
      .filter((group) => group.lessons.length > 0);
    return [{ id, title, description, position, intro: opens && opening ? { ...intro, ...opening, groups } : null, lessons: own, topics: parts }];
  });

  /** The visible lesson an id leads to today, after any replacement. */
  const find = (id: LessonId | undefined) => (id === undefined ? undefined : lessons.get(currentLesson(data, id)!));
  const link = (lesson: Lesson | undefined): LessonLink | null =>
    lesson ? { id: lesson.id, title: lesson.title, url: lesson.url } : null;

  for (const course of courses) {
    course.lessons.forEach((lesson, i) => {
      const { needs, evolvesFrom } = data.get(lesson.id)!;
      lesson.previous = link(course.lessons[i - 1]);
      lesson.next = link(course.lessons[i + 1]);

      const needed = new Set(needs.map(find));
      lesson.needs = [...needed].flatMap((item) => link(item) ?? []);
      const named = [...(uses.get(lesson.id) ?? [])], homes = named.map((concept) => find(concepts.get(concept)!.home));
      lesson.uses = named.filter((_, i) => homes[i] && homes[i] !== lesson);
      for (const item of new Set([...needed, ...homes])) if (item !== lesson) item?.usedBy.push(link(lesson)!);

      const ancestor = find(evolvesFrom);
      if (ancestor && ancestor !== lesson) {
        lesson.evolution.previous = link(ancestor);
        ancestor.evolution.next.push(link(lesson)!);
      }
    });
  }

  // Old addresses: lessons that left a course, and retired ones, which stay in their course's list.
  const redirects = new Map<string, string>();
  for (const [id, { lessons: ids, moved }] of sorted) {
    for (const old of [...moved, ...ids.filter((lesson) => data.get(lesson)!.status === "retired")]) {
      const to = find(old)?.url;
      if (to) redirects.set(urlOf({ id: old, course: { id } }), to);
    }
  }

  return {
    courses,
    lesson(id) {
      const lesson = lessons.get(id);
      if (!lesson) throw new Error(`No lesson "${id}" to show`);
      return lesson;
    },
    concept(id) {
      const concept = concepts.get(id);
      if (!concept) throw new Error(`No concept "${id}"`);
      return { id, name: concept.name, reminder: concept.reminder, home: link(find(concept.home)) };
    },
    title(id) {
      const lesson = data.get(id), place = sorted.find(([, { lessons: ids }]) => ids.includes(id));
      if (!lesson || !place) throw new Error(`No lesson "${id}"`);
      return { id, title: lesson.title, url: lessons.get(id)?.url ?? null, course: { id: place[0], title: place[1].title } };
    },
    redirects: [...redirects].map(([from, to]) => ({ from, to })),
    stale(today) {
      const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
      return [...lessons.values()].filter(({ url, checked }) => url && checked && checked < yearAgo).map(({ id }) => id);
    },
  };
}

/** How many exercises a lesson has: each is written once in each language. */
function exercisesIn(files: RawLearn["files"], lesson: LessonId): number {
  const text = files.find((file) => file.lesson === lesson && file.path === "it.mdx")?.body ?? "";
  return new Set([...text.matchAll(/<Exercise\s[^>]*?\bid="([^"]+)"/g)].map(([, id]) => id)).size;
}

/** Whether there is anything to read: without it the course has no page and no house in the harbour. */
export const isOpen = ({ courses }: Catalogue) => courses.some(({ lessons }) => lessons.some(({ url }) => url));

export interface LessonPath {
  params: { course: CourseId; lesson: LessonId };
  props: { id: LessonId } | { redirect: string };
}

/** For getStaticPaths of /learn/ai/[course]/[lesson]: the lessons that can be read, then the old addresses. */
export function lessonPaths({ courses, redirects }: Catalogue): LessonPath[] {
  const pages = courses.flatMap(({ lessons }) => lessons).filter(({ url }) => url);
  return [
    ...pages.map(({ id, course }) => ({ params: { course: course.id, lesson: id }, props: { id } })),
    ...redirects.map(({ from, to }) => {
      const [course, lesson] = from.split("/").slice(-2);
      return { params: { course, lesson }, props: { redirect: to } };
    }),
  ];
}
