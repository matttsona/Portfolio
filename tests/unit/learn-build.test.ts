// tests/unit/learn-build.test.ts
// Real `astro build` runs on fixture courses, and the command that creates a lesson.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";

const project = resolve(import.meta.dirname, "../..");
const fixtures = join(project, "tests/fixtures/learn");
const site = join(fixtures, "site");
const dist = join(site, "dist");
let copy: string; // a copy of the real course, for learn:new

const clean = () => {
  for (const made of ["dist", ".astro", "node_modules"]) rmSync(join(site, made), { recursive: true, force: true });
};
before(() => {
  copy = mkdtempSync(join(tmpdir(), "learn-"));
  cpSync(join(project, "src/contents/learn"), join(copy, "src/contents/learn"), { recursive: true });
});
after(() => {
  clean();
  rmSync(copy, { recursive: true, force: true });
});

function build(content: string, mode = "production") {
  clean();
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(project, "node_modules/astro/bin/astro.mjs"), "build", "--root", site, "--mode", mode],
    { cwd: project, encoding: "utf-8", env: { ...process.env, LEARN_CONTENT: content, ASTRO_TELEMETRY_DISABLED: "1", NO_COLOR: "1" } },
  );
  return { status, output: stdout + stderr };
}
const page = (path: string) => readFileSync(join(dist, "learn/ai", path, "index.html"), "utf-8");
const pages = () =>
  readdirSync(join(dist, "learn/ai"), { recursive: true, encoding: "utf-8" })
    .filter((path) => path.endsWith("index.html"))
    .map((path) => path.replaceAll("\\", "/").replace("/index.html", ""))
    .sort();

test("a valid course builds: lessons, redirects, and no trace of the draft", () => {
  const { status, output } = build(join(fixtures, "valid"));
  assert.equal(status, 0, output);
  assert.deepEqual(pages(), ["base/kernel", "base/old", "base/rule", "vision/kernel"]);
  assert.match(page("base/rule"), /<h2[^>]*>La regola<\/h2>/);
  assert.match(page("base/kernel"), /http-equiv="refresh" content="[^"]*url=\/learn\/ai\/vision\/kernel"/);
  assert.match(page("base/old"), /http-equiv="refresh" content="[^"]*url=\/learn\/ai\/base\/rule"/);
  for (const item of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    if (item.isFile()) assert.doesNotMatch(readFileSync(join(item.parentPath, item.name), "utf-8"), /segret|secret/i, item.name);
  }
});

test("the test build shows the draft", () => {
  const { status, output } = build(join(fixtures, "valid"), "test");
  assert.equal(status, 0, output);
  assert.match(page("base/secret"), /Testo-segreto/);
});

test("the demo of a draft is in the test build and leaves nothing in production", () => {
  // The real pages and the real kit, over the fixture course with one more lesson. Inside the project, for "@/"; a
  // copy of the pages' root, so that what is left of a run never reaches the build of tests/learn.spec.ts.
  const root = join(fixtures, "pages-with-draft"), content = join(fixtures, "course-with-draft");
  const lesson = join(content, "lessons/segreta"), demo = join(lesson, "demos/spia");
  const tidy = () => {
    for (const made of [content, root]) rmSync(made, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };
  const whole = (mode: string): string => {
    const out = join(root, `dist-${mode}`);
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(project, "node_modules/astro/bin/astro.mjs"), "build", "--root", root, "--mode", mode, "--outDir", out],
      { cwd: project, encoding: "utf-8", env: { ...process.env, LEARN_CONTENT: content, ASTRO_TELEMETRY_DISABLED: "1", NO_COLOR: "1" } },
    );
    assert.equal(status, 0, stdout + stderr);
    // Names count too: a chunk is called after its demo's folder.
    return readdirSync(out, { recursive: true, withFileTypes: true })
      .map((item) => `${item.name}\n${item.isFile() ? readFileSync(join(item.parentPath, item.name), "utf-8") : ""}`)
      .join("\n");
  };
  tidy();
  try {
    cpSync(join(fixtures, "course"), content, { recursive: true });
    for (const part of ["src", "astro.config.mjs", "tsconfig.json"]) cpSync(join(fixtures, "pages", part), join(root, part), { recursive: true });
    mkdirSync(demo, { recursive: true });
    const course = join(content, "courses/base.yaml");
    writeFileSync(course, readFileSync(course, "utf-8").replace("vecchia]", "vecchia, segreta]"));
    writeFileSync(
      join(lesson, "lesson.yaml"),
      "title: { it: TITOLO-BOZZA, en: TITLE-DRAFT }\nsummary: { it: a, en: b }\nstatus: draft\nversion: 1\nminutes: 5\nsources: []\nchecked: 2026-12-22\nterms: { a: { name: { it: a, en: a }, definition: { it: PAROLA-BOZZA, en: b } } }\n",
    );
    writeFileSync(join(demo, "algorithm.ts"), '// #region run\nexport const run = (t = 3) => `CODICE-BOZZA ${t}`;\n// #endregion\n');
    writeFileSync(
      join(demo, "index.ts"),
      'import { defineDemo } from "@/scripts/learn/kit/demo";\nimport { run } from "./algorithm";\n' +
        'export default defineDemo({ initial: { t: 3 }, text: { it: {}, en: {} }, mount: (root) => { root.textContent = run(); return () => {}; } });\n',
    );
    for (const locale of ["it", "en"]) {
      writeFileSync(
        join(lesson, `${locale}.mdx`),
        'import source from "./demos/spia/algorithm.ts?raw";\n\n## Uno\n\n<Demo id="spia" title="DEMO-BOZZA" manual>a</Demo>\n\n' +
          '<CodePanel demo="spia" title="b" source={source} region="run" params={[{ name: "t", label: "t", hint: "t", min: 0, max: 9 }]} />\n\nUn <Term id="a">a</Term>.\n',
      );
    }
    // The words to look for are really there when the draft is shown, and its panel finds its demo by the short id.
    const shown = whole("test");
    for (const word of ["CODICE-BOZZA ", "DEMO-BOZZA", "TITOLO-BOZZA", "PAROLA-BOZZA", 'data-demo="segreta/spia"', 'data-code-of="segreta/spia"', "spia."]) {
      assert.ok(shown.includes(word), `Not in the test build: ${word}`);
    }
    const live = whole("production");
    assert.doesNotMatch(live, /BOZZA|DRAFT|segreta|spia/);
    // The published lesson's demo is there: its frame, its module and its words.
    for (const word of ['data-demo="regola/soglia"', "regola/demos/soglia/index.ts", "specie A"]) {
      assert.ok(live.includes(word), `Not in production: ${word}`);
    }
  } finally {
    try {
      tidy();
    } catch {
      // Windows can refuse for some seconds while another program looks at the files: the next run begins by tidying.
    }
  }
});

