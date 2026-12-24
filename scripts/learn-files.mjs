// The course's files, read from the disk as contents/learn/query.ts has them from Astro: for the scripts and the tests
// that need the whole course and no build.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "yaml";
import { buildCatalogue } from "../src/contents/learn/catalogue.ts";

const LEARN = "src/contents/learn"; // npm runs scripts from the project's folder

const read = (path) => readFileSync(path, "utf-8");
const slashes = (path) => path.replaceAll("\\", "/");
const entries = (folder) => readdirSync(join(LEARN, folder)).filter((name) => name.endsWith(".yaml")).map((name) => {
  const file = `${LEARN}/${folder}/${name}`;
  return { id: name.slice(0, -5), file, data: parse(read(file)) };
});

/** What buildCatalogue() reads (RawLearn, schema.ts). */
export function readCourse() {
  const ids = readdirSync(join(LEARN, "lessons"), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
  const lessons = ids.map((id) => {
    const file = `${LEARN}/lessons/${id}/lesson.yaml`;
    return { id, file, data: parse(read(file)) };
  });
  const files = ids.flatMap((lesson) => readdirSync(join(LEARN, "lessons", lesson), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== "lesson.yaml")
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return { lesson, path: slashes(relative(join(LEARN, "lessons", lesson), path)), file: slashes(path), body: read(path) };
    }));
  return { courses: entries("courses"), concepts: entries("concepts"), lessons, files, published: { file: `${LEARN}/published.txt`, body: read(`${LEARN}/published.txt`) } };
}

export const readCatalogue = (options = { drafts: true }) => buildCatalogue(readCourse(), options);
