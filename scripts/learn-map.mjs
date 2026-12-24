// scripts/learn-map.mjs
// npm run learn:map [lesson]: how the lessons are tied, for whoever writes the next one: the words already explained that
// a lesson says without linking them, the lessons few others are tied to. It also writes the graph for graphify, in
// graphify-out/graph.json: `/graphify query "…"`, `path` and `explain` work on it. It changes no lesson.
import { mkdirSync, writeFileSync } from "node:fs";
import { buildCatalogue } from "../src/contents/learn/catalogue.ts";
import { buildGraph } from "../src/contents/learn/graph.ts";
import { missingLinks, toGraphify } from "../src/contents/learn/graph-report.ts";
import { readCourse } from "./learn-files.mjs";

const [only, ...rest] = process.argv.slice(2);
const raw = readCourse(), graph = buildGraph(buildCatalogue(raw, { drafts: true }));
const ids = graph.nodes.map(({ lesson }) => lesson.id);
if (rest.length || (only && !ids.includes(only))) {
  console.error(only && !rest.length ? `No lesson "${only}".` : "Usage: npm run learn:map [lesson]");
  process.exit(1);
}
const title = (id) => graph.nodes.find(({ lesson }) => lesson.id === id).lesson.title.it;
const tied = (id) => graph.links.filter(({ from, to }) => from === id || to === id);

console.log(`${ids.length} lessons, ${graph.nodes.reduce((sum, { words }) => sum + words.length, 0)} words, ${graph.links.length} links.\n`);
if (only) {
  console.log(`${title(only)} is tied to:`);
  for (const link of tied(only)) {
    const other = link.from === only ? link.to : link.from;
    const why = [link.ancestor && (link.ancestor === other ? "grew out of it" : "grew into it"), link.needed && (link.needed === other ? "to read before" : "to read after"), ...link.words.map(({ name }) => name.it)];
    console.log(`- ${title(other)} (${other}): ${why.filter(Boolean).join(", ")}`);
  }
  console.log("");
} else {
  const few = ids.filter((id) => tied(id).length < 2);
  console.log(few.length ? `Tied to one lesson at most:\n${few.map((id) => `- ${title(id)} (${id})`).join("\n")}\n` : "Every lesson is tied to two others at least.\n");
}

// A word said without a link all over the course is an everyday one there: named once, at the end.
const found = missingLinks(raw, graph), said = new Map();
for (const { words } of found) for (const { id } of words) said.set(id, (said.get(id) ?? 0) + 1);
const common = [...said].filter(([, lessons]) => lessons > ids.length / 4).map(([id]) => id);
const missing = found.filter(({ lesson }) => !only || lesson === only).map((entry) => ({ ...entry, words: entry.words.filter(({ id }) => !common.includes(id)) })).filter(({ words }) => words.length);
console.log(missing.length ? "Words of other lessons said and not linked (link the ones meant in that sense, once, with <Concept id=\"…\" />):" : "No word of another lesson is said without a link.");
for (const { lesson, words } of missing) console.log(`- ${lesson}: ${words.map(({ id, home, times }) => `${id} ×${times} (${home})`).join(", ")}`);
if (common.length) console.log(`Not listed, because many lessons say them in passing: ${common.join(", ")}.`);

mkdirSync("graphify-out", { recursive: true });
writeFileSync("graphify-out/graph.json", `${JSON.stringify(toGraphify(graph), null, 1)}\n`);
console.log("\nWritten graphify-out/graph.json, for /graphify query, path and explain.");
