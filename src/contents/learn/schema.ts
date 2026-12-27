// src/contents/learn/schema.ts
// What the course files may contain. Plain TypeScript, also run by `node --test`: no "@/" alias, no Astro runtime.
import { z } from "astro/zod";
import type { Locale } from "../manifest.config.ts";

export type LessonId = string;
export type ConceptId = string;
export type CourseId = string;
export type Localized = Record<Locale, string>;

/** A YAML file as it was read, not yet checked. `file` is only used in messages. */
export interface RawEntry {
  id: string;
  file: string;
  data: unknown;
}

/** Any other file of a lesson's folder. `path` starts from that folder: "it.mdx", "demos/line/index.ts". */
export interface RawFile {
  lesson: LessonId;
  path: string;
  file: string;
  body: string;
}

/** published.txt: every address ever published, one per line. */
export interface RawPublished {
  file: string;
  body: string;
}

export interface RawLearn {
  courses: RawEntry[];
  concepts: RawEntry[];
  lessons: RawEntry[];
  files: RawFile[];
  published?: RawPublished;
}

const text = z.string("not a text: put it between quotes").trim().min(1, "empty: write it");
const localized = z.strictObject({ it: text, en: text }, 'write it in both languages, as "it:" and "en:"');
const id = z
  .string("not an id: write one name")
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, "not an id: use only a-z, 0-9 and single hyphens");
const ids = z.array(id, 'not a list: write [first, second], or one "- id" per line');
const NUMBER = "not a number: write digits, without quotes";
// YAML reads an unquoted 2026-12-22 as a date.
const day = z.preprocess(
  (value) => (value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString().slice(0, 10) : value),
  z.iso.date("not a date: write it as 2026-12-31"),
);
const url = z.url({ protocol: /^https?$/, error: "not a web address: start it with https://" });

/** What opens a course, as its lesson 0: what it is about, where it is used, what the lessons are for. Plain sentences. */
const introSchema = z.strictObject({
  title: localized,
  what: z.array(localized, "not a list: one paragraph for each dash").min(1, "empty: write at least one paragraph"),
  where: z.array(z.strictObject({ title: localized, text: localized }), "not a list: write title and text for each place").min(1, "empty: write at least one place"),
  path: localized,
  /** The lessons by the question they answer, each with what it is for. */
  groups: z.array(z.strictObject({ title: localized, text: localized, lessons: z.record(id, localized) }), "not a list: write title, text and lessons for each group").min(1, "empty: write at least one group"),
  later: localized.optional(),
  start: localized,
});
export type Intro = z.infer<typeof introSchema>;

export const courseSchema = z.strictObject({
  title: localized,
  description: localized,
  intro: introSchema.optional(),
  position: z.number(NUMBER),
  lessons: ids, // in order; a retired lesson stays here, because its old URL comes from this list
  /** The parts it is divided into in the index, in order. Each goes from a lesson to the next part; without `from`, its lessons are still to come. */
  topics: z.array(z.strictObject({ title: localized, from: id.optional() }), "not a list: write the title of each part, and the lesson it starts from").default([]),
  moved: ids.default([]), // lessons that left this course: their old URL redirects
});

export const conceptSchema = z.strictObject({
  name: localized,
  reminder: localized,
  home: id,
});

const sourceSchema = z.strictObject({
  title: text,
  /** The language of the title, for whoever has the page read aloud. */
  lang: z.enum(["en", "it"], "write one of: en, it").default("en"),
  url,
  kind: z.enum(["paper", "docs", "course", "book", "dataset"], "write one of: paper, docs, course, book, dataset"),
  checked: day,
}, "write title, url, kind and checked for each source");
export type Source = z.infer<typeof sourceSchema>;

/** Who made the lesson, when it last changed, and with what its Python program was run. */
const madeSchema = z.strictObject({
  /** The last day its text, demos or code changed: `npm run learn:dates` writes it from git. */
  updated: day,
  /** The model that wrote it. */
  model: text,
  /** The day the program of "In pratica" was run, and the name and version of everything it used: "NumPy 2.5.5". */
  ran: day,
  with: z.array(text.regex(/ v?\d/, "no version: write the name and its version"), 'not a list: write [NumPy 2.5.5, Python 3.13]').min(1, "empty: write at least one name with its version"),
}, "write updated, model, ran and with");
export type Made = z.infer<typeof madeSchema>;

/** A word the lesson defines, when it is not a concept: only its own readers need it. */
export const termSchema = z.strictObject({ name: localized, definition: localized }, "write name and definition, each in both languages");

const always = {
  title: localized,
  /** Its name on the map, where the whole title has no room. Without it: the title up to its colon. */
  short: localized.optional(),
  summary: localized,
  explains: ids.default([]),
  terms: z.record(id, termSchema, "not a list of words: write each one as its id, with name and definition under it").default({}),
  needs: ids.default([]),
  evolvesFrom: id.optional(),
  /** Asked of every published lesson by tests/unit/learn-made.test.ts. */
  made: madeSchema.optional(),
};
const written = {
  version: z.int("not a whole number: write 1, 2, 3…").positive("must be 1 or more"),
  minutes: z.number(NUMBER).positive("must be more than 0"),
  sources: z.array(sourceSchema, 'not a list: write one "- title:" for each source'),
  checked: day,
};
const notYetWritten = z.object(written).partial().shape;

export const lessonSchema = z.discriminatedUnion("status", [
  z.strictObject({ ...always, ...notYetWritten, status: z.literal("planned") }),
  z.strictObject({ ...always, ...written, status: z.literal("draft") }),
  z.strictObject({ ...always, ...written, status: z.literal("published") }),
  z.strictObject({ ...always, ...notYetWritten, status: z.literal("retired"), replacedBy: id }),
]);
export type LessonData = z.infer<typeof lessonSchema>;

/** A dataset is one JSON file that says where it comes from. */
export const datasetSchema = z.looseObject({ source: url, licence: text });