test("a broken course stops the build and lists every mistake", () => {
  const { status, output } = build(join(fixtures, "broken"));
  assert.notEqual(status, 0);
  for (const line of [
    "The course has 11 problems:",
    '- ../broken/courses/base.yaml · lessons · no lesson "ghost": correct the id or create lessons/ghost/lesson.yaml',
    "- ../broken/lessons/lost/lesson.yaml · course · in no course: add it to the lessons of one file in courses/",
    "- ../broken/lessons/rule/lesson.yaml · needs · circle: rule → rule. Remove one of these prerequisites",
    '- ../broken/published.txt · /learn/ai/base/first · readers may have kept this address, and it would stop working. The lesson "first" is gone.',
    "- ../broken/lessons/lost/lesson.yaml · terms · empty: a lesson ends with the words it defines.",
    "- ../broken/lessons/rule/lesson.yaml · terms · empty: a lesson ends with the words it defines.",
    "- ../broken/lessons/lost/it.mdx · text · empty: write it",
    "- ../broken/lessons/rule/en.mdx · text · empty: write it",
    "- ../broken/lessons/lost/en.mdx · file · missing: write it, with the same sections as it.mdx",
    '- ../broken/lessons/rule/it.mdx · <Concept id="spirit"> · no concept "spirit": correct the id or create concepts/spirit.yaml',
    '- ../broken/lessons/rule/en.mdx · sections · 1 here, 2 in it.mdx: make them match. it.mdx: 1 "Uno", 2 "Due". en.mdx: 1 "One"',
  ]) {
    assert.ok(output.includes(line), `Not in the output: ${line}\n${output}`);
  }
});

test("learn:new creates a lesson that builds as a draft, and refuses to touch an existing one", () => {
  const learnNew = (...args: string[]) =>
    spawnSync(process.execPath, [join(project, "scripts/learn-new.mjs"), ...args], { cwd: copy, encoding: "utf-8" });
  const learn = join(copy, "src/contents/learn");
  const courseFile = join(learn, "courses/fondamenti.yaml");
  const original = readFileSync(courseFile, "utf-8").replaceAll("\r\n", "\n");

  assert.equal(learnNew("fondamenti", "prova").status, 0);
  assert.equal(readFileSync(courseFile, "utf-8").replaceAll("\r\n", "\n"), original.replace(/\n?$/, "\n  - prova\n"));
  const { status, output } = build(learn, "test");
  assert.equal(status, 0, output);
  assert.ok(pages().includes("fondamenti/prova"));
  // It ends with its definitions from the start, and the text says where the word is explained.
  assert.match(readFileSync(join(learn, "lessons/prova/lesson.yaml"), "utf-8"), /^terms:/m);
  for (const locale of ["it", "en"]) assert.match(readFileSync(join(learn, `lessons/prova/${locale}.mdx`), "utf-8"), /<Term id="parola">/);

  const lessonFile = join(learn, "lessons/prova/it.mdx");
  writeFileSync(lessonFile, "mine");
  const courseNow = readFileSync(courseFile, "utf-8");
  for (const [args, message] of [
    [["fondamenti", "prova"], /already exists/],
    [["ghost", "altra"], /No course "ghost"/],
    [["fondamenti", "Prova Due"], /not a valid id/],
    [["fondamenti"], /Usage/],
  ] as const) {
    const refused = learnNew(...args);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, message);
  }
  assert.equal(readFileSync(lessonFile, "utf-8"), "mine");
  assert.equal(readFileSync(courseFile, "utf-8"), courseNow);
  assert.ok(!existsSync(join(learn, "lessons/altra")));

  // A quoted id already in the list, as one written by hand.
  writeFileSync(courseFile, 'lessons:\n  - "quarta"\n');
  assert.equal(learnNew("fondamenti", "quarta").status, 0);
  assert.equal(readFileSync(courseFile, "utf-8"), 'lessons:\n  - "quarta"\n');

  // An empty list, a comment after the list, Windows line endings.
  writeFileSync(courseFile, "lessons: [] # in order\r\nposition: 1\r\n");
  assert.equal(learnNew("fondamenti", "seconda").status, 0);
  assert.equal(readFileSync(courseFile, "utf-8"), "lessons:  # in order\r\n  - seconda\r\nposition: 1\r\n");
  writeFileSync(courseFile, "lessons: [a, b]\n");
  assert.match(learnNew("fondamenti", "terza").stderr, /has no "lessons:" list/);
  assert.ok(!existsSync(join(learn, "lessons/terza")));
});
