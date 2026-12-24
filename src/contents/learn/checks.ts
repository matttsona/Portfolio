// src/contents/learn/checks.ts
// Reads the raw course files and finds every mistake in them. No Astro runtime: also run by `node --test`.
import type { z } from "astro/zod";
import { LOCALES } from "../manifest.config.ts";
import {
  conceptSchema,
  courseSchema,
  datasetSchema,
  lessonSchema,
  type ConceptId,
  type CourseId,
  type LessonData,
  type LessonId,
  type RawEntry,
  type RawFile,
  type RawLearn,
} from "./schema.ts";
import { TEMPLATE } from "./template.ts";
import { readText, withoutCode, type LessonText, type Section } from "./text.ts";

export interface CheckedLearn {
  courses: Map<CourseId, z.infer<typeof courseSchema>>;
  concepts: Map<ConceptId, z.infer<typeof conceptSchema>>;
  lessons: Map<LessonId, LessonData>;
  /** The concepts named in a lesson's texts with <Concept id="…" />. */
  uses: Map<LessonId, Set<ConceptId>>;
  /** The words explained in a lesson, concepts and its own, in the order of its text. */
  terms: Map<LessonId, string[]>;
}

export const addressOf = (course: CourseId, lesson: LessonId) => `/learn/ai/${course}/${lesson}`;
/** The pages that stand beside the courses, and what they are called in an address: /learn/ai/glossario. */
export const PAGES = { glossary: "glossario", formulas: "formule" } as const;
const ADDRESS = /^\/learn\/ai\/([^/\s]+)\/([^/\s]+)$/;

/** Follows `replacedBy` to the lesson that took this one's place. Undefined if it leads nowhere or in a circle. */
export function currentLesson(lessons: Map<LessonId, LessonData>, id: LessonId): LessonId | undefined {
  const seen = new Set<LessonId>();
  let at = id;
  for (;;) {
    const lesson = lessons.get(at);
    if (!lesson || seen.has(at)) return undefined;
    if (lesson.status !== "retired") return at;
    seen.add(at);
    at = lesson.replacedBy;
  }
}

