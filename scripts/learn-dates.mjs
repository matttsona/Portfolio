// scripts/learn-dates.mjs
// npm run learn:dates: writes in each lesson.yaml (made.updated) the last day the lesson changed, from git.
import { readFileSync, writeFileSync } from "node:fs";
import { lastChanges, lessonFile } from "../src/contents/learn/dates.ts";

for (const [lesson, day] of lastChanges() ?? []) {
  const file = lessonFile(lesson), text = readFileSync(file, "utf-8");
  const next = text.replace(/^( {2}updated: ).*$/m, `$1${day}`);
  if (next === text) continue;
  writeFileSync(file, next);
  console.log(`${lesson}: ${day}`);
}
