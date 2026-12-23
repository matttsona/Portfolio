// scripts/learn-demos.mjs
// A Vite plugin (astro.config.mjs): which demos are in the build. The kit finds them with import.meta.glob
// (src/scripts/learn/kit/lookup.ts), and every file a glob names is written to dist, whether a page uses it or not:
// so a production build names the published lessons only. In development and in the test build, all of them.
// It also keeps each lesson's view.css to its own lesson.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const lookup = fileURLToPath(new URL("../src/scripts/learn/kit/lookup.ts", import.meta.url));
const PATTERN = '"/src/contents/learn/lessons/*/demos/*/index.ts"';
const slashes = (/** @type {string} */ path) => path.replaceAll("\\", "/");

/** @param {string} lessons the folder of the lessons */
const published = (lessons) =>
  readdirSync(lessons, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^status:\s*["']?published\b/m.test(readFileSync(join(lessons, entry.name, "lesson.yaml"), "utf-8")))
    .map(({ name }) => name);

/** @returns {import("vite").Plugin} */
export function learnDemos(content = process.env.LEARN_CONTENT ?? fileURLToPath(new URL("../src/contents/learn", import.meta.url))) {
  const lessons = resolve(content, "lessons");
  let all = true, met = false;
  return {
    name: "learn-demos",
    enforce: "pre",
    configResolved: ({ command, mode }) => void (all = command === "serve" || mode === "test"),
    transform(code, id) {
      const file = slashes(id.split("?")[0]);
      // A build puts the styles of every demo on every lesson's page: a lesson's view.css holds inside that lesson
      // only, or two lessons with the same class name would dress each other's drawings. (:where adds no weight.)
      const style = file.startsWith(`${slashes(lessons)}/`) && /^([^/]+)\/view\.css$/.exec(file.slice(slashes(lessons).length + 1));
      if (style) return { code: `:where([data-lesson="${style[1]}"]) {\n${code}\n}\n`, map: null };
      if (file !== slashes(lookup)) return;
      if (!code.includes(PATTERN)) throw new Error(`${id} no longer contains ${PATTERN}: bring scripts/learn-demos.mjs up to date, or the demos of drafts are published`);
      met = true;
      const base = slashes(relative(join(lookup, ".."), lessons));
      const patterns = (all ? ["*"] : published(lessons)).map((lesson) => `${base}/${lesson}/demos/*/index.ts`);
      return { code: code.replace(PATTERN, JSON.stringify(patterns)), map: null };
    },
    // Moved or renamed, the lookup would go by unseen, with the demos of drafts in it.
    buildEnd(error) {
      if (error || all || met || this.environment?.name !== "client") return;
      throw new Error(`${slashes(relative(process.cwd(), lookup))} was not in this build: if it has moved, bring scripts/learn-demos.mjs up to date, or the demos of drafts are published`);
    },
  };
}