/** `problems` holds one line per mistake: file · field · what to do. */
export function checkLearn(raw: RawLearn): { learn: CheckedLearn; problems: string[] } {
  const problems: string[] = [];
  const report = (file: string, field: string, what: string) => problems.push(`${file} · ${field} · ${what}`);

  function parse<S extends z.ZodType>(schema: S, file: string, written: unknown): z.infer<S> | undefined {
    // An empty file has no data at all, and "needs:" with nothing after it is the same as no line at all.
    const data = Object.fromEntries(Object.entries(written ?? {}).filter(([, value]) => value !== null));
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      const field = issue.path.join(".");
      if (issue.code === "unrecognized_keys") {
        for (const key of issue.keys) report(file, [...issue.path, key].join("."), "unknown field: correct its name or remove it");
      } else if (field === "status") {
        report(file, field, "write one of: planned, draft, published, retired");
      } else if (issue.path.reduce<unknown>((value, key) => (value as Record<PropertyKey, unknown> | undefined)?.[key], data) == null) {
        report(file, field, "missing: add it");
      } else {
        report(file, field, issue.message);
      }
    }
    return undefined;
  }
  function parseAll<S extends z.ZodType>(schema: S, entries: RawEntry[]): Map<string, z.infer<S>> {
    const parsed = new Map<string, z.infer<S>>();
    for (const { id, file, data } of entries) {
      const value = parse(schema, file, data);
      if (value !== undefined) parsed.set(id, value);
    }
    return parsed;
  }

  const courses = parseAll(courseSchema, raw.courses);
  const concepts = parseAll(conceptSchema, raw.concepts);
  const lessons = parseAll(lessonSchema, raw.lessons);
  const uses = new Map<LessonId, Set<ConceptId>>();
  const terms = new Map<LessonId, string[]>();

  // A file with a wrong field still exists: its id is known, so one mistake does not cause a chain of messages.
  const lessonFile = new Map(raw.lessons.map(({ id, file }) => [id, file]));
  const conceptFile = new Map(raw.concepts.map(({ id, file }) => [id, file]));
  const isLesson = (id: LessonId, file: string, field: string): boolean => {
    if (!lessonFile.has(id)) report(file, field, `no lesson "${id}": correct the id or create lessons/${id}/lesson.yaml`);
    return lessonFile.has(id);
  };
  const isConcept = (id: ConceptId, file: string, field: string): void => {
    if (!conceptFile.has(id)) report(file, field, `no concept "${id}": correct the id or create concepts/${id}.yaml`);
  };

  // Courses
  const listedIn = new Map<LessonId, CourseId[]>();
  for (const { id: courseId, file } of raw.courses) {
    if (Object.values<string>(PAGES).includes(courseId)) report(file, "id", `/learn/ai/${courseId} is a page of its own: give the course another id`);
    const course = courses.get(courseId);
    if (!course) continue;
    for (const id of course.lessons) {
      if (isLesson(id, file, "lessons")) listedIn.set(id, [...(listedIn.get(id) ?? []), courseId]);
    }
    for (const id of course.moved) {
      if (isLesson(id, file, "moved") && course.lessons.includes(id)) {
        report(file, "moved", `"${id}" is still in this course: remove it from moved or from lessons`);
      }
    }
    // Its parts follow one another, and leave no lesson out.
    const starts = course.topics.flatMap(({ from }) => from ?? []), at = starts.map((id) => course.lessons.indexOf(id));
    starts.forEach((id, i) => {
      if (at[i] < 0) report(file, "topics", `"${id}" is not a lesson of this course: correct the id`);
      else if (i > 0 && at[i - 1] >= at[i]) report(file, "topics", `"${id}" comes before the part above it: put the parts in the order of the lessons`);
    });
    if (at[0] > 0) report(file, "topics", `"${course.lessons[0]}" is in no part: start the first one from it`);
    // The page that opens the course names every lesson a reader finds in it, once. (A draft may wait.)
    const named = course.intro?.groups.flatMap((group) => Object.keys(group.lessons));
    for (const id of new Set(named)) {
      if (!course.lessons.includes(id)) report(file, "intro.groups", `"${id}" is not a lesson of this course: correct the id or remove it`);
      else if (named!.indexOf(id) !== named!.lastIndexOf(id)) report(file, "intro.groups", `"${id}" is in more than one group: keep one`);
    }
    if (named) for (const id of course.lessons) if (lessons.get(id)?.status === "published" && !named.includes(id)) report(file, "intro.groups", `"${id}" is published and in no group: say there what it is for`);
  }
  for (const [id, file] of lessonFile) {
    const places = listedIn.get(id) ?? [];
    if (places.length > 1) {
      report(file, "course", `listed ${places.length} times (${places.join(", ")}): keep one. If it moved, put it under "moved" in the old course`);
    } else if (places.length === 0 && courses.size === raw.courses.length) {
      report(file, "course", "in no course: add it to the lessons of one file in courses/");
    }
  }

  // Links between lessons. A retired lesson keeps its file only for the redirect: nothing else in it is checked.
  const explainedBy = new Map<ConceptId, LessonId[]>();
  for (const [id, lesson] of lessons) {
    const file = lessonFile.get(id)!;
    if (lesson.status === "retired") {
      if (!isLesson(lesson.replacedBy, file, "replacedBy")) continue;
      const end = currentLesson(lessons, id);
      const status = end && lessons.get(end)!.status;
      if (!end) {
        // The chain may also stop at a file with its own mistakes, already reported.
        if (leadsBack(lessons, id)) report(file, "replacedBy", "leads back to a retired lesson: choose a published lesson");
      } else if (status !== "published") {
        report(file, "replacedBy", `leads to "${end}", which is ${status}: choose a published lesson`);
      }
      continue;
    }
    for (const concept of new Set(lesson.explains)) {
      isConcept(concept, file, "explains");
      explainedBy.set(concept, [...(explainedBy.get(concept) ?? []), id]);
    }
    for (const need of lesson.needs) {
      if (!isLesson(need, file, "needs")) continue;
      const needed = lessons.get(need);
      if (needed?.status === "retired") {
        report(file, "needs", `"${need}" is retired: write "${currentLesson(lessons, need) ?? needed.replacedBy}", which replaces it, or remove it`);
      } else if (needed && needed.status !== "published" && lesson.status === "published") {
        report(file, "needs", `"${need}" is ${needed.status}, and a published lesson can only need published ones: publish it first or remove it from needs`);
      }
    }
    if (lesson.evolvesFrom) isLesson(lesson.evolvesFrom, file, "evolvesFrom");
    if (lesson.status !== "published") continue;
    if (!lesson.sources.length) report(file, "sources", "empty: a published lesson says where its content comes from");
    for (const locale of LOCALES) {
      for (const field of ["title", "summary"] as const) {
        if (lesson[field][locale] === TEMPLATE[field][locale]) report(file, `${field}.${locale}`, "still the words of a new lesson: write yours");
      }
      for (const [term, { definition }] of Object.entries(lesson.terms)) {
        if (definition[locale] === TEMPLATE.term.definition[locale]) report(file, `terms.${term}.definition.${locale}`, "still the words of a new lesson: write yours");
      }
    }
  }
  const ofActive = (links: (lesson: LessonData, id: LessonId) => LessonId[]) => (id: LessonId) => {
    const lesson = lessons.get(id);
    return lesson && lesson.status !== "retired" ? links(lesson, id) : [];
  };
  for (const circle of circles(lessons.keys(), ofActive(({ needs }) => needs))) {
    report(lessonFile.get(circle[0])!, "needs", `circle: ${circle.join(" → ")}. Remove one of these prerequisites`);
  }
  // A retired lesson counts as the one that replaced it, which may well grow out of it.
  const ancestors = ofActive(({ evolvesFrom }, id) => {
    const now = evolvesFrom && (currentLesson(lessons, evolvesFrom) ?? evolvesFrom);
    return now && (now !== id || evolvesFrom === id) ? [now] : [];
  });
  for (const circle of circles(lessons.keys(), ancestors)) {
    report(lessonFile.get(circle[0])!, "evolvesFrom", `circle: ${circle.join(" → ")}. Take evolvesFrom out of the one that came first`);
  }

  // One home for each concept
  for (const [id, { home }] of concepts) {
    const file = conceptFile.get(id)!;
    if (!isLesson(home, file, "home")) continue;
    const explaining = explainedBy.get(id) ?? [];
    // A retired home counts as the lesson that replaced it. Without one, that is reported already.
    const now = currentLesson(lessons, home);
    const homeLesson = now && lessons.get(now);
    if (explaining.length > 1) {
      const names = explaining.map((lesson) => `"${lesson}"`).join(" and ");
      report(file, "home", `explained by ${names}: keep it in the explains of one, and write <Concept id="${id}" /> in the others`);
    } else if (explaining.length === 1 && explaining[0] !== now && homeLesson) {
      report(file, "home", `it is "${home}", but "${explaining[0]}" explains it: write home: ${explaining[0]}`);
    } else if (explaining.length === 0 && homeLesson && now !== home) {
      report(file, "home", `"${home}" is retired, and "${now}", which replaces it, does not explain this: add "${id}" to explains in ${lessonFile.get(now)}, or remove this file if no text names the concept`);
    } else if (explaining.length === 0 && homeLesson) {
      report(file, "home", `"${home}" does not explain it: add "${id}" to explains in ${lessonFile.get(home)}`);
    }
  }

  // Every address ever published is a page, or leads to one
  if (raw.published) checkAddresses(raw.published.file, raw.published.body);
  else report("published.txt", "file", "missing: it holds every address ever published. Bring it back, or make an empty one if nothing has been published yet");

  function checkAddresses(file: string, body: string): void {
    const listed = new Map<string, [CourseId, LessonId]>();
    for (const [i, line] of body.split("\n").entries()) {
      const address = line.replace(/#.*/, "").trim();
      const parts = ADDRESS.exec(address);
      if (parts) listed.set(address, [parts[1], parts[2]]);
      else if (address) report(file, `line ${i + 1}`, `"${address}" is not an address: write /learn/ai/<course>/<lesson>`);
    }
    for (const [id, places] of listedIn) {
      if (lessons.get(id)?.status !== "published" || places.length > 1) continue;
      const address = addressOf(places[0], id);
      if (!listed.has(address)) report(file, "new address", `add this line at the end: ${address}`);
    }
    for (const [address, [course, id]] of listed) {
      const fix = lostAddress(course, id);
      if (fix) report(file, address, `readers may have kept this address, and it would stop working. ${fix}`);
    }
  }
  /** What to do if this address is neither a page nor a redirect. A file with its own mistakes is left alone. */
  function lostAddress(courseId: CourseId, id: LessonId): string | undefined {
    const hasCourse = raw.courses.some((course) => course.id === courseId);
    const course = courses.get(courseId);
    const lesson = lessons.get(id);
    if (hasCourse && !course) return undefined;
    if (!lessonFile.has(id)) {
      const where = course?.moved.includes(id) ? `under moved in courses/${courseId}.yaml` : `in the lessons of ${course ? `courses/${courseId}.yaml` : "a course"}`;
      return `The lesson "${id}" is gone. If it was renamed or removed, bring back lessons/${id}/lesson.yaml with "status: retired" and "replacedBy: <the lesson that takes its place>", and keep "${id}" ${where}`;
    }
    if (!lesson) return undefined;
    if (lesson.status !== "published" && lesson.status !== "retired") {
      return `"${id}" is ${lesson.status} again: write "status: published", or "status: retired" with "replacedBy: <the lesson that takes its place>". If it never went online, delete this line`;
    }
    const [place] = listedIn.get(id) ?? [];
    if (!place || course?.lessons.includes(id) || course?.moved.includes(id)) return undefined;
    if (course) return `"${id}" is now in the course "${place}": write "${id}" under moved in courses/${courseId}.yaml`;
    return `The course "${courseId}" is gone, and "${id}" is now in "${place}": bring back courses/${courseId}.yaml with "lessons: []", and "${id}" under moved`;
  }

  // The files of each lesson
  const folders = new Map<LessonId, RawFile[]>();
  for (const item of raw.files) folders.set(item.lesson, [...(folders.get(item.lesson) ?? []), item]);
  for (const [id, [first]] of folders) {
    if (!lessonFile.has(id)) report(`${folderOf(first)}lesson.yaml`, "file", "missing: write it, or remove the folder");
  }
  for (const [id, lesson] of lessons) {
    if (lesson.status === "planned" || lesson.status === "retired") continue;
    checkWords(id, lesson);
    uses.set(id, checkFolder(lessonFile.get(id)!.replace(/lesson\.yaml$/, ""), folders.get(id) ?? [], id));
  }

  /** The words a lesson ends with (LessonRecap.astro). */
  function checkWords(id: LessonId, { explains, terms: own }: LessonData): void {
    const file = lessonFile.get(id)!;
    if (!explains.length && !Object.keys(own).length) report(file, "terms", "empty: a lesson ends with the words it defines. Write here the ones it explains, or name its concepts in explains");
    for (const term of Object.keys(own)) {
      if (conceptFile.has(term)) report(file, `terms.${term}`, `it is already a concept: remove it from here, and write <Concept id="${term}"> in the text`);
    }
  }
  /** Each word has one place in each text, and the places follow the same order. */
  function checkPlaces(id: LessonId, texts: Map<string, { file: string; text: LessonText }>): void {
    const lesson = lessons.get(id)!;
    // (A concept with another home is reported there.)
    const wanted = new Set([...lesson.explains.filter((concept) => currentLesson(lessons, concepts.get(concept)?.home ?? "") === id), ...Object.keys(lesson.terms).filter((term) => !conceptFile.has(term))]);
    const orders = new Map<string, string[]>();
    for (const [path, { file, text }] of texts) {
      const found = [...new Set(text.terms)];
      for (const term of found) {
        const field = `<Term id="${term}">`, times = text.terms.filter((other) => other === term).length;
        if (times > 1) report(file, field, `written ${times} times: keep the one where the word is explained`);
        if (wanted.has(term) || lesson.terms[term] || lesson.explains.includes(term)) continue;
        const home = concepts.get(term)?.home;
        if (home) report(file, field, `the lesson "${home}" explains it: write <Concept id="${term}">`);
        else if (!conceptFile.has(term)) report(file, field, "not a word of this lesson: correct the id, or define it in lesson.yaml, under terms");
      }
      for (const term of wanted) {
        if (!found.includes(term)) report(file, `<Term id="${term}">`, `the text does not say where it explains "${term}": write <Term id="${term}">…</Term> there, or take "${term}" out of lesson.yaml`);
      }
      for (const bold of text.bold) {
        report(file, `"${bold.length > 60 ? `${bold.slice(0, 57)}…` : bold}"`, 'bold is for a word being defined: write <Term id="…">, and its definition in lesson.yaml, or take the emphasis out');
      }
      orders.set(path, found.filter((term) => wanted.has(term)));
    }
    const it = orders.get("it.mdx"), en = orders.get("en.mdx");
    terms.set(id, it ?? []);
    if (it && en && it.length === en.length && it.every((term) => en.includes(term)) && it.join() !== en.join()) {
      report(texts.get("en.mdx")!.file, "<Term>", `the words come as ${en.join(", ")} here, as ${it.join(", ")} in it.mdx: put them in the same order`);
    }
  }

  function checkFolder(folder: string, files: RawFile[], lessonId: LessonId): Set<ConceptId> {
    const used = new Set<ConceptId>();
    const shown = new Set<string>();
    // Anything else in demos/ is code that demos share.
    const demos = new Set(files.flatMap(({ path }) => /^demos\/([^/]+)\/index\.ts$/.exec(path)?.[1] ?? []));
    const isPublished = lessons.get(lessonId)?.status === "published";
    for (const other of new Set(files.flatMap(({ path }) => /^([^/]+)\//.exec(path)?.[1] ?? []))) {
      if (other !== "demos" && other !== "data") report(`${folder}${other}`, "folder", "unknown: a lesson has only demos/ and data/. Rename it, or move its files there");
    }
    const read = new Map<string, LessonText>();
    const places = new Map<string, { file: string; text: LessonText }>();

    for (const { path, file, body } of files) {
      if (path !== "it.mdx" && path !== "en.mdx") continue;
      const text = readText(body);
      read.set(path, text);
      places.set(path, { file, text });
      for (const { tag, name } of text.unreadable) {
        const how = name === "options" ? 'write the options in the tag itself, each with its id: options={[{ id: "…", text: "…" }]}' : `write the ${name} as plain text: <${tag} ${name}="…">`;
        report(file, `<${tag}>`, how);
      }
      for (const heading of text.headings) report(file, `"${heading}"`, 'a heading that is not read as one: write it as "## Title", on a line of its own');
      if (isPublished && text.empty) report(file, "text", "empty: write it");
      if (isPublished && Object.values(TEMPLATE.text).some((words) => body.includes(words))) report(file, "text", "still the words of a new lesson: write yours");
      for (const concept of text.concepts) {
        isConcept(concept, file, `<Concept id="${concept}">`);
        used.add(concept);
      }
      for (const { tag, name, id } of text.lessons) {
        const field = `<${tag} ${name}="${id}">`, retired = lessons.get(id)?.status === "retired";
        if (isLesson(id, file, field) && retired) report(file, field, `it is retired: write "${currentLesson(lessons, id) ?? "the lesson that took its place"}"`);
      }
      const named = new Map(text.demos.map(({ tag, name, id }) => [`<${tag} ${name}="${id}">`, { tag, name, id }]));
      for (const [field, { tag, name, id }] of named) {
        shown.add(id);
        if (demos.has(id)) continue;
        const short = id.split("/").at(-1);
        if (short !== id && demos.has(short!)) {
          shown.add(short!);
          report(file, field, `the lesson is added by the page: write <${tag} ${name}="${short}">`);
        } else {
          report(file, field, `no demo "${id}": correct the id or create ${folder}demos/${id}/index.ts`);
        }
      }
    }

    checkPlaces(lessonId, places);

    const it = read.get("it.mdx");
    const en = read.get("en.mdx");
    for (const locale of [...LOCALES].reverse()) {
      if (read.has(`${locale}.mdx`)) continue;
      report(`${folder}${locale}.mdx`, "file", `missing: write it, with the same sections as ${locale === "it" ? "en" : "it"}.mdx`);
    }
    if (it && en) {
      compareSections(`${folder}en.mdx`, it.sections, en.sections);
      compareOptions(`${folder}en.mdx`, it.options, en.options);
    }

    for (const demo of demos) {
      if (!shown.has(demo)) report(`${folder}demos/${demo}`, "demo", `no text shows it: write <Demo id="${demo}" title="…" /> in it.mdx and en.mdx, or remove the folder`);
    }

    const imports: string[] = [];
    for (const { path, file, body } of files) {
      if (!/\.(ts|mdx)$/.test(path)) continue;
      for (const from of importsOf(path.endsWith(".mdx") ? withoutCode(body) : body)) {
        imports.push(from);
        const other = lessonOf(from, `${lessonId}/${path}`);
        if (other && other !== lessonId) report(file, `import "${from}"`, `it belongs to the lesson "${other}": what two lessons share goes in src/scripts/learn/kit/`);
      }
    }
    for (const { path, file, body } of files) {
      if (!path.startsWith("data/")) continue;
      if (!imports.some((from) => from === `./${path}` || from.endsWith(`../${path}`))) {
        report(file, "data", "nothing in this lesson imports it: import it in a demo, or remove the file");
      }
      let data: unknown;
      try {
        if (path.endsWith(".json")) data = JSON.parse(body);
      } catch {
        // reported below
      }
      if (typeof data !== "object" || data === null || Array.isArray(data)) {
        report(file, "file", 'not JSON: save the data as JSON, with "source" and "licence" beside them');
      } else {
        parse(datasetSchema, file, data);
      }
    }
    return used;
  }

  function compareSections(file: string, it: Section[], en: Section[]): void {
    const outline = (sections: Section[]) => sections.map(({ title }, i) => `${i + 1} "${title}"`).join(", ");
    if (it.length !== en.length) {
      report(file, "sections", `${en.length} here, ${it.length} in it.mdx: make them match. it.mdx: ${outline(it)}. en.mdx: ${outline(en)}`);
      return;
    }
    const shape = ({ level, demos }: Section) =>
      `${"#".repeat(level)} ${demos.length ? `with demo ${demos.join(", ")}` : "without demos"}`;
    en.forEach((section, i) => {
      const field = `section ${i + 1} "${section.title}"`;
      if (shape(section) !== shape(it[i])) {
        report(file, field, `here ${shape(section)}, in it.mdx "${it[i].title}" is ${shape(it[i])}: make them match`);
      }
      const exercises = (of: Section) => of.exercises.join(", ") || "none";
      if (exercises(section) !== exercises(it[i])) {
        report(file, field, `exercises here: ${exercises(section)}, in it.mdx "${it[i].title}": ${exercises(it[i])}: make them match`);
      }
      // The formula sheet shows the same formula in both languages.
      const [here, there] = [section.formulas, it[i].formulas];
      if (here.length !== there.length) report(file, field, `${here.length} formulas here, ${there.length} in it.mdx "${it[i].title}": make them match`);
      else if (here.some((name, n) => !name !== !there[n])) report(file, field, "a formula has a name in one language and not in the other: give it one in both");
    });
  }

  function compareOptions(file: string, it: LessonText["options"], en: LessonText["options"]): void {
    for (const [id, here] of en) {
      const there = it.get(id);
      if (!there) continue; // reported with the sections
      const list = (ids: string[]) => [...ids].sort().join(", ") || "none";
      if (list(here.ids) !== list(there.ids)) {
        report(file, `exercise "${id}"`, `the ids of its options are ${list(here.ids)} here, ${list(there.ids)} in it.mdx: make them match (their order is free)`);
      } else if (list(here.right) !== list(there.right)) {
        report(file, `exercise "${id}"`, `the right option is ${list(here.right)} here, ${list(there.right)} in it.mdx: make them match`);
      }
    }
  }

  return { learn: { courses, concepts, lessons, uses, terms }, problems };
}

const folderOf = ({ file, path }: RawFile) => file.slice(0, file.length - path.length);

/** The paths a module imports, without "?raw" and the like. Comments and other strings are passed over. */
const IMPORT =
  /\/\/.*|\/\*[\s\S]*?\*\/|^[ \t]*(?:import\s*|(?:import|export)\b[^"';]*?\bfrom\s*)["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/gm;
const importsOf = (code: string) =>
  [...code.matchAll(IMPORT)].flatMap((match) => {
    const from = match[1] ?? match[2];
    return from ? [from.replace(/\?.*$/, "")] : [];
  });

/** The lesson a path imported by `file` ("<lesson>/demos/line/index.ts") is in, if it is in one. */
function lessonOf(from: string, file: string): LessonId | undefined {
  const at = from.startsWith(".") ? `src/contents/learn/lessons/${file}`.split("/").slice(0, -1) : [];
  for (const part of from.split("/")) {
    if (part === "..") at.pop();
    else if (part !== ".") at.push(part);
  }
  return /(?:^|\/)contents\/learn\/lessons\/([^/]+)\//.exec(at.join("/"))?.[1];
}

function leadsBack(lessons: Map<LessonId, LessonData>, id: LessonId): boolean {
  const seen = new Set<LessonId>();
  let lesson = lessons.get(id);
  while (lesson?.status === "retired") {
    if (seen.has(lesson.replacedBy)) return true;
    seen.add(lesson.replacedBy);
    lesson = lessons.get(lesson.replacedBy);
  }
  return false;
}

/** Each circle of links once, as [a, b, a]. */
function circles(ids: Iterable<LessonId>, linksOf: (id: LessonId) => LessonId[]): LessonId[][] {
  const found: LessonId[][] = [];
  const done = new Set<LessonId>();
  const visit = (id: LessonId, trail: LessonId[]): void => {
    const start = trail.indexOf(id);
    if (start >= 0) {
      found.push([...trail.slice(start), id]);
      return;
    }
    if (done.has(id)) return;
    for (const link of linksOf(id)) visit(link, [...trail, id]);
    done.add(id);
  };
  for (const id of ids) visit(id, []);
  return found;
}
