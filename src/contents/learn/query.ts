// src/contents/learn/query.ts
// The only file that reads the course's collections. Pages ask for the catalogue here, and for a lesson's texts.
import { getCollection, getEntry, render } from "astro:content";
import { buildCatalogue, type Catalogue } from "./catalogue";
import type { LessonId } from "./schema";

/** Drafts are shown in development and in the test build, never in production. */
const drafts = import.meta.env.DEV || import.meta.env.MODE === "test";

let built: Promise<Catalogue> | undefined;

/** Throws a LearnError that lists every mistake in the course. */
export function getCatalogue(): Promise<Catalogue> {
  // In development the files change while the server runs.
  if (import.meta.env.DEV) return read();
  return (built ??= read());
}

async function read(): Promise<Catalogue> {
  const [courses, concepts, lessons, files] = await Promise.all([
    getCollection("learnCourses"),
    getCollection("learnConcepts"),
    getCollection("learnLessons"),
    getCollection("learnFiles"),
  ]);
  const raw = ({ id, filePath, data }: { id: string; filePath?: string; data: unknown }) => ({ id, file: filePath ?? id, data });
  const text = ({ id, filePath, body }: { id: string; filePath?: string; body?: string }) => ({ file: filePath ?? id, body: body ?? "" });
  const published = files.find(({ id }) => id === "published.txt");
  const catalogue = buildCatalogue(
    {
      courses: courses.map(raw),
      concepts: concepts.map(raw),
      lessons: lessons.map(raw),
      files: files.filter((item) => item !== published).map((item) => {
        const [lesson, ...path] = item.id.split("/");
        return { lesson, path: path.join("/"), ...text(item) };
      }),
      published: published && text(published),
    },
    { drafts },
  );
  const old = catalogue.stale(new Date().toISOString().slice(0, 10));
  if (old.length > 0 && !import.meta.env.DEV) console.warn(`Lessons checked over a year ago: ${old.join(", ")}`);
  return catalogue;
}

/** Both languages of a lesson, ready to place: <it.Content components={{ Concept, Demo }} />. */
export async function getLessonTexts(id: LessonId) {
  const [it, en] = await Promise.all([getEntry("learnTexts", `${id}/it`), getEntry("learnTexts", `${id}/en`)]);
  if (!it || !en) throw new Error(`No text for lesson "${id}"`);
  return { it: await render(it), en: await render(en) };
}
