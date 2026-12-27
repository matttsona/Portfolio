// The last day each lesson changed, from git: for scripts/learn-dates.mjs and its test, never for the site
// (the server that builds it has only the last commits).
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import type { LessonId } from "./schema.ts";

const LESSONS = "src/contents/learn/lessons";
export const lessonFile = (lesson: LessonId) => `${LESSONS}/${lesson}/lesson.yaml`;
const git = (...words: string[]) => execFileSync("git", words, { encoding: "utf-8", maxBuffer: 1 << 26 });
/** The lesson a file belongs to. Its lesson.yaml does not count: the date is written there. */
const lessonOf = (path: string) => (path.endsWith("/lesson.yaml") ? undefined : path.match(/contents\/learn\/lessons\/([^/]+)\//)?.[1]);

/** Each lesson with a file still to commit has today's date. Undefined without the whole history. */
export function lastChanges(): Map<LessonId, string> | undefined {
  if (git("rev-parse", "--is-shallow-repository").trim() !== "false") return undefined;
  const last = new Map<LessonId, string>(), today = new Date().toLocaleDateString("sv-SE");
  for (const line of git("status", "--porcelain", "--untracked-files=all", "--", LESSONS).split("\n")) {
    const lesson = lessonOf(line);
    if (lesson) last.set(lesson, today);
  }
  // (-c: of a merge, only the files it changed itself.)
  let day = "";
  for (const line of git("log", "-c", "--format=@%as", "--name-only", "--", LESSONS).split("\n")) {
    if (line.startsWith("@")) day = line.slice(1);
    const lesson = lessonOf(line);
    if (lesson && (last.get(lesson) ?? "") < day) last.set(lesson, day);
  }
  return new Map([...last].filter(([lesson]) => existsSync(lessonFile(lesson))).sort());
}
