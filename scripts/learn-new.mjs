// scripts/learn-new.mjs
// npm run learn:new <course> <lesson>: a new draft lesson, last in its course. It never changes an existing lesson.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { TEMPLATE } from "../src/contents/learn/template.ts";

const learn = "src/contents/learn"; // npm runs scripts from the project's folder
const [course, lesson, ...rest] = process.argv.slice(2);

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!course || !lesson || rest.length > 0) stop("Usage: npm run learn:new <course> <lesson>");
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(lesson)) {
  stop(`"${lesson}" is not a valid id: use only a-z, 0-9 and single hyphens, for example "che-cos-e-un-modello".`);
}
const courseFile = `${learn}/courses/${course}.yaml`;
const folder = `${learn}/lessons/${lesson}`;
if (!existsSync(courseFile)) stop(`No course "${course}": create ${courseFile} first.`);
if (existsSync(folder)) stop(`${folder} already exists. Nothing was changed.`);

const courseText = withLesson(readFileSync(courseFile, "utf-8"));
const today = new Date().toISOString().slice(0, 10);

mkdirSync(folder, { recursive: true });
writeFileSync(
  `${folder}/lesson.yaml`,
  `title:
  it: ${TEMPLATE.title.it}
  en: ${TEMPLATE.title.en}
# short: { it: , en: } (its name on the map, when the title is long: one to three words; without it, the title up to its colon)
summary:
  it: ${TEMPLATE.summary.it}
  en: ${TEMPLATE.summary.en}
status: draft # planned, draft, published, retired (with replacedBy: <lesson>)
version: 1
minutes: 10
explains: [] # concepts whose home is this lesson
terms: # the other words it defines: with the concepts, they close the lesson. The text says where: <Term id="parola">
  parola:
    name:
      it: ${TEMPLATE.term.name.it}
      en: ${TEMPLATE.term.name.en}
    definition:
      it: ${TEMPLATE.term.definition.it}
      en: ${TEMPLATE.term.definition.en}
needs: [] # lessons to read first
# evolvesFrom: <lesson> (the older method this one grew out of)
sources: [] # - { title: , url: , kind: paper | docs | course | book | dataset, checked: ${today} }
checked: ${today}
# made: (asked of a published lesson) { updated: ${today}, model: Claude Opus 5.6, ran: ${today}, with: [scikit-learn 1.10.0, NumPy 2.5.5, Python 3.13] }
`,
);
writeFileSync(`${folder}/it.mdx`, `## Il problema\n\n${TEMPLATE.text.it}\n\n<Term id="parola">${TEMPLATE.term.name.it}</Term>: ${TEMPLATE.term.definition.it}\n`);
writeFileSync(`${folder}/en.mdx`, `## The problem\n\n${TEMPLATE.text.en}\n\n<Term id="parola">${TEMPLATE.term.name.en}</Term>: ${TEMPLATE.term.definition.en}\n`);
writeFileSync(courseFile, courseText);
console.log(`Created ${folder} and added it to ${courseFile}.`);

/** The course file with the lesson after the last one in `lessons`. Everything else stays as written. */
function withLesson(text) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(eol);
  const start = lines.findIndex((line) => /^lessons:\s*(\[\s*\])?\s*(#.*)?$/.test(line));
  if (start < 0) stop(`${courseFile} has no "lessons:" list with one "- id" per line. Nothing was changed.`);
  let last = start;
  for (let i = start + 1; i < lines.length && /^\s*(-\s.*|#.*)?$/.test(lines[i]); i++) {
    if (/^\s*-/.test(lines[i])) last = i;
  }
  const items = lines.slice(start + 1, last + 1);
  if (items.some((line) => line.replace(/#.*/, "").replace("-", "").replace(/["']/g, "").trim() === lesson)) return text;
  lines[start] = lines[start].replace(/\[\s*\]/, "").trimEnd();
  const indent = last > start ? /^\s*/.exec(lines[last])[0] : "  ";
  lines.splice(last + 1, 0, `${indent}- ${lesson}`);
  return lines.join(eol);
}
